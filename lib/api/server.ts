import 'server-only';

import { cache } from 'react';

import {
  isRunnable,
  scraperDetailSchema,
  scraperListSchema,
  type ScraperDetail,
  type ScraperList,
  type ScraperSummary,
} from '@/lib/contract/scrapers';
import {
  companyListSchema,
  groupByCompany,
  type CompanyList,
  type CompanySummary,
} from '@/lib/contract/companies';
import {
  runEstimateSchema,
  runListSchema,
  runSchema,
  runStatusSchema,
  type CreateRun,
  type Run,
  type RunEstimate,
  type RunList,
  type RunStatus,
} from '@/lib/contract/runs';
import { AsLabApiError, apiErrorSchema, ERR } from '@/lib/contract/errors';
import { DEMO_CREDITS, DEMO_PLAN, demoUiRequested, isDemoToken, makeDemoToken } from '@/lib/demo';
import {
  purchaseListSchema,
  PURCHASES_PER_PAGE,
  type CreditPack,
  type PurchaseList,
} from '@/lib/contract/billing';
import { scraperFixtures } from './fixtures';
import {
  estimateFromBackend,
  getBackendCatalog,
  getBackendPacks,
  getBackendPortalUrl,
  getBackendPurchases,
  getBackendRunHistory,
  getBackendScraper,
  getUserCreditsV1,
  loginV1,
  V1_FILTERABLE_STATUSES,
} from './backend';

/* ============================================================================
   BFF — LA UNICA PUERTA A LA API v2
   ----------------------------------------------------------------------------
   Doc §12.1: "route handlers y server actions son la unica puerta a la API; el
   token nunca llega al navegador".

   El `import 'server-only'` lo hace cumplir de verdad: si un componente
   cliente importa este modulo, el build falla. No es una convencion que haya
   que recordar, es un error de compilacion.

   Tres modos, y el unico que decide es el entorno:

     - FIXTURES  AS_LAB_USE_FIXTURES=1 o sin AS_LAB_API_URL.
                 Datos locales con la salud real de la auditoria del 18/11/2026.
     - BACKEND   AS_LAB_API_MODE=v1 (lo que hay hoy: D:s-lab-backend).
                 La API real, que NO es la v2 del doc §10.2 sino la v1 de
                 Crawlos renombrada. La traduccion vive entera en
                 `lib/api/backend.ts`, con cada hueco anotado.
     - PROXY     AS_LAB_API_MODE=v2, cuando EP-5 y T-1.6 existan. Reenvia tal
                 cual y valida contra el contrato.

   Ningun componente se toca al cambiar de modo: todos consumen las funciones
   de este archivo y el contrato de `lib/contract/*`.
   ========================================================================= */

const API_URL = process.env.AS_LAB_API_URL;
const API_KEY = process.env.AS_LAB_API_KEY;
const FORCE_FIXTURES = process.env.AS_LAB_USE_FIXTURES === '1';
/** 'v1' = as-lab-backend (lo que existe). 'v2' = la API del doc §10.2. */
const API_MODE = process.env.AS_LAB_API_MODE === 'v2' ? 'v2' : 'v1';

export type ApiMode = 'fixtures' | 'backend-v1' | 'api-v2';

export function apiMode(): ApiMode {
  if (FORCE_FIXTURES || !API_URL) return 'fixtures';
  return API_MODE === 'v2' ? 'api-v2' : 'backend-v1';
}

export function usingFixtures(): boolean {
  return apiMode() === 'fixtures';
}

/**
 * El modo para una peticion AUTENTICADA, que no siempre es `apiMode()`.
 *
 * Un token del modo demo no existe para el backend: mandarlo solo consigue un
 * 401 por pantalla. Asi que una peticion con token demo se trata como si no
 * hubiera backend, y cae en la misma rama que ya existia para ese caso, que
 * devuelve el vacio honesto de cada pantalla.
 *
 * Esto es lo que deja al modo demo convivir con el backend real: el catalogo,
 * que es publico y no lleva token, lo sigue sirviendo el backend; lo de la
 * cuenta, que si lo lleva, se queda en demo. Ninguna pantalla inventa datos
 * del backend: el historial sigue vacio y las compras tambien.
 */
function authedMode(token?: string): ApiMode {
  if (token && isDemoToken(token)) return 'fixtures';
  return apiMode();
}

