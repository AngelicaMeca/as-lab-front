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
 * De donde sale el dato de salud.
 *
 *   verified   - alguien o algo verifico este scraper y el dato es real.
 *   unreported - la API NO reporta salud. Hoy es el caso de la API v1 de
 *                as-lab-backend: la tabla `crawlers` no tiene ninguna columna
 *                de salud, solo `active`. Ver §11.6 y EP-2.
 *
 * Existe para no tener que elegir entre dos mentiras: pintar todo de verde
 * (catalogo deshonesto) o pintar todo de gris y dejarlo inejecutable (cuando
 * el backend si los ejecuta). Con esto el front dice lo que sabe: "activo,
 * salud sin verificar". Cuando la API empiece a reportar salud, este campo
 * pasa a 'verified' y nada mas cambia.
 */
export const healthSourceSchema = z.enum(['verified', 'unreported']);
export type HealthSource = z.infer<typeof healthSourceSchema>;

/**
 * En que unidad esta el precio.
 *
 * El doc §12.3 habla de precio y la Q2 (modelo de negocio) no esta cerrada.
 * as-lab-backend cobra en CREDITOS (`crawler_price_per_record`, CREDITS_NAME),
 * no en dolares, y la conversion credito->USD es justamente parte de la Q2.
 * Mostrar "USD 1,80" cuando el backend dijo "1,8 creditos" seria inventar la
 * respuesta a la Q2 en la tarjeta de un scraper.
 */
export const priceUnitSchema = z.enum(['usd', 'credits']);
export type PriceUnit = z.infer<typeof priceUnitSchema>;

/**
 * Campo de input. Es un subconjunto deliberado de JSON Schema (ADR-08): solo
 * lo que el generador de formularios sabe renderizar hoy. Si la API manda un
 * tipo que no esta aca, el formulario lo muestra deshabilitado con un aviso en
 * vez de fallar o, peor, enviar algo que el scraper no espera.
 */
export const inputFieldSchema = z.object({
  name: z.string(),
  label: z.string(),
  type: z.enum([
    'string',
    'url',
    'number',
    'enum',
    'boolean',
    'date',
    'string_list',
    'url_list',
    /** El schema pide un tipo que el generador no sabe renderizar (p. ej. `object`
     *  en el input_schema de Bright Data). Se muestra deshabilitado y avisando,
     *  en vez de mandar algo que el scraper no espera. */
    'unsupported',
  ]),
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
  /** `null` cuando la API no lo expone: la v1 no devuelve `external_provider`. */
  provider: providerSchema.nullable(),
  status: scraperStatusSchema,
  health: healthSchema,
  health_source: healthSourceSchema,
  health_checked_at: z.string().datetime().nullable(),
  /** Doc §12.3: la tarjeta muestra precio por 1.000 registros, no por registro. */
  price_per_1k_records: z.number().nonnegative(),
  price_unit: priceUnitSchema,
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
  /**
   * Comando curl de ejemplo, tal como lo arma la API.
   *
   * Lo trae la v1 (`curl`) con el token como MARCADOR: la cadena dice
   * `Bearer YOUR_TOKEN`, no una credencial. Eso es lo que lo hace mostrable
   * en el navegador sin romper la regla de que el token no sale del servidor.
   * Si algun dia la API empieza a interpolar el token real, este campo deja
   * de poder renderizarse y hay que cortarlo en `lib/api/backend.ts`.
   *
   * `null` en fixtures: no hay una URL de API que prometer.
   */
  curl_example: z.string().nullable(),
  source_repo: z.string().nullable(),
  external_url: z.string().nullable(),
  /** `null` cuando la API no define un limite por scraper (la v1 no tiene columna). */
  default_max_records: z.number().int().positive().nullable(),
  timeout_s: z.number().int().positive().nullable(),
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
export function isRunnable(s: Pick<ScraperSummary, 'health' | 'status' | 'health_source'>): boolean {
  if (s.status !== 'active') return false;

  // Cuando la API no reporta salud, la unica autoridad que existe es la suya:
  // `get_runnable_crawler` de as-lab-backend ejecuta cualquier scraper con
  // `active = true`. Bloquearlos aca seria inventar un veredicto de salud que
  // nadie emitio. Se ejecutan, pero con el aviso de salud sin verificar
  // (HealthWarning), que es lo que RF-CAT-02 pide para lo no verde.
  if (s.health_source === 'unreported') return true;

  return s.health === 'healthy' || s.health === 'degraded';
}

/** Doc RF-CAT-02: el 🟡 se publica pero con aviso. */
export function needsHealthWarning(s: Pick<ScraperSummary, 'health'>): boolean {
  return s.health === 'degraded';
}
