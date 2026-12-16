import 'server-only';

import {
  scraperDetailSchema,
  scraperSummarySchema,
  type InputField,
  type ScraperDetail,
  type ScraperStatus,
  type ScraperSummary,
  type ScraperType,
} from '@/lib/contract/scrapers';
import { runListSchema, type RunList, type RunStatus } from '@/lib/contract/runs';
import { AsLabApiError, ERR } from '@/lib/contract/errors';
import {
  creditPackSchema,
  purchaseListSchema,
  toPurchaseStatus,
  type CreditPack,
  type PurchaseList,
} from '@/lib/contract/billing';

/* ============================================================================
   ADAPTADOR — API v1 DE as-lab-backend
   ----------------------------------------------------------------------------
   El backend real (D:\as-lab-backend, FastAPI, copia limpia de crawlos-backend)
   NO es la API v2 del doc §10.2. Es la v1 de Crawlos renombrada, y tiene otra
   forma, otros nombres y menos informacion. EP-5 y T-1.6 siguen abiertos.

   Este archivo es el unico lugar donde vive esa diferencia. Traduce v1 -> el
   contrato del front, y nada mas. Las reglas:

     1. No inventa datos. Lo que la v1 no dice, viaja como `null`, `[]` o
        `health_source: 'unreported'`, y la UI lo muestra como lo que es.
     2. No arregla el backend en silencio. Cada hueco esta anotado abajo con
        el ID de la tarea que lo cierra: eso es feedback para T-1.6, no un
        parche nuestro (doc §12.1 y CLAUDE.md).
     3. Cuando exista la v2, se borra este archivo entero. Ningun componente
        lo importa: solo `lib/api/server.ts`.

   ── Lo que la v1 SI da (publico, sin auth) ─────────────────────────────────
     GET /api/v1/company/list-with-crawlers   catalogo agrupado por empresa
     GET /api/v1/company/{company_id}/crawlers filas completas de crawler
     GET /api/v1/crawler/get_by_slug/{slug}   detalle (input/output schema)
     GET /api/v1/crawler/categories           categorias
     GET /api/alive                           la API esta viva

   ── Lo que la v1 NO da, y por que importa ──────────────────────────────────
     · SALUD. La tabla `crawlers` no tiene ninguna columna de salud: solo
       `active` (booleano). No hay 🟢🟡🔴⚪ ni fecha de verificacion. Es el
       hueco mas grande, porque el principio 2 del doc (§1.2, "catalogo
       honesto") se apoya entero en ese dato.           -> EP-2 / §11.6
     · PROVEEDOR. `external_provider` existe en la tabla pero ningun endpoint
       publico lo devuelve, ni el de lista ni el de detalle.   -> RF-CAT-06
     · PRECIO EN USD. El precio esta en CREDITOS por registro
       (`crawler_price_per_record`, CREDITS_NAME="AS Lab Credits"). Convertir
       a dolares es responder la Q2 (modelo de negocio), que no es nuestra.
     · ESTIMACION POR REST. `preview_run()` existe en run_service.py pero solo
       esta expuesta por MCP, no por HTTP.                      -> T-1.6
     · EJEMPLO DE OUTPUT. `get_crawler_by_slug_service` lee el ejemplo de
       `extras/output_samples/<slug>.json`, carpeta que no existe en el repo.
       Hoy vuelve vacio para todos.                        -> RF-CAT-04
     · UN SOLO ENDPOINT DE LISTA COMPLETO. El slug solo viene de
       list-with-crawlers; el tipo y el input_schema solo de
       /company/{id}/crawlers. Por eso el catalogo hace las dos llamadas y las
       une por `crawler_id`.                                    -> T-1.6
     · PAGINACION POR CURSOR, `views`, `timeout_s`, `default_max_records`.
   ========================================================================= */

const API_URL = process.env.AS_LAB_API_URL;

/** Cuantos segundos puede quedar cacheado el catalogo. RNF-REN-04. */
const CATALOG_REVALIDATE_S = 300;

/* ── Transporte ───────────────────────────────────────────────────────────── */

/**
 * Sobre de respuesta de la v1: `{ success, result, code, message, data, ... }`.
 * Un error viene con `success: false` y el codigo HTTP real lo pone
 * `error_status_middleware` del backend a partir del `code` del cuerpo.
 */
type Envelope<T> = {
  success: boolean;
  result?: string;
  code?: number;
  message?: string;
  data: T;
};

/**
 * Cuantas llamadas al backend pueden estar en vuelo a la vez.
 *
 * Importa mas de lo que parece: contra el servidor se llega por un tunel SSH
 * (`ssh -N -L 8000:127.0.0.1:8001`), que es UNA sola conexion TCP multiplexada.
 * Disparar 36 pedidos juntos ahi tira conexiones con `fetch failed`. Contra un
 * backend local no se nota; contra el tunel, si.
 */
const MAX_IN_FLIGHT = 5;

/**
 * Cuanto se espera a una respuesta antes de darla por perdida.
 *
 * Esto NO es una optimizacion: sin timeout, un endpoint COLGADO (no caido)
 * bloquea el render entero. El modo de falla real es el tunel SSH medio muerto
 * o el backend saturado: la conexion se abre, el pedido sale, y la respuesta
 * no llega nunca. `fetch` sin senal espera indefinidamente, asi que el
 * catalogo —que es publico y ya esta en cache— tarda lo que tarde el endpoint
 * autenticado de creditos. Medido: 40 s para un usuario con sesion contra
 * 0,05 s para un anonimo, en la misma pagina.
 *
 * Un 503 rapido con el motivo es mejor que una pagina que no carga.
 */