/**
 * Si la API conectada reporta salud de scrapers. La v1 no tiene columna de
 * salud (solo `active`), asi que la UI tiene que avisarlo en vez de mostrar
 * un catalogo gris sin explicacion. Ver healthSourceSchema y EP-2.
 */
export function healthIsReported(): boolean {
  return apiMode() !== 'backend-v1';
}

/** Latencia simulada para que los estados de carga se vean en desarrollo. */
const FIXTURE_DELAY_MS = 120;

async function fixtureDelay() {
  if (process.env.NODE_ENV === 'development') {
    await new Promise((r) => setTimeout(r, FIXTURE_DELAY_MS));
  }
}

/**
 * Llamada a la API real. Valida la respuesta contra el contrato antes de
 * devolverla: si la API se desvia de §10.2, el front falla aca con un mensaje
 * claro en vez de romperse mas adelante con un `undefined`.
 */
async function apiFetch<T>(path: string, schema: { parse: (v: unknown) => T }, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(API_KEY ? { authorization: `Bearer ${API_KEY}` } : {}),
      ...init?.headers,
    },
    cache: 'no-store',
  });

  const body = await res.json().catch(() => null);

  if (!res.ok) {
    const parsed = apiErrorSchema.safeParse(body);
    if (parsed.success) {
      throw new AsLabApiError(
        parsed.data.error.code,
        parsed.data.error.message,
        res.status,
        parsed.data.error.details,
        parsed.data.error.request_id,
      );
    }
    throw new AsLabApiError(ERR.UPSTREAM_ERROR, `La API v2 respondio ${res.status}.`, res.status);
  }

  return schema.parse(body);
}

/* ── Catalogo ─────────────────────────────────────────────────────────────── */

export type CatalogQuery = {
  q?: string;
  category?: string;
  type?: string;
  provider?: string;
};

function toSummary(s: ScraperDetail): ScraperSummary {
  const { input_fields, output_columns, output_example, description, source_repo, external_url, default_max_records, timeout_s, ...summary } = s;
  return summary;
}

/**
 * Doc RF-CAT-03 (busqueda y filtros) y RF-CAT-05 (orden por relevancia).
 *
 * Nota de catalogo honesto (doc 1.2 principio 2): los scrapers 🔴 y ⚪ SI se
 * listan, al final y marcados, en vez de desaparecer. Un cliente que busca
 * "mercadolibre" tiene que enterarse de que existe y esta caido, no concluir
 * que nunca lo tuvimos. Lo que no se puede es ejecutarlos (RF-CAT-02).
 */
export async function getScrapers(query: CatalogQuery = {}): Promise<ScraperList> {
  if (apiMode() === 'backend-v1') {
    // La v1 no filtra ni pagina en servidor: el filtrado vive en el cliente
    // (CatalogBrowser) sobre la lista completa, como ya lo hacia con fixtures.
    const { summaries } = await getBackendCatalog();
    return scraperListSchema.parse({ data: summaries, next_cursor: null });
  }

  if (!usingFixtures()) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v) params.set(k, v);
    return apiFetch(`/scrapers?${params.toString()}`, scraperListSchema);
  }

  await fixtureDelay();

  const needle = query.q?.trim().toLowerCase();
  const healthOrder = { healthy: 0, degraded: 1, unknown: 2, broken: 3 } as const;

  const data = scraperFixtures
    .filter((s) => {
      if (query.category && s.category !== query.category) return false;
      if (query.type && s.type !== query.type) return false;
      if (query.provider && s.provider !== query.provider) return false;
      if (!needle) return true;
      return [s.name, s.company, s.domain, s.category, s.summary, ...s.output_columns.map((c) => c.label)]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    })
    .map(toSummary)
    .sort((a, b) => {
      const byHealth = healthOrder[a.health] - healthOrder[b.health];
      if (byHealth !== 0) return byHealth;
      return b.views - a.views;
    });

  return scraperListSchema.parse({ data, next_cursor: null });
}

