import { z } from 'zod';

/* ============================================================================
   CONTRATO — CATALOGO
   Derivado del doc de requisitos v3: entidad `scrapers` (§9.1), RF-CAT-01..06
   y los endpoints GET /scrapers y GET /scrapers/{slug} (§10.2).

   Este archivo es intencionalmente la fuente de verdad del front MIENTRAS
   T-1.6 (contrato OpenAPI v2) no este cerrado. Cuando exista el OpenAPI, estos
   schemas se generan de ahi y este archivo se borra. Hasta entonces, cualquier
   diferencia que aparezca al integrar es feedback para T-1.6, no un parche
   silencioso del front.
   ========================================================================= */

/** Doc §11.6. El orden importa: define la severidad para ordenar y filtrar. */
export const healthSchema = z.enum(['healthy', 'degraded', 'broken', 'unknown']);
export type Health = z.infer<typeof healthSchema>;

/** Doc §9.1 `scrapers.status`. */
export const scraperStatusSchema = z.enum(['draft', 'active', 'paused', 'retired']);
export type ScraperStatus = z.infer<typeof scraperStatusSchema>;

/** Doc §4 glosario: Discovery descubre listados, PDP es detalle de un item. */
export const scraperTypeSchema = z.enum(['discovery', 'pdp']);
export type ScraperType = z.infer<typeof scraperTypeSchema>;

/** Doc RF-CAT-06: el origen tiene que ser trazable. */
export const providerSchema = z.enum(['own', 'brightdata']);
export type Provider = z.infer<typeof providerSchema>;

/**
 * Campo de input. Es un subconjunto deliberado de JSON Schema (ADR-08): solo
 * lo que el generador de formularios sabe renderizar hoy. Si la API manda un
 * tipo que no esta aca, el formulario lo muestra deshabilitado con un aviso en
 * vez de fallar o, peor, enviar algo que el scraper no espera.
 */
export const inputFieldSchema = z.object({
  name: z.string(),
  label: z.string(),
  type: z.enum(['string', 'url', 'number', 'enum', 'string_list', 'url_list']),
  required: z.boolean().default(false),
  description: z.string().optional(),
  placeholder: z.string().optional(),
  options: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
});
export type InputField = z.infer<typeof inputFieldSchema>;

export const scraperSummarySchema = z.object({
  slug: z.string(),
  name: z.string(),
  /** Empresa o dominio que se scrapea. Doc §9.1 `company_id`. */
  company: z.string(),
  domain: z.string(),
  category: z.string(),
  type: scraperTypeSchema,
  /** Una linea de que extrae. Doc §12.3: va en la tarjeta misma. */
  summary: z.string(),
  provider: providerSchema,
  status: scraperStatusSchema,
  health: healthSchema,
  health_checked_at: z.string().datetime().nullable(),
  /** Doc §12.3: la tarjeta muestra precio por 1.000 registros, no por registro. */
  price_per_1k_records_usd: z.number().nonnegative(),
  /** Doc §12.3: los inputs requeridos se ven en la tarjeta, sin abrir nada. */
  required_inputs: z.array(z.string()),
  logo_url: z.string().nullable().optional(),
  views: z.number().int().nonnegative().default(0),
});
export type ScraperSummary = z.infer<typeof scraperSummarySchema>;

export const scraperDetailSchema = scraperSummarySchema.extend({
  description: z.string(),
  input_fields: z.array(inputFieldSchema),
  /**
   * Doc RF-CAT-04: el ejemplo de output tiene que ser real y no vacio, y
   * mostrarse en tabla (§12.3), no como JSON crudo. Por eso viaja como filas,
   * con el orden de columnas decidido por la API y no por el front.
   */
  output_columns: z.array(z.object({ key: z.string(), label: z.string() })),
  output_example: z.array(z.record(z.string(), z.unknown())),
  source_repo: z.string().nullable(),
  external_url: z.string().nullable(),
  default_max_records: z.number().int().positive(),
  timeout_s: z.number().int().positive(),
});
export type ScraperDetail = z.infer<typeof scraperDetailSchema>;

/** Doc §10.1: paginacion por cursor. */
export const scraperListSchema = z.object({
  data: z.array(scraperSummarySchema),
  next_cursor: z.string().nullable(),
});
export type ScraperList = z.infer<typeof scraperListSchema>;

/* ── Reglas de negocio que el front tiene que respetar ────────────────────── */

/**
 * Doc RF-CAT-02: solo se publican 🟢 y 🟡 (el 🟡 con aviso visible). Los 🔴 y
 * ⚪ no se pueden ejecutar.
 *
 * Esta funcion es la unica autoridad sobre "se puede correr". Los componentes
 * la llaman en vez de comparar health a mano, para que no haya dos criterios.
 */
export function isRunnable(s: Pick<ScraperSummary, 'health' | 'status'>): boolean {
  if (s.status !== 'active') return false;
  return s.health === 'healthy' || s.health === 'degraded';
}

/** Doc RF-CAT-02: el 🟡 se publica pero con aviso. */
export function needsHealthWarning(s: Pick<ScraperSummary, 'health'>): boolean {
  return s.health === 'degraded';
}
