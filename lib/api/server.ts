import 'server-only';

import {
  scraperDetailSchema,
  scraperListSchema,
  type ScraperDetail,
  type ScraperList,
  type ScraperSummary,
} from '@/lib/contract/scrapers';
import { runEstimateSchema, runSchema, type CreateRun, type Run, type RunEstimate } from '@/lib/contract/runs';
import { AsLabApiError, apiErrorSchema } from '@/lib/contract/errors';
import { scraperFixtures } from './fixtures';

/* ============================================================================
   BFF — LA UNICA PUERTA A LA API v2
   ----------------------------------------------------------------------------
   Doc §12.1: "route handlers y server actions son la unica puerta a la API; el
   token nunca llega al navegador".

   El `import 'server-only'` lo hace cumplir de verdad: si un componente
   cliente importa este modulo, el build falla. No es una convencion que haya
   que recordar, es un error de compilacion.

   Dos modos:
     - FIXTURES  (hoy): no hay API v2 todavia (EP-5). Devuelve datos locales.
     - PROXY     (cuando T-1.6 cierre el contrato): reenvia a la API real con
                 la API key desde el entorno del servidor.

   Cambiar de modo es cambiar variables de entorno. Ningun componente se toca.
   ========================================================================= */

const API_URL = process.env.AS_LAB_API_URL;
const API_KEY = process.env.AS_LAB_API_KEY;
const FORCE_FIXTURES = process.env.AS_LAB_USE_FIXTURES === '1';

export function usingFixtures(): boolean {
  return FORCE_FIXTURES || !API_URL;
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
    throw new AsLabApiError('UPSTREAM_ERROR', `La API v2 respondio ${res.status}.`, res.status);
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
  if (!usingFixtures()) {
    // El endpoint GET /categories del doc §10.2 cubre esto cuando exista.
    const list = await getScrapers();
    return { categories: [...new Set(list.data.map((s) => s.category))].sort() };
  }
  return { categories: [...new Set(scraperFixtures.map((s) => s.category))].sort() };
}

/* ── Corridas ─────────────────────────────────────────────────────────────── */

/**
 * Doc POST /runs/estimate. Devuelve el TECHO de costo, nunca una prediccion:
 * el cobro real es min(registros reales, limite) x precio (RF-CRE-02).
 */
export async function estimateRun(slug: string, maxRecords: number): Promise<RunEstimate> {
  if (!usingFixtures()) {
    return apiFetch('/runs/estimate', runEstimateSchema, {
      method: 'POST',
      body: JSON.stringify({ scraper_slug: slug, max_records_total: maxRecords }),
    });
  }

  await fixtureDelay();
  const scraper = scraperFixtures.find((s) => s.slug === slug);
  if (!scraper) throw new AsLabApiError('NOT_FOUND', 'Ese scraper no existe.', 404);

  const maxCost = (maxRecords / 1000) * scraper.price_per_1k_records_usd;
  // Saldo de demostracion. El saldo real sale de GET /billing/balance (EP-6).
  const balance = 25;

  return runEstimateSchema.parse({
    max_records: maxRecords,
    max_cost_usd: Math.round(maxCost * 100) / 100,
    balance_usd: balance,
    sufficient_balance: maxCost <= balance,
  });
}

export async function createRun(payload: CreateRun): Promise<Run> {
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
    'NOT_IMPLEMENTED',
    'Todavia no se pueden ejecutar corridas: la API v2 (EP-5) no esta lista. El formulario y la validacion ya funcionan.',
    501,
  );
}