export async function getScraper(slug: string): Promise<ScraperDetail | null> {
  if (apiMode() === 'backend-v1') return getBackendScraper(slug);

  if (!usingFixtures()) {
    try {
      return await apiFetch(`/scrapers/${encodeURIComponent(slug)}`, scraperDetailSchema);
    } catch (err) {
      if (err instanceof AsLabApiError && err.status === 404) return null;
      throw err;
    }
  }

  await fixtureDelay();
  const found = scraperFixtures.find((s) => s.slug === slug);
  return found ? scraperDetailSchema.parse(found) : null;
}

/** Las categorias y tipos que realmente existen en el catalogo, para los filtros. */
export async function getCatalogFacets(): Promise<{ categories: string[] }> {
  if (apiMode() === 'backend-v1') {
    const { categories } = await getBackendCatalog();
    return { categories };
  }

  if (!usingFixtures()) {
    // El endpoint GET /categories del doc §10.2 cubre esto cuando exista.
    const list = await getScrapers();
    return { categories: [...new Set(list.data.map((s) => s.category))].sort() };
  }
  return { categories: [...new Set(scraperFixtures.map((s) => s.category))].sort() };
}

/* ── Empresas (dominios) ──────────────────────────────────────────────────── */

/**
 * La grilla de dominios de la zona app. Crawlos entra al catalogo por empresa
 * y recien adentro muestra los scrapers; ver lib/contract/companies.ts.
 *
 * NO hay endpoint nuevo: se agrupa el catalogo que ya se pide. En modo v1 se
 * completa `description` con lo que la misma respuesta de la v1 ya trajo.
 */
export const getCompanies = cache(async (): Promise<CompanyList> => {
  const list = await getScrapers();
  const companies = groupByCompany(list.data);

  if (apiMode() === 'backend-v1') {
    const { companyDescriptions, companyMonograms } = await getBackendCatalog();
    for (const company of companies) {
      company.description = companyDescriptions.get(company.slug) ?? null;

      // El monograma de color es de Crawlos. El acronimo de la v1 gana sobre
      // el derivado SOLO si vino: muchas empresas lo tienen vacio.
      const mono = companyMonograms.get(company.slug);
      if (mono) {
        company.logo_color = mono.logo;
        company.monogram_color = mono.color;
        if (mono.acronym) company.monogram = mono.acronym.slice(0, 3).toUpperCase();
      }
    }
  }

  return companyListSchema.parse({ data: companies });
});

/**
 * Una empresa y sus scrapers. `null` si el dominio no existe, para que la
 * pagina pueda llamar a notFound() en vez de mostrar una grilla vacia.
 */
export async function getCompany(
  slug: string,
): Promise<{ company: CompanySummary; scrapers: ScraperSummary[] } | null> {
  const key = decodeURIComponent(slug).replace(/^www\./, '').toLowerCase();

  const [list, companies] = await Promise.all([getScrapers(), getCompanies()]);
  const company = companies.data.find((c) => c.slug === key);
  if (!company) return null;

  const scrapers = list.data
    .filter((s) => s.domain.replace(/^www\./, '').toLowerCase() === key)
    // Los que se pueden correr primero, y a igualdad por nombre. Mismo
    // criterio de catalogo honesto que getScrapers: los caidos se listan al
    // final y marcados, no desaparecen (doc 1.2 principio 2).
    .sort((a, b) => Number(isRunnable(b)) - Number(isRunnable(a)) || a.name.localeCompare(b.name));

  return { company, scrapers };
}

/* ── Suscripcion, packs y compras ─────────────────────────────────────────── */

/**
 * Compras de creditos de la cuenta (la pantalla de Facturas).
 *
 * En fixtures devuelve una lista VACIA a proposito. Los fixtures de este repo
 * son la auditoria real del catalogo; inventar compras de creditos seria
 * inventar registros de dinero, y el estado vacio ya dice lo que pasa.
 */
export async function getPurchases(token: string, page = 1): Promise<PurchaseList> {
  if (authedMode(token) === 'backend-v1') {
    return getBackendPurchases(token, page, PURCHASES_PER_PAGE);
  }

  if (authedMode(token) !== 'fixtures') {
    // El §10.2 no define todavia el endpoint de compras. Cuando exista, va aca.
    throw new AsLabApiError(ERR.NOT_IMPLEMENTED, 'La API v2 todavia no expone las compras.', 501);
  }

  return purchaseListSchema.parse({ data: [], page: 1, pages: 0, total: 0 });
}

