import { z } from 'zod';

/* ============================================================================
   CONTRATO — CORRIDAS
   Doc RF-EJE-01..12, RF-RES-01..07, entidad `runs` (§9.1) y POST /runs,
   GET /runs/{id}, POST /runs/estimate (§10.2).
   ========================================================================= */

/**
 * Doc RF-EJE-05. La maquina de estados completa, incluido LAUNCH_FAILED para
 * el caso en que la corrida nunca arranco.
 */
export const runStatusSchema = z.enum([
  'QUEUED',
  'STARTING',
  'RUNNING',
  'SUCCEEDED',
  'PARTIAL',
  'FAILED',
  'CANCELLED',
  'TIMED_OUT',
  'LAUNCH_FAILED',
]);
export type RunStatus = z.infer<typeof runStatusSchema>;

/** Estados en los que la corrida ya no se mueve: el front deja de pollear. */
const TERMINAL: readonly RunStatus[] = [
  'SUCCEEDED',
  'PARTIAL',
  'FAILED',
  'CANCELLED',
  'TIMED_OUT',
  'LAUNCH_FAILED',
];

export function isTerminal(status: RunStatus): boolean {
  return TERMINAL.includes(status);
}

/** Doc RF-EJE-07: cancelar solo tiene sentido si todavia no termino. */
export function isCancellable(status: RunStatus): boolean {
  return !isTerminal(status);
}

/** Doc RF-EJE-01. */
export const createRunSchema = z.object({
  scraper_slug: z.string().min(1),
  inputs: z.array(z.record(z.string(), z.unknown())).min(1),
  max_records_total: z.number().int().positive().optional(),
  max_records_per_input: z.number().int().positive().optional(),
  webhook_url: z.string().url().optional(),
  output_format: z.enum(['json', 'csv']).default('json'),
  idempotency_key: z.string().optional(),
});
export type CreateRun = z.infer<typeof createRunSchema>;

/** Doc RF-EJE-06: progreso real, no una barra inventada. */
export const runProgressSchema = z.object({
  records: z.number().int().nonnegative(),
  inputs_processed: z.number().int().nonnegative(),
  inputs_count: z.number().int().nonnegative(),
  requests: z.number().int().nonnegative(),
  success_rate: z.number().min(0).max(1).nullable(),
});

export const runSchema = z.object({
  id: z.string(),
  scraper_slug: z.string(),
  scraper_name: z.string(),
  status: runStatusSchema,
  progress: runProgressSchema,
  error_code: z.string().nullable(),
  error_message: z.string().nullable(),
  credits_reserved: z.number().nonnegative(),
  credits_charged: z.number().nonnegative().nullable(),
  output_format: z.enum(['json', 'csv']),
  queued_at: z.string().datetime(),
  started_at: z.string().datetime().nullable(),
  ended_at: z.string().datetime().nullable(),
});
export type Run = z.infer<typeof runSchema>;

/**
 * Doc POST /runs/estimate (§10.2) y RF-MCP-04: el costo MAXIMO se muestra
 * antes de ejecutar. El cobro real es min(registros reales, limite) x precio
 * (RF-CRE-02), asi que esto es un techo, nunca una prediccion.
 */
export const runEstimateSchema = z.object({
  max_records: z.number().int().nonnegative(),
  max_cost: z.number().nonnegative(),
  /** `null` cuando el saldo requiere cuenta y todavia no hay login (EP-6). */
  balance: z.number().nullable(),
  /** La unidad del techo y del saldo. Ver priceUnitSchema en scrapers.ts. */
  unit: z.enum(['usd', 'credits']),
  /** `null` cuando no se conoce el saldo: no se puede afirmar ni negar. */
  sufficient_balance: z.boolean().nullable(),
  /**
   * Quien calculo el techo.
   *   api   - lo devolvio la API.
   *   front - lo calculo el BFF con la misma formula que el backend
   *           (registros x precio por registro, run_service.estimate_credits),
   *           porque la v1 solo expone ese calculo por MCP, no por REST.
   */
  computed_by: z.enum(['api', 'front']),
});
export type RunEstimate = z.infer<typeof runEstimateSchema>;

/* ── Historial de corridas ────────────────────────────────────────────────── */

/**
 * Una fila del historial. Doc RF-RES-01 y entidad `runs` (§9.1).
 *
 * Es un subconjunto de `runSchema` y no el mismo schema a proposito: la lista
 * trae menos campos que el detalle, y fingir que trae todos obligaria a
 * inventar `credits_reserved`, `progress.requests` y `error_code` para cada
 * fila. Lo que la API de lista no dice, no esta en el tipo.
 */
export const runListItemSchema = z.object({
  id: z.string(),
  scraper_name: z.string(),
  /**
   * `null` cuando la API de lista no devuelve el slug. Es el caso de la v1:
   * `ShowUserCrawlerExecution` trae `crawler_id` y `crawler_name`, no el slug,
   * asi que no se puede linkear la fila al scraper del catalogo. -> T-1.6
   */
  scraper_slug: z.string().nullable(),
  status: runStatusSchema,
  started_at: z.string().datetime().nullable(),
  ended_at: z.string().datetime().nullable(),
  /** Registros obtenidos. `null` mientras la corrida no reporto ninguno. */
  records: z.number().int().nonnegative().nullable(),
  inputs_count: z.number().int().nonnegative().nullable(),
  /** El limite con el que se lanzo. El cobro real nunca lo supera (RF-CRE-02). */
  max_records: z.number().int().nonnegative().nullable(),
  /** La ejecuta un proveedor externo (Bright Data), no un scraper propio. */
  external: z.boolean(),
});
export type RunListItem = z.infer<typeof runListItemSchema>;

/**
 * Doc §10.1 pide paginacion por cursor, y esto pagina por numero de pagina.
 *
 * No es un descuido: es lo que la API conectada hace hoy
 * (`get_user_crawler_executions` recibe `page`/`per_page` y devuelve
 * `total_pages`). Traducirlo a un cursor falso seria inventar un contrato que
 * el backend no cumple, y la UI tendria que des-inventarlo para pintar los
 * numeros de pagina que la v1 ya le da. Queda anotado para T-1.6.
 */
export const runListSchema = z.object({
  items: z.array(runListItemSchema),
  page: z.number().int().positive(),
  per_page: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  total_pages: z.number().int().nonnegative(),
});
export type RunList = z.infer<typeof runListSchema>;

/**
 * Como se agrupan los estados para mostrarlos. El COLOR sale de aca, pero
 * nunca va solo: cada grupo tiene su icono (RNF-USA-02, regla 7 de CLAUDE.md).
 *
 * Existe para que ni el badge ni la tabla comparen estados a mano. Es la misma
 * razon por la que `isRunnable()` es la unica autoridad sobre ejecutar: un
 * segundo criterio escrito en un componente es un criterio que se desincroniza.
 */
export type RunTone = 'pending' | 'running' | 'ok' | 'partial' | 'failed' | 'stopped';

export function runTone(status: RunStatus): RunTone {
  switch (status) {
    case 'QUEUED':
    case 'STARTING':
      return 'pending';
    case 'RUNNING':
      return 'running';
    case 'SUCCEEDED':
      return 'ok';
    case 'PARTIAL':
      return 'partial';
    case 'FAILED':
    case 'LAUNCH_FAILED':
    case 'TIMED_OUT':
      return 'failed';
    case 'CANCELLED':
      return 'stopped';
  }
}
