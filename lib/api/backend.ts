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
import { AsLabApiError, ERR } from '@/lib/contract/errors';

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

  return {
    summaries,
    categories: [...new Set(summaries.map((s) => s.category))].sort(),
    bySlug: new Map(summaries.map((s) => [s.slug, s])),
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