/** Packs comprables. Vacio fuera de la v1, por la misma razon que arriba. */
export async function getCreditPacks(token: string): Promise<CreditPack[]> {
  if (authedMode(token) === 'backend-v1') return getBackendPacks(token);
  return [];
}

/**
 * URL del portal de pagos de Stripe.
 *
 * `null` cuando no se puede obtener, y la pantalla esconde el boton en vez de
 * ofrecer un enlace que no lleva a ninguna parte. Ojo con el `return_url` que
 * arma el backend: ver getBackendPortalUrl.
 */
export async function getBillingPortalUrl(token: string): Promise<string | null> {
  if (authedMode(token) !== 'backend-v1') return null;
  try {
    return await getBackendPortalUrl(token);
  } catch (err) {
    // Que el portal no se pueda armar NO rompe la pantalla de suscripcion: el
    // plan y el saldo son datos distintos y se leen igual.
    const code = err instanceof AsLabApiError ? err.code : 'UNKNOWN';
    console.error(`[billing] no se pudo obtener el portal de pagos (${code})`);
    return null;
  }
}

/* ── Corridas ─────────────────────────────────────────────────────────────── */

/**
 * Doc POST /runs/estimate. Devuelve el TECHO de costo, nunca una prediccion:
 * el cobro real es min(registros reales, limite) x precio (RF-CRE-02).
 */
export async function estimateRun(slug: string, maxRecords: number, token?: string): Promise<RunEstimate> {
  if (apiMode() === 'backend-v1') {
    const scraper = await getBackendScraper(slug);
    if (!scraper) throw new AsLabApiError(ERR.NOT_FOUND, 'Ese scraper no existe.', 404);

    // Con sesion, el saldo sale de la API. Sin sesion viaja `null`, y el panel
    // dice "no sabemos tu saldo" en vez de afirmar que alcanza.
    //
    // Si la consulta de saldo falla, el techo se devuelve igual con saldo
    // desconocido: que la API de creditos este caida no es razon para dejar a
    // alguien sin ver cuanto le costaria la corrida.
    let balance: number | null = null;
    if (token) {
      try {
        // `getBalance` y no `getUserCreditsV1` a secas: con un token demo
        // devuelve el saldo ficticio en vez de pegarle al backend con un
        // token que no existe, y ademas esta memoizada por request.
        balance = (await getBalance(token)).credits;
      } catch (err) {
        // El techo se devuelve igual con saldo desconocido: que la API de
        // creditos falle no es razon para dejar a alguien sin ver cuanto le
        // costaria. Pero NO se traga en silencio: un 401 aca significa que la
        // sesion ya no vale, y si nadie lo registra el sintoma es invisible
        // (el saldo dice "sin informar" para siempre y nadie sabe por que).
        balance = null;
        const code = err instanceof AsLabApiError ? err.code : 'UNKNOWN';
        console.error(`[estimate] no se pudo leer el saldo (${code}); el techo va con saldo desconocido`);
      }
    }

    return runEstimateSchema.parse(estimateFromBackend(scraper.price_per_1k_records, maxRecords, balance));
  }

  if (!usingFixtures()) {
    return apiFetch('/runs/estimate', runEstimateSchema, {
      method: 'POST',
      body: JSON.stringify({ scraper_slug: slug, max_records_total: maxRecords }),
    });
  }

  await fixtureDelay();
  const scraper = scraperFixtures.find((s) => s.slug === slug);
  if (!scraper) throw new AsLabApiError(ERR.NOT_FOUND, 'Ese scraper no existe.', 404);

  const maxCost = (maxRecords / 1000) * scraper.price_per_1k_records;

  // Saldo de demostracion, y SOLO cuando no hay sesion.
  //
  // Si hay un token, las fixtures no saben nada de esa cuenta: afirmar un
  // saldo de 25 y un "te alcanza" seria inventarle plata a una persona real, y
  // ademas contradeciria al navbar, que en fixtures dice "saldo sin informar"
  // en la misma pantalla. Dos numeros distintos para el mismo dato es peor que
  // no tener el dato.
  const balance = token ? null : 25;

  return runEstimateSchema.parse({
    max_records: maxRecords,
    max_cost: Math.round(maxCost * 100) / 100,
    balance,
    unit: scraper.price_unit,
    sufficient_balance: balance === null ? null : maxCost <= balance,
    // 'front' y no 'api': en fixtures no corrio ninguna API. El techo lo
    // calculo la linea de arriba.
    computed_by: 'front',
  });
}