const REQUEST_TIMEOUT_MS = 8000;

/** Mensaje para la persona: NO lleva la URL interna de la API. Ver abajo. */
const UNREACHABLE_MESSAGE = 'No se pudo contactar la API de AS Lab.';

/**
 * El motivo completo —con `API_URL` y el aviso del tunel SSH— va al LOG DEL
 * SERVIDOR y no al navegador.
 *
 * Es un mensaje excelente para quien desarrolla y malo para quien usa: le dice
 * a un cliente que revise un tunel SSH que no tiene, y de paso pone el host
 * interno del deploy en el HTML servido. El espiritu del §12.1 es que la URL
 * de la API no llegue al navegador, y por el camino del error llegaba.
 */
function logUnreachable(path: string, cause: unknown) {
  console.error(
    `[backend] no se pudo contactar ${API_URL}${path}. ` +
      `Verifica que el backend este corriendo (o que el tunel SSH siga abierto). ` +
      `Motivo: ${String(cause)}`,
  );
}

/** Corre `task` sobre `items` con a lo sumo `limit` en paralelo, en orden. */
async function mapLimit<A, B>(items: A[], limit: number, task: (item: A) => Promise<B>): Promise<B[]> {
  const out = new Array<B>(items.length);
  let next = 0;

  async function worker() {
    while (next < items.length) {
      const i = next++;
      out[i] = await task(items[i]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

type V1Options = {
  /** Segundos de cache ISR. Omitido = `no-store`. */
  revalidate?: number;
  /** JWT del usuario. Llega por argumento, NUNCA leyendo cookies aca (§6.6). */
  token?: string;
  method?: 'GET' | 'POST';
  /** Cuerpo ya serializado, con su propio content-type. */
  body?: { contentType: string; raw: string };
};

async function v1<T>(path: string, opts: V1Options = {}): Promise<T> {
  if (!API_URL) throw new AsLabApiError(ERR.NO_API_URL, 'AS_LAB_API_URL no esta configurada.', 500);

  const { revalidate, token, method = 'GET', body } = opts;

  // Una respuesta que depende de QUIEN pregunta no puede entrar nunca en la
  // cache de ISR, o el saldo de una persona se le sirve a otra (§6.6). Esto no
  // es una optimizacion que se pueda relajar: es la invariante.
  const cacheable = revalidate !== undefined && !token;

  const once = () =>
    fetch(`${API_URL}${path}`, {
      method,
      headers: {
        accept: 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'content-type': body.contentType } : {}),
      },
      ...(body ? { body: body.raw } : {}),
      ...(cacheable ? { next: { revalidate } } : { cache: 'no-store' }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

  let res: Response;
  try {
    res = await once();
  } catch (first) {
    // El reintento solo vale para GET. Repetir un POST de login no tiene
    // costo, pero repetir cualquier otro POST si lo tendria, asi que la regla
    // se ata al metodo y no a la buena intencion de quien llama.
    if (method !== 'GET') {
      logUnreachable(path, first);
      throw new AsLabApiError(ERR.BACKEND_UNREACHABLE, UNREACHABLE_MESSAGE, 503);
    }
    // Un reintento, y uno solo. Por el tunel SSH se cae alguna conexion suelta
    // y un GET de catalogo es idempotente, asi que repetirlo no tiene costo.
    // Si falla dos veces es que la API no esta, y eso hay que decirlo.
    try {
      res = await once();
    } catch (cause) {
      logUnreachable(path, cause);
      throw new AsLabApiError(ERR.BACKEND_UNREACHABLE, UNREACHABLE_MESSAGE, 503);
    }
  }

  const payload = (await res.json().catch(() => null)) as Envelope<T> | null;

  // Un 401/403 con token NO es "la API fallo": es "este token ya no vale".
  //
  // Importa porque el front solo puede leer el `exp` del JWT, y el backend
  // invalida ademas por `token_version` (cambio de contrasena) y por `activo`
  // (cuenta desactivada). De esas dos el front no se entera nunca por el token:
  // se entera por este 401. Si se mapea a UPSTREAM_ERROR como cualquier otro
  // fallo, una sesion muerta se ve igual que una viva para siempre.
  if (token && (res.status === 401 || res.status === 403)) {
    throw new AsLabApiError(
      ERR.SESSION_REJECTED,
      'La API rechazo la sesion. Volve a iniciar sesion.',
      res.status,
      undefined,
      res.headers.get('x-request-id') ?? undefined,
    );
  }

  if (!res.ok || !payload || payload.success === false) {
    throw new AsLabApiError(
      ERR.UPSTREAM_ERROR,
      payload?.message || `La API respondio ${res.status} en ${path}.`,
      res.status === 200 ? 502 : res.status,
      undefined,
      res.headers.get('x-request-id') ?? undefined,
    );
  }

  return payload.data;
}

export async function backendAlive(): Promise<boolean> {
  try {
    await v1<unknown>('/api/alive');
    return true;
  } catch {
    return false;
  }
}

/* ── Formas crudas de la v1 ───────────────────────────────────────────────── */

/** `GET /api/v1/company/list-with-crawlers`, clave = company_name. */
type V1CompanyMap = Record<
  string,
  {
    company_id: number;
    company_name: string;
    company_description: string | null;
    domain: string | null;
    category: string | null;
    logo: string | null;
    acronym: string | null;
    acronym_color: string | null;
    scrapers: {
      id: number;
      name: string;
      logo: string | null;
      slug: string | null;
      description: string | null;
      price_per_record: number | null;
      status: string;
    }[];
  }
>;

/** `GET /api/v1/company/{id}/crawlers` (schema ShowFrontCrawler). */
type V1Crawler = {
  crawler_id: number;
  crawler_name: string;
  crawler_description: string | null;
  crawler_example: string | null;
  company_id: number | null;
  category_id: number | null;
  crawlers_type: string | null;
  input_schema: string | null;
  output_schema: string | null;
  output_sample: string | null;
  curl: string | null;
};

/** `GET /api/v1/crawler/get_by_slug/{slug}`. */
type V1Detail = {
  crawler_id: number;
  crawler_name: string;
  crawler_description: string | null;
  crawlers_type: string | null;
  input_schema: Record<string, unknown> | null;
  input_example: unknown;
  output_schema: Record<string, unknown> | null;
  output_sample: unknown;
  curl: string | null;
  price_per_record: number | string | null;
};

/* ── Traducciones ─────────────────────────────────────────────────────────── */

/** La v1 serializa el enum CrawlerType como "PDP" | "Discovery". */
function toType(raw: string | null | undefined): ScraperType {
  return String(raw).toLowerCase() === 'discovery' ? 'discovery' : 'pdp';
}

/**
 * Estado. La v1 solo distingue activo de inactivo, y `list-with-crawlers` ya
 * filtra los inactivos. El caso de precio sin configurar se marca `draft`
 * porque el propio backend se niega a correrlo: `get_runnable_crawler` tira
 * "Crawler price is not configured". Un scraper que no se puede cobrar no
 * esta a la venta.
 */
function toStatus(pricePerRecord: number | null): ScraperStatus {
  if (pricePerRecord === null || pricePerRecord === 0) return 'draft';
  return 'active';
}

/** Precio por 1.000 registros (doc §12.3) a partir del precio por registro. */
function toPricePer1k(pricePerRecord: number | null): number {
  if (!pricePerRecord) return 0;
  return Math.round(pricePerRecord * 1000 * 1e4) / 1e4;
}

/** `jobs_to_not_include` -> "Jobs to not include". */
function humanize(key: string): string {
  const spaced = key.replace(/[_-]+/g, ' ').trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

const INPUT_TYPES: Record<string, InputField['type']> = {
  url: 'url',
  string: 'string',
  text: 'string',
  // `country` es texto libre en la v1 (sin lista de valores): no hay enum que
  // ofrecer sin inventarnos el catalogo de paises que el scraper acepta.
  country: 'string',
  number: 'number',
  boolean: 'boolean',
  date: 'date',
  array: 'string_list',
};

/**
 * `input_schema` de la v1: objeto { nombre: { type, required, tooltip,
 * visibility_to_public, validation_rules } } (ADR-08).
 *
 * Los campos con `visibility_to_public: false` se descartan SIEMPRE, no solo
 * para Bright Data como hace el backend en `filter_public_input_schema`: son
 * campos internos (`discovery_input`, contadores) y mostrarlos invitaria al
 * usuario a mandar algo que el scraper rechaza.
 */
function toInputFields(
  schema: Record<string, unknown> | null,
  /** `input_example` del detalle: valores reales, sirven de placeholder. */
  example?: unknown,
): InputField[] {
  if (!schema) return [];

  const sample =
    Array.isArray(example) && example.length > 0 && typeof example[0] === 'object' && example[0] !== null
      ? (example[0] as Record<string, unknown>)
      : {};

  const fields: InputField[] = [];

  for (const [name, rawValue] of Object.entries(schema)) {
    if (typeof rawValue !== 'object' || rawValue === null) continue;
    const raw = rawValue as Record<string, unknown>;

    if (raw.visibility_to_public === false) continue;

    const tooltip = typeof raw.tooltip === 'string' && raw.tooltip.trim() ? raw.tooltip.trim() : undefined;
    const exampleValue = sample[name];

    // `validate_inputs` del backend lee `options`, asi que un campo con lista
    // cerrada de valores es un enum aunque su `type` diga "string".
    const options = Array.isArray(raw.options)
      ? raw.options.map((o) => ({ value: String(o), label: String(o) }))
      : undefined;

    fields.push({
      name,
      label: humanize(name),
      type: options ? 'enum' : (INPUT_TYPES[String(raw.type)] ?? 'unsupported'),
      required: raw.required === true,
      description: tooltip,
      options,
      placeholder:
        typeof exampleValue === 'string' || typeof exampleValue === 'number'
          ? String(exampleValue)
          : undefined,
    });
  }

  // Los requeridos primero: es el orden en el que alguien llena un formulario.
  return fields.sort((a, b) => Number(b.required) - Number(a.required));
}

/**
 * `output_schema` de la v1: { columna: { type, active, description, pii, ... } }.
 * Las columnas con `active: false` no salen en el resultado, asi que no se
 * prometen.
 */
function toOutputColumns(schema: Record<string, unknown> | null): { key: string; label: string }[] {
  if (!schema) return [];
  return Object.entries(schema)
    .filter(([, v]) => !(typeof v === 'object' && v !== null && (v as Record<string, unknown>).active === false))
    .map(([key]) => ({ key, label: humanize(key) }));
}

/**
 * `output_sample` puede venir como un registro suelto, como lista de registros
 * o como string vacio (el caso de hoy: la carpeta de ejemplos no existe en el
 * repo del backend). La tabla del front espera filas.
 */
function toOutputExample(sample: unknown): Record<string, unknown>[] {
  if (Array.isArray(sample)) return sample.filter((r): r is Record<string, unknown> => typeof r === 'object' && r !== null);
  if (sample && typeof sample === 'object') return [sample as Record<string, unknown>];
  return [];
}

function oneLine(text: string | null | undefined, fallback: string): string {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim();
  return clean || fallback;
}

/* ── Catalogo ─────────────────────────────────────────────────────────────── */

export type BackendCatalog = {
  summaries: ScraperSummary[];
  categories: string[];
  /** Para que el detalle pueda completar empresa, dominio y categoria. */
  bySlug: Map<string, ScraperSummary>;
  /**
   * Descripcion de empresa por dominio normalizado.
   *
   * Es el UNICO dato de la grilla de dominios que no se puede derivar del
   * catalogo, y la v1 ya lo trae en la misma respuesta que se pide igual
   * (`company_description` de list-with-crawlers), asi que viaja gratis. En
   * fixtures y en la v2 el mapa viene vacio y la tarjeta se arma sin el.
   */
  companyDescriptions: Map<string, string>;
  /**
   * Monograma por empresa: color de fondo y color de letra, como los usa
   * Crawlos. `company_logo` de la v1 guarda un COLOR, no una URL.
   */
  companyMonograms: Map<string, { logo: string | null; acronym: string | null; color: string | null }>;
};

/**
 * Arma el catalogo con las dos llamadas que hacen falta:
 *
 *   list-with-crawlers      -> slug, precio, empresa, dominio, categoria, logo
 *   company/{id}/crawlers   -> tipo y input_schema (para "que necesita")
 *
 * La segunda es una por empresa (hoy ~14). Se hace porque el doc §12.3 pide
 * que la tarjeta diga que necesita el scraper SIN abrir nada, y el endpoint de
 * lista no trae los inputs. Las dos llamadas van cacheadas.
 */
export async function getBackendCatalog(): Promise<BackendCatalog> {
  const companies = await v1<V1CompanyMap>('/api/v1/company/list-with-crawlers', { revalidate: CATALOG_REVALIDATE_S });
  const entries = Object.values(companies ?? {});

  const crawlerRows = await mapLimit(entries, MAX_IN_FLIGHT, async (company) => {
    try {
      return await v1<V1Crawler[]>(`/api/v1/company/${company.company_id}/crawlers`, { revalidate: CATALOG_REVALIDATE_S });
    } catch {
      // Si una empresa falla, el resto del catalogo sigue sirviendo. Los
      // scrapers de esa empresa quedan sin tipo ni inputs, no desaparecen.
      return [] as V1Crawler[];
    }
  });

  const byId = new Map<number, V1Crawler>();
  for (const rows of crawlerRows) for (const row of rows ?? []) byId.set(row.crawler_id, row);

  const summaries: ScraperSummary[] = [];

  for (const company of entries) {
    for (const s of company.scrapers ?? []) {
      // Sin slug no hay URL ni corrida posible: el front no lo puede usar.
      if (!s.slug) continue;

      const row = byId.get(s.id);
      let inputSchema: Record<string, unknown> | null = null;
      if (row?.input_schema) {
        try {
          inputSchema = JSON.parse(row.input_schema) as Record<string, unknown>;
        } catch {
          inputSchema = null;
        }
      }

      const price = typeof s.price_per_record === 'number' ? s.price_per_record : null;

      summaries.push(
        scraperSummarySchema.parse({
          slug: s.slug,
          name: s.name,
          company: company.company_name,
          domain: company.domain ?? company.company_name,
          category: company.category ?? 'Sin categoría',
          type: toType(row?.crawlers_type),
          summary: oneLine(s.description ?? company.company_description, s.name),
          provider: null,
          status: toStatus(price),
          // La v1 no reporta salud. Ver healthSourceSchema.
          health: 'unknown',
          health_source: 'unreported',
          health_checked_at: null,
          price_per_1k_records: toPricePer1k(price),
          price_unit: 'credits',
          required_inputs: toInputFields(inputSchema)
            .filter((f) => f.required)
            .map((f) => f.label),
          // `company_logo` de la v1 guarda un COLOR de marca ("#0A66C2"), no la
          // URL de un logo: se usa con el acronimo. No hay URL de logo en la v1.
          logo_url: null,
          views: 0,
        }),
      );
    }
  }

  // Sin salud que ordenar y sin `views`, el orden alfabetico por empresa es el
  // unico que no finge un criterio de relevancia (RF-CAT-05 queda pendiente).
  summaries.sort((a, b) => a.company.localeCompare(b.company) || a.name.localeCompare(b.name));

  const companyDescriptions = new Map<string, string>();
  const companyMonograms = new Map<string, { logo: string | null; acronym: string | null; color: string | null }>();

  for (const company of entries) {
    const key = (company.domain ?? company.company_name ?? '').replace(/^www\./, '').toLowerCase();
    if (!key) continue;

    const text = company.company_description?.trim();
    if (text) companyDescriptions.set(key, text);

    companyMonograms.set(key, {
      logo: company.logo?.trim() || null,
      acronym: company.acronym?.trim() || null,
      color: company.acronym_color?.trim() || null,
    });
  }

  return {
    summaries,
    categories: [...new Set(summaries.map((s) => s.category))].sort(),
    bySlug: new Map(summaries.map((s) => [s.slug, s])),
    companyDescriptions,
    companyMonograms,
  };
}

/* ── Detalle ──────────────────────────────────────────────────────────────── */

export async function getBackendScraper(slug: string): Promise<ScraperDetail | null> {
  let detail: V1Detail;
  try {
    detail = await v1<V1Detail>(`/api/v1/crawler/get_by_slug/${encodeURIComponent(slug)}`);
  } catch (err) {
    // La v1 contesta 500 con "ERROR fetching crawler" tanto si el slug no
    // existe como si algo se rompio: no distingue. Tratarlo como "no existe"
    // es lo menos malo, y queda anotado para T-1.6.
    if (err instanceof AsLabApiError && (err.status === 404 || err.status === 500)) return null;
    throw err;
  }
  if (!detail) return null;

  // Empresa, dominio y categoria viven en el catalogo, no en este endpoint.
  const { bySlug } = await getBackendCatalog();
  const summary = bySlug.get(slug);

  const price =
    detail.price_per_record === null || detail.price_per_record === undefined
      ? null
      : Number(detail.price_per_record);

  const inputFields = toInputFields(detail.input_schema, detail.input_example);

  return scraperDetailSchema.parse({
    slug,
    name: detail.crawler_name,
    company: summary?.company ?? detail.crawler_name,
    domain: summary?.domain ?? '',
    category: summary?.category ?? 'Sin categoría',
    type: toType(detail.crawlers_type),
    summary: oneLine(detail.crawler_description, detail.crawler_name),
    provider: null,
    status: toStatus(Number.isFinite(price) ? price : null),
    health: 'unknown',
    health_source: 'unreported',
    health_checked_at: null,
    price_per_1k_records: toPricePer1k(Number.isFinite(price) ? price : null),
    price_unit: 'credits',
    required_inputs: inputFields.filter((f) => f.required).map((f) => f.label),
    logo_url: summary?.logo_url ?? null,
    views: 0,

    description: oneLine(detail.crawler_description, ''),
    input_fields: inputFields,
    output_columns: toOutputColumns(detail.output_schema),
    output_example: toOutputExample(detail.output_sample),
    // La v1 manda el curl listo, con `Bearer YOUR_TOKEN` de marcador. Se
    // chequea igual: si alguna vez viniera un token de verdad, no se muestra.
    curl_example: toCurlExample(detail.curl),
    source_repo: null,
    external_url: null,
    default_max_records: null,
    timeout_s: null,
  });
}

/* ── Corridas ─────────────────────────────────────────────────────────────── */

/**
 * Techo de costo. Misma formula que `run_service.estimate_credits` del backend
 * (registros x precio por registro, redondeo a entero), porque la v1 solo
 * expone `preview_run()` por MCP y no por REST.                      -> T-1.6
 *
 * `balance` es el saldo real de `getUserCreditsV1` cuando hay sesion, y `null`
 * cuando no la hay. Esa diferencia es el motivo del login: afirmar "te alcanza"
 * sin haber mirado el saldo seria inventarlo, asi que sin sesion
 * `sufficient_balance` viaja en `null` y no en `true`.
 *
 * `computed_by` sigue siendo `'front'` AUNQUE haya sesion, y a proposito: lo
 * que la sesion cambia es de donde sale el SALDO, no quien calcula el TECHO.
 * El techo lo sigue calculando AS Lab porque la v1 no lo expone por HTTP.
 * Marcarlo `'api'` seria atribuirle a la API un numero que no devolvio.
 */
export function estimateFromBackend(pricePer1k: number, maxRecords: number, balance: number | null) {
  const credits = Math.round((maxRecords * pricePer1k) / 1000);
  return {
    max_records: maxRecords,
    max_cost: credits,
    balance,
    unit: 'credits' as const,
    // Con saldo conocido se puede comparar; sin saldo no se afirma nada.
    sufficient_balance: balance === null ? null : credits <= balance,
    computed_by: 'front' as const,
  };
}

/* ── Sesion ───────────────────────────────────────────────────────────────── */

/**
 * `POST /api/auth/` — form-encoded, `email` + `password`.
 *
 * Tiene DOS rarezas que obligan a no usar el helper `v1()`:
 *
 *   1. **La respuesta OK no viene en el sobre.** `auth_router.login` devuelve
 *      `Token(access_token, token_type)` plano, sin `{success, result, data}`.
 *      `v1()` devuelve `payload.data`, que aca seria `undefined`.
 *   2. **El error SI viene en el sobre**, porque el router no re-levanta la
 *      excepcion: devuelve `ErrorResponse(message="Error al iniciar sesion",
 *      code=400)` y `error_status_middleware` convierte ese `code` en el status
 *      HTTP. Asi que un 400 trae sobre y un 200 no.
 *
 * ── Y LA RAREZA QUE IMPORTA DE VERDAD ─────────────────────────────────────
 *
 * `auth_service.generate_token` distingue los dos casos de fallo:
 *
 *     if not user:          -> 400 "Incorrect email/username or password"
 *     if not user.activo:   -> 400 "User is not active"
 *
 * pero `auth_router.login` **tapa los dos** con el mismo
 * `message: "Error al iniciar sesion"`; el detail solo va al log del servidor.
 * El front no puede distinguir contrasena equivocada de cuenta sin activar, y
 * por eso el mensaje de la UI tiene que cubrir los dos casos sin mentir en
 * ninguno (§6.4, RNF-USA-03).
 *
 * Que `verify_email` no ponga `activo = True` es la Q9, con dueno asignado.
 * No es algo que el front pueda arreglar: pedirlo es feedback para el backend.
 *                                                        -> Q9 / T-1.6
 *
 * Nunca se loguea la contrasena, ni el token, ni el cuerpo de la respuesta.
 */
export async function loginV1(email: string, password: string): Promise<string> {
  if (!API_URL) throw new AsLabApiError(ERR.NO_API_URL, 'AS_LAB_API_URL no esta configurada.', 500);

  const form = new URLSearchParams({ email, password });

  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/auth/`, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (cause) {
    // Sin reintento: un POST de login no se repite solo.
    logUnreachable('/api/auth/', cause);
    throw new AsLabApiError(ERR.BACKEND_UNREACHABLE, UNREACHABLE_MESSAGE, 503);
  }

  const payload = (await res.json().catch(() => null)) as
    | { access_token?: unknown; token_type?: unknown; success?: boolean; message?: string; code?: number }
    | null;

  // Se mira el status Y el cuerpo, no solo el status.
  //
  // El 400 llega como 400 porque `error_status_middleware` reescribe el status
  // HTTP a partir del `code` del cuerpo. Eso hoy funciona (verificado contra el
  // servidor real), pero depende de un middleware del backend: si deja de
  // reescribirlo, o si un proxy normaliza el status, el cuerpo sigue siendo
  // `{success: false, code: 400}` con un 200 encima. Sin esta segunda
  // condicion, quien se equivoco la contrasena veria "algo fallo de nuestro
  // lado" y reintentaria para siempre en vez de corregir la contrasena.
  const bodySaysBadRequest = payload?.success === false && payload?.code === 400;

  if (res.status === 400 || bodySaysBadRequest) {
    // El unico caso que la UI trata distinto, y con un solo mensaje porque el
    // backend no distingue. `INVALID_CREDENTIALS` es nuestro codigo, no suyo.
    throw new AsLabApiError(ERR.INVALID_CREDENTIALS, 'Email o contrasena incorrectos.', 400);
  }

  if (!res.ok || !payload) {
    throw new AsLabApiError(
      ERR.UPSTREAM_ERROR,
      payload?.message || `La API respondio ${res.status} al iniciar sesion.`,
      res.status === 200 ? 502 : res.status,
      undefined,
      res.headers.get('x-request-id') ?? undefined,
    );
  }

  if (typeof payload.access_token !== 'string' || !payload.access_token) {
    // 200 sin token: la API cambio de forma. Falla aca con un mensaje claro en
    // vez de dejar una sesion vacia que rompe tres pantallas mas adelante.
    throw new AsLabApiError(ERR.UPSTREAM_ERROR, 'La API no devolvio un token al iniciar sesion.', 502);
  }

  return payload.access_token;
}

/** `GET /api/v1/usuario/user_credits_and_subscription`. Este SI usa el sobre. */
type V1Credits = {
  available_credits: number | null;
  reserved_credits: number | null;
  active_subscription: { plan_name?: string | null } | null;
  available_plans: unknown[];
};

/**
 * Saldo real de la cuenta, en CREDITOS.
 *
 * `available_credits` ya viene neto: `credits_service.get_available_credits`
 * suma las pools no vencidas y le resta `reserved_credits`. No hay que
 * restarle nada mas aca, y restarlo de nuevo mostraria menos saldo del que hay.
 *
 * El endpoint pide sesion (`get_current_active_user`) pero **no pide el scope
 * `client`**: el saldo se puede leer con cualquier cuenta activa. Correr un
 * scraper si lo pide, y eso es T-7.2.
 *
 * Cuanto vale un credito en dolares es la **Q2** (dueno: Francisco). Mientras
 * siga abierta, el saldo se muestra en creditos y no se convierte.
 */
export async function getUserCreditsV1(token: string): Promise<{ credits: number | null; plan: string | null }> {
  const data = await v1<V1Credits>('/api/v1/usuario/user_credits_and_subscription', { token });

  return {
    credits: typeof data?.available_credits === 'number' ? data.available_credits : null,
    plan:
      data?.active_subscription && typeof data.active_subscription.plan_name === 'string'
        ? data.active_subscription.plan_name
        : null,
  };
}

/* ── Historial de corridas ────────────────────────────────────────────────── */

/**
 * `GET /api/v1/crawler/get_user_crawler_executions`.
 *
 * Este endpoint SI existe y SI devuelve datos reales, a diferencia del
 * lanzamiento (`createRun`, que necesita T-7.2). Pide JWT con scope `client`.
 *
 * Lo que devuelve, campo por campo (`ShowUserCrawlerExecution`):
 *   execution_id, status, start_at, end_at, crawler_id, crawler_name,
 *   limit_of_records, total_records, input_number, is_special_crawl
 *
 * ── Lo que NO devuelve, y por que importa ──────────────────────────────────
 *   · SLUG del scraper. Solo `crawler_id` y `crawler_name`, asi que una fila
 *     del historial no se puede linkear a su scraper del catalogo.  -> T-1.6
 *   · SUCCESS RATE. La columna existe en la tabla `crawler_executions` y el
 *     webhook la escribe, pero el schema de salida no la incluye.   -> T-1.6
 *   · CREDITOS. `credits_reservation` y `payment_status` estan en la tabla
 *     (son campos de AS Lab Credits) y tampoco salen. O sea que el historial
 *     no puede decir cuanto costo cada corrida.                     -> T-1.6
 *   · ERROR. La columna `error` existe y no se expone: una corrida fallida
 *     no puede decir por que fallo.                                 -> T-1.6
 */
type V1Execution = {
  execution_id: string;
  status: string;
  start_at: string | null;
  end_at: string | null;
  crawler_id: number | null;
  crawler_name: string | null;
  limit_of_records: number | null;
  total_records: number | null;
  input_number: number | null;
  is_special_crawl: boolean | null;
};

type V1ExecutionPage = {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
  items: V1Execution[];
};

/**
 * Normaliza una fecha de la v1 a ISO con zona.
 *
 * Hace falta de verdad, no por prolijidad: las columnas son `TIMESTAMP` de
 * MySQL y el backend las escribe con `datetime.utcnow()`, asi que FastAPI las
 * serializa SIN zona (`2026-11-18T12:34:56`). `z.string().datetime()` rechaza
 * eso, asi que sin esta funcion el historial entero falla la validacion del
 * contrato con un error que no dice nada sobre la causa.
 *
 * Se asume UTC porque el backend guarda UTC (`utcnow`), que es lo mismo que
 * dice la cabecera de la tabla del diseno: "EXECUTION DATE (GMT)".
 */
function toIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  // Ya trae zona (Z, +03:00, -0300): se respeta.
  if (/(?:Z|[+-]\d{2}:?\d{2})$/.test(trimmed)) return new Date(trimmed).toISOString();
  const parsed = new Date(`${trimmed.replace(' ', 'T')}Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

/**
 * `ExecutionStatus` de la v1 -> `runStatusSchema` del contrato.
 *
 * `TASK_FINISHED` es el unico que no tiene traduccion limpia. En la v1
 * significa que el proveedor externo (Bright Data) dio el snapshot por `ready`
 * y los registros ya existen, pero la corrida local todavia NO esta cerrada:
 * `cancel_special_scraper` la sigue aceptando como cancelable. O sea que no es
 * terminal. Se mapea a RUNNING porque es lo unico que no miente sobre las dos
 * cosas que la UI decide con este dato —si se sigue polleando y si se puede
 * cancelar—, aunque pierda el matiz de que ya hay resultados.
 *
 * Inventar un estado nuevo en el contrato seria peor: §10.2 define la maquina
 * de estados y el front no es quien la extiende. Queda anotado para T-1.6.
 */
const V1_STATUS_TO_CONTRACT: Record<string, RunStatus> = {
  CREATED: 'QUEUED',
  RUNNING: 'RUNNING',
  TASK_FINISHED: 'RUNNING',
  COMPLETED: 'SUCCEEDED',
  FAILED_EXECUTION: 'FAILED',
  FAILED_LAUNCH: 'LAUNCH_FAILED',
  STOPPED: 'CANCELLED',
};

/**
 * El camino de vuelta, para el filtro por estado.
 *
 * No es la inversa exacta del mapa de arriba y no puede serlo: RUNNING del
 * contrato cubre dos estados de la v1 (RUNNING y TASK_FINISHED) y el endpoint
 * acepta UN solo `status_filter`. Con RUNNING se manda `RUNNING`, que es el
 * caso comun; una corrida en TASK_FINISHED no aparece al filtrar por "en
 * curso". Por eso el filtro de estado del historial ofrece solo los estados
 * que la v1 sabe filtrar sin perder filas, y no toda la enumeracion.
 */
const CONTRACT_STATUS_TO_V1: Partial<Record<RunStatus, string>> = {
  QUEUED: 'CREATED',
  RUNNING: 'RUNNING',
  SUCCEEDED: 'COMPLETED',
  FAILED: 'FAILED_EXECUTION',
  LAUNCH_FAILED: 'FAILED_LAUNCH',
  CANCELLED: 'STOPPED',
};

/** Los estados que el filtro puede ofrecer sin mentir. Ver el comentario de arriba. */
export const V1_FILTERABLE_STATUSES = Object.keys(CONTRACT_STATUS_TO_V1) as RunStatus[];

export type RunHistoryQuery = {
  page: number;
  perPage: number;
  /** Filtra por nombre parcial del scraper (la v1 hace el LIKE en servidor). */
  q?: string;
  status?: RunStatus;
};

export async function getBackendRunHistory(token: string, query: RunHistoryQuery): Promise<RunList> {
  const params = new URLSearchParams({
    page: String(query.page),
    per_page: String(query.perPage),
  });
  if (query.q?.trim()) params.set('crawler_name', query.q.trim());

  const v1Status = query.status ? CONTRACT_STATUS_TO_V1[query.status] : undefined;
  if (v1Status) params.set('status_filter', v1Status);

  const page = await v1<V1ExecutionPage>(
    `/api/v1/crawler/get_user_crawler_executions?${params.toString()}`,
    { token },
  );

  return runListSchema.parse({
    page: page.page,
    per_page: page.per_page,
    total: page.total,
    total_pages: page.total_pages,
    items: (page.items ?? []).map((e) => ({
      id: e.execution_id,
      // El nombre puede venir null si el crawler fue borrado; la fila existe
      // igual y se muestra, porque la corrida ocurrio y se cobro.
      scraper_name: e.crawler_name ?? `#${e.crawler_id ?? '?'}`,
      scraper_slug: null,
      status: V1_STATUS_TO_CONTRACT[e.status] ?? 'FAILED',
      started_at: toIso(e.start_at),
      ended_at: toIso(e.end_at),
      records: e.total_records ?? null,
      inputs_count: e.input_number ?? null,
      max_records: e.limit_of_records ?? null,
      external: Boolean(e.is_special_crawl),
    })),
  });
}

/* ── Suscripcion, packs y compras ─────────────────────────────────────────── */

/**
 * `GET /api/v1/usuario/user-credit-purchases?page&page_size`.
 *
 * Es la pantalla de Facturas del brief (seccion 10), y los datos son reales.
 * Lo que la v1 NO manda esta anotado en lib/contract/billing.ts: la moneda del
 * importe, y el `is_active` de los packs.
 *
 * El endpoint arma cada fila en el backend y le pega `invoice_pdf` e
 * `invoice_status` consultando Stripe por cada compra. Si Stripe no responde,
 * la fila llega SIN esos dos campos en vez de fallar: por eso los dos son
 * opcionales aca y la pantalla muestra "Sin informar" en vez de un hueco.
 */
type V1Purchase = {
  id: number;
  purchase_type: string | null;
  price: number | null;
  credits_obtained: number | null;
  purchase_date: string | null;
  payment_method: string | null;
  product_name?: string | null;
  invoice_pdf?: string | null;
  invoice_status?: string | null;
};

type V1Purchases = {
  items: V1Purchase[];
  pagination: { page: number; page_size: number; total: number; pages: number };
};

export async function getBackendPurchases(
  token: string,
  page: number,
  pageSize: number,
): Promise<PurchaseList> {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  const data = await v1<V1Purchases>(`/api/v1/usuario/user-credit-purchases?${params.toString()}`, { token });

  const items = (data?.items ?? []).map((p) => {
    const type = String(p.purchase_type).toLowerCase();

    return {
      id: String(p.id),
      type: type === 'subscription' || type === 'pack' ? type : 'unknown',
      product_name: p.product_name?.trim() || null,
      credits: typeof p.credits_obtained === 'number' ? p.credits_obtained : null,
      amount: typeof p.price === 'number' ? p.price : null,
      // La v1 no manda moneda. Ver la cabecera de lib/contract/billing.ts.
      amount_currency: null,
      date: toIsoOrNull(p.purchase_date),
      payment_method: p.payment_method?.trim() || null,
      status: toPurchaseStatus(p.invoice_status),
      receipt_url: p.invoice_pdf?.trim() || null,
    };
  });

  const pagination = data?.pagination;

  return purchaseListSchema.parse({
    data: items,
    page: pagination?.page ?? page,
    pages: pagination?.pages ?? 0,
    total: pagination?.total ?? items.length,
  });
}

/**
 * `GET /api/v1/payment/get_packs`.
 *
 * Devuelve TODOS los packs de la tabla, activos y de baja: el endpoint no
 * filtra `is_active` y el campo no viaja, asi que el front no puede saber
 * cual esta vigente. Hueco anotado para T-1.6.
 */
type V1Pack = { pack_name: string | null; credits: number | null; price: number | string | null; duration: number | null };

export async function getBackendPacks(token: string): Promise<CreditPack[]> {
  const data = await v1<V1Pack[]>('/api/v1/payment/get_packs', { token });

  return (data ?? [])
    .filter((p) => Boolean(p?.pack_name))
    .map((p) =>
      creditPackSchema.parse({
        name: String(p.pack_name),
        credits: typeof p.credits === 'number' ? p.credits : 0,
        price: p.price === null || p.price === undefined ? null : Number(p.price),
        price_currency: null,
        duration_days: typeof p.duration === 'number' && p.duration > 0 ? p.duration : null,
      }),
    );
}

/**
 * `GET /api/v1/payment/get_customer_portal_link`.
 *
 * OJO: el `return_url` que arma el backend apunta a `/dashboard/subscription`,
 * que es una ruta del dashboard viejo y en AS Lab no existe. Quien entre al
 * portal y vuelva va a caer en un 404 del front. No tiene arreglo desde aca:
 * la URL la arma el backend con su `FRONTEND_URL`. Hueco para T-1.6.
 */
export async function getBackendPortalUrl(token: string): Promise<string | null> {
  const data = await v1<{ portal_url?: string | null }>('/api/v1/payment/get_customer_portal_link', { token });
  return data?.portal_url?.trim() || null;
}

/** La v1 manda `purchase_date` sin zona. Se asume UTC, como el resto. */
function toIsoOrNull(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const withZone = /[Zz]|[+-]\d{2}:?\d{2}$/.test(raw) ? raw : `${raw}Z`;
  const d = new Date(withZone);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/**
 * Deja pasar el curl de ejemplo solo si NO trae una credencial.
 *
 * La v1 arma la cadena con `Bearer YOUR_TOKEN`, un marcador. Pero el campo
 * viene de la base y nadie garantiza que siga asi, y esto se renderiza en el
 * navegador: si algun dia aparece un token real, lo que se publica es la
 * credencial de alguien. Asi que se acepta el marcador y se descarta
 * cualquier otra cosa que parezca un token.
 *
 * Preferir no mostrar el ejemplo antes que mostrar un secreto.
 */
function toCurlExample(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;

  const curl = raw.trim();
  if (!curl) return null;

  // El token va entre comillas en el comando (`'Authorization: Bearer X'`),
  // asi que la clase excluye comillas: con `\S+` la captura se llevaba la
  // comilla de cierre y el marcador legitimo no coincidia con la lista.
  const bearer = /Bearer\s+([^\s'"]+)/i.exec(curl);
  if (bearer && !/^(YOUR_TOKEN|<[^>]+>|\$\{?[A-Z_]+\}?|TOKEN|API_KEY)$/i.test(bearer[1]!)) {
    return null;
  }

  return curl;
}