export async function createRun(payload: CreateRun): Promise<Run> {
  if (apiMode() === 'backend-v1') {
    // `POST /api/v1/crawler/run` EXISTE y funciona, pero pide un JWT de
    // usuario con scope `client`
    // (`Security(get_current_active_user, scopes=["client"])`). Un PAT no
    // sirve: la v1 solo lo acepta en /mcp.
    //
    // La SESION ya existe (`lib/auth/session.ts`): el login quedo hecho. Lo que
    // falta es el lanzamiento en si — mandar el Bearer, mapear la respuesta de
    // la v1 al `runSchema`, y el polling del estado. Eso es **T-7.2**.
    //
    // Hasta entonces esto falla diciendolo, y no manda la corrida: el backend
    // reservaria creditos de verdad de una cuenta de verdad, y el front no
    // sabria mostrar que paso despues.
    throw new AsLabApiError(
      ERR.AUTH_REQUIRED,
      'Todavia no se pueden lanzar corridas desde AS Lab: falta el lanzamiento contra la API (T-7.2). El catalogo, el formulario, la validacion, el costo maximo y tu saldo ya salen de la API real.',
      401,
    );
  }

  if (!usingFixtures()) {
    return apiFetch('/runs', runSchema, {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: payload.idempotency_key ? { 'idempotency-key': payload.idempotency_key } : undefined,
    });
  }

  // Sin EP-5 no hay donde lanzar nada. Devolver una corrida falsa en QUEUED
  // seria mentirle al usuario: la UI mostraria progreso de algo que no corre.
  throw new AsLabApiError(
    ERR.NOT_IMPLEMENTED,
    'Todavia no se pueden ejecutar corridas: la API v2 (EP-5) no esta lista. El formulario y la validacion ya funcionan.',
    501,
  );
}

/* ── Sesion ───────────────────────────────────────────────────────────────── */

/**
 * Intercambia email + contrasena por un JWT. Doc EP-6.
 *
 * Devuelve el token y nada mas: quien lo guarda es `lib/auth/session.ts`, y
 * quien lo pide es la server action. Esta funcion no toca cookies — asi se
 * puede llamar desde un route handler, desde una action o desde un test sin
 * que el almacenamiento de la sesion se meta en el medio.
 *
 * En modo fixtures falla a proposito, con un 501 y no un login falso: una
 * sesion de demostracion dejaria a alguien mirando un saldo inventado y
 * creyendo que puede gastarlo (§7.6).
 */
export async function loginWithPassword(email: string, password: string): Promise<string> {
  // El modo demo emite su propia sesion, haya backend o no. Lo que NO hace es
  // tocar datos del backend: `authedMode` desvia toda peticion con este token.
  // Asi se puede trabajar la UI de la cuenta mientras el catalogo lo sigue
  // sirviendo el backend real.
  //
  // NO se valida la contrasena, y es deliberado: no hay con que compararla, y
  // poner una en el codigo seria una credencial falsa que alguien terminaria
  // reusando. El formato ya lo valida `loginAction` con zod; lo que se escriba
  // en el campo de email es lo que va a aparecer en el encabezado de la cuenta,
  // que es justamente lo que se quiere probar.
  if (demoUiRequested()) return makeDemoToken(email);

  if (apiMode() === 'fixtures') {
    //
    throw new AsLabApiError(
      ERR.NOT_IMPLEMENTED,
      'No hay API contra la que iniciar sesion: AS Lab esta corriendo con datos de demostracion. Configura AS_LAB_API_URL para entrar con tu cuenta.',
      501,
    );
  }

  if (apiMode() === 'backend-v1') return loginV1(email, password);

  // La v2 del §10.2 todavia no define su endpoint de sesion. Cuando lo haga,
  // va aca, y ni la action ni la pantalla de login cambian.
  throw new AsLabApiError(ERR.NOT_IMPLEMENTED, 'El login contra la API v2 todavia no esta definido.', 501);
}

/**
 * Saldo de la cuenta, en la unidad que diga la API (hoy creditos).
 *
 * El token llega **por argumento** y no leyendo la cookie: asi esta funcion
 * sigue siendo una funcion de sus argumentos y no hay forma de que una
 * respuesta con datos de una persona termine cacheada para otra (§6.6).
 *
 * `null` cuando la API no lo reporta o la consulta falla. El saldo es un dato
 * que se muestra, no una autorizacion: quien decide si alcanza es el backend
 * al reservar los creditos.
 *
 * Va envuelto en `cache()` de React, que memoiza POR REQUEST y por argumento.
 * No es una optimizacion cosmetica: en la zona app el layout muestra el saldo
 * en el riel y la pagina de resumen lo muestra en su tarjeta, asi que sin esto
 * cada vista hace DOS llamadas autenticadas al mismo endpoint. Con `cache` hace
 * una. Y como la clave es el token, la memoizacion no puede cruzar sesiones ni
 * sobrevivir al request (§6.6).
 */
export const getBalance = cache(
  async (token: string): Promise<{ credits: number | null; plan: string | null }> => {
    if (authedMode(token) === 'backend-v1') return getUserCreditsV1(token);

    // Saldo ficticio para trabajar la UI. Solo fuera de produccion y solo con
    // la bandera puesta; `authedMode` ya desvio aca si el token es demo, haya
    // backend o no.
    //
    // `null` NO servia para esto, y por eso hubo que tocar aca: `null`
    // significa "la API no lo reporta" y el riel lo muestra como "Sin
    // informar". Es la respuesta correcta sin backend, pero deja la pantalla
    // sin el caso que se quiere mirar.
    if (demoUiRequested()) return { credits: DEMO_CREDITS, plan: DEMO_PLAN };

    return { credits: null, plan: null };
  },
);

/* ── Historial de corridas ────────────────────────────────────────────────── */

export type RunHistoryParams = {
  page?: number;
  perPage?: number;
  q?: string;
  status?: RunStatus;
};

/** Filas por pagina del historial. El diseno del dashboard pide 8. */
export const RUNS_PER_PAGE = 8;

/**
 * Doc RF-RES-01: el historial de corridas de la cuenta que pregunta.
 *
 * El token llega POR ARGUMENTO y no leyendo la cookie, por la misma razon que
 * en `getBalance`: asi esta funcion sigue siendo una funcion de sus argumentos
 * y no hay forma de que el historial de una persona termine cacheado para otra
 * (§6.6).
 *
 * En modo fixtures devuelve una pagina VACIA, y eso es lo correcto: en fixtures
 * `createRun` tira 501, asi que no se puede haber lanzado nada. Inventar tres
 * corridas de demostracion con registros y costos haria que una pantalla de
 * historial se vea igual de llena sin backend que con backend, que es
 * exactamente la confusion que el aviso de modo existe para evitar.
 */
export async function getRunHistory(token: string, params: RunHistoryParams = {}): Promise<RunList> {
  const page = Math.max(1, Math.trunc(params.page ?? 1));
  const perPage = Math.min(100, Math.max(1, Math.trunc(params.perPage ?? RUNS_PER_PAGE)));

  if (authedMode(token) === 'backend-v1') {
    return getBackendRunHistory(token, { page, perPage, q: params.q, status: params.status });
  }

  if (authedMode(token) !== 'fixtures') {
    const search = new URLSearchParams({ page: String(page), per_page: String(perPage) });
    if (params.q?.trim()) search.set('q', params.q.trim());
    if (params.status) search.set('status', params.status);
    return apiFetch(`/runs?${search.toString()}`, runListSchema);
  }

  await fixtureDelay();
  return runListSchema.parse({ items: [], page, per_page: perPage, total: 0, total_pages: 0 });
}

/**
 * Los estados por los que el historial puede filtrar SIN perder filas.
 *
 * Depende del modo porque depende de la API: la v1 acepta un solo
 * `status_filter` y tiene dos estados propios que caen en RUNNING del
 * contrato, asi que ofrecer "en curso" ahi esconderia las corridas en
 * TASK_FINISHED. Ver CONTRACT_STATUS_TO_V1 en backend.ts.
 */
export function runHistoryFilterableStatuses(): RunStatus[] {
  if (apiMode() === 'backend-v1') return V1_FILTERABLE_STATUSES;
  return [...runStatusSchema.options];
}
