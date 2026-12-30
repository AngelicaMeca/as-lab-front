import { z } from 'zod';
import { isRunnable, type ScraperSummary } from '@/lib/contract/scrapers';

/* ============================================================================
   EMPRESAS (DOMINIOS) DEL CATALOGO
   ----------------------------------------------------------------------------
   Crawlos entra al catalogo por DOMINIO y no por scraper: una grilla de
   empresas, y recien adentro los scrapers de esa empresa. Este archivo es esa
   agrupacion.

   SE DERIVA, NO SE PIDE. Cada `ScraperSummary` ya trae `company` y `domain`,
   asi que agrupar no necesita endpoint nuevo y funciona IGUAL en los tres
   modos (fixtures, v1, v2). La alternativa era mapear
   `/company/list-with-crawlers` a una entidad propia, pero eso ataba la
   pantalla a la v1: en fixtures y en la v2 del §10.2 no habria empresas.

   Lo que la v1 tiene y esta derivacion no: `company_description`. Por eso
   `description` es opcional y lo rellena quien pueda (ver getCompanies en
   lib/api/server.ts). La pantalla no lo necesita para funcionar.
   ========================================================================= */

export const companySummarySchema = z.object({
  /** Segmento de URL. Es el dominio: unico, estable y ya seguro para URL. */
  slug: z.string(),
  name: z.string(),
  domain: z.string(),
  /** Categorias de sus scrapers, ordenadas por frecuencia. */
  categories: z.array(z.string()),
  /**
   * Terminos buscables que NO estan en los otros campos: el nombre y el
   * resumen de cada scraper de la empresa.
   *
   * Existe porque la grilla de sitios muestra empresas pero la gente busca
   * por el scraper que necesita ("detalle de publicacion"), y una empresa no
   * lleva sus scrapers encima. Se deriva en `groupByCompany`, donde los
   * scrapers estan a mano, en vez de pedirlos una segunda vez.
   *
   * Opcional con default: la v2 del doc §10.2 devuelve empresas directo y no
   * trae esto. Sin el default, estrenar la v2 romperia el parseo.
   */
  keywords: z.array(z.string()).default([]),
  /** La v1 la tiene; la derivacion no. Ver cabecera. */
  description: z.string().nullable(),
  /** Acronimo del monograma. Ver monogram(). */
  monogram: z.string(),
  /**
   * Colores del monograma, como en Crawlos: la v1 guarda por empresa un
   * `logo` (que NO es una URL: es un color de fondo) y un `acronym_color`.
   *
   * Son datos de la API, no estilo escrito a mano, asi que viajan como hex y
   * se aplican con `style`. La regla 1 de CLAUDE.md prohibe el hex en el
   * CODIGO; esto es contenido.
   *
   * `null` en fixtures y en la v2, que no los tienen: ahi el monograma usa
   * los tokens de la zona. Y cuando SI vienen, el color de la letra se
   * recalcula si el par no llega a 4,5:1 — ver inkFor().
   */
  logo_color: z.string().nullable(),
  monogram_color: z.string().nullable(),
  scraper_count: z.number().int().nonnegative(),
  /** Cuantos de esos se pueden ejecutar hoy (isRunnable, RF-CAT-02). */
  runnable_count: z.number().int().nonnegative(),
  /** Cuantos tienen salud sin verificar. Con la v1 son todos. */
  unverified_count: z.number().int().nonnegative(),
});
export type CompanySummary = z.infer<typeof companySummarySchema>;

export const companyListSchema = z.object({
  data: z.array(companySummarySchema),
});
export type CompanyList = z.infer<typeof companyListSchema>;

/**
 * Acronimo para el monograma de la tarjeta.
 *
 * Crawlos lo trae de la base junto a dos colores por empresa
 * (`logo`, `acronym_color`). Aca se calcula, por dos razones:
 *
 *   1. En fixtures y en la v2 esos campos no existen, y una tarjeta que se ve
 *      distinta segun el modo de la API no sirve para revisar diseno.
 *   2. Los colores de la v1 son hex arbitrarios cargados a mano. Un par
 *      flojo (gris claro sobre blanco) no tiene arreglo desde el front, y el
 *      §14.4 del brief ya lo marca como deuda. El monograma de AS Lab usa un
 *      solo tono de los tokens: la identidad la cargan las LETRAS, no el
 *      color. Con 63 empresas, 63 colores cargados a mano son ruido en una
 *      pantalla que existe para leerse ocho horas seguidas.
 */
export function monogram(name: string, domain: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s.-]/gu, ' ')
    .split(/[\s.-]+/)
    .filter((w) => w.length > 0 && !/^(com|net|org|www|ar|cl|mx|us|co|io|de)$/i.test(w));

  if (words.length >= 2) return (words[0]![0]! + words[1]![0]!).toUpperCase();
  if (words.length === 1 && words[0]!.length >= 2) return words[0]!.slice(0, 2).toUpperCase();

  const fallback = domain.replace(/^www\./, '');
  return (fallback.slice(0, 2) || '??').toUpperCase();
}

/**
 * Agrupa el catalogo por empresa.
 *
 * El orden es alfabetico y no por cantidad: el brief pone un buscador y un
 * indice arriba de la grilla, y para buscar "Amazon" con el ojo hace falta
 * que este donde la A. Ordenar por cantidad de scrapers deja el catalogo
 * distinto cada vez que se publica uno.
 */
export function groupByCompany(scrapers: ScraperSummary[]): CompanySummary[] {
  const byDomain = new Map<string, ScraperSummary[]>();

  for (const s of scrapers) {
    // La clave es el dominio y no el nombre: en la v1 el nombre viaja en la
    // URL y los que tienen espacio llegan como %20 (el §6 del brief lo marca
    // como fragil). El dominio es unico y ya es seguro para URL.
    const key = s.domain.replace(/^www\./, '').toLowerCase();
    const bucket = byDomain.get(key);
    if (bucket) bucket.push(s);
    else byDomain.set(key, [s]);
  }

  const companies: CompanySummary[] = [];

  for (const [slug, items] of byDomain) {
    // El nombre de empresa puede venir distinto entre scrapers del mismo
    // dominio ("Google", "Google Maps"). Gana el mas frecuente, y a empate el
    // mas corto, que es el de la empresa y no el del producto.
    const name = mostFrequent(items.map((s) => s.company)) ?? slug;

    const categories = [...countBy(items.map((s) => s.category)).entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([c]) => c);

    companies.push({
      slug,
      name,
      domain: slug,
      categories,
      // Nombre y resumen de cada scraper. El dominio, el nombre de empresa y
      // las categorias ya son campos propios, asi que no se repiten aca.
      keywords: items.flatMap((s) => [s.name, s.summary]),
      description: null,
      monogram: monogram(name, slug),
      logo_color: null,
      monogram_color: null,
      scraper_count: items.length,
      runnable_count: items.filter((s) => isRunnable(s)).length,
      unverified_count: items.filter((s) => s.health_source === 'unreported').length,
    });
  }

  return companies.sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
}

function countBy(values: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return counts;
}

function mostFrequent(values: string[]): string | null {
  let best: string | null = null;
  let bestCount = 0;
  for (const [value, count] of countBy(values)) {
    if (count > bestCount || (count === bestCount && best !== null && value.length < best.length)) {
      best = value;
      bestCount = count;
    }
  }
  return best;
}

/** Primera letra para el indice alfabetico de la grilla. */
export function initialOf(company: CompanySummary): string {
  const ch = company.name.trim()[0] ?? '#';
  return /\p{L}/u.test(ch) ? ch.toUpperCase() : '#';
}

/* ── Contraste del monograma ──────────────────────────────────────────────── */

/**
 * Luminancia relativa de un color (WCAG 2.x). `null` si no se puede leer.
 *
 * Acepta nombres ademas de hex porque la v1 los usa: `acronym_color` llega
 * como la palabra "white" en varias empresas (linkedin, google, crunchbase),
 * no como #ffffff. Sin esto esas tres caian al calculo por luminancia, que da
 * el mismo resultado de casualidad, pero por el camino equivocado.
 */
const NAMED: Record<string, number> = { white: 1, black: 0 };

function luminance(raw: string): number | null {
  const value = raw.trim().toLowerCase();
  if (value in NAMED) return NAMED[value]!;

  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (!m) return null;

  let h = m[1]!;
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');

  const channel = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };

  const r = channel(parseInt(h.slice(0, 2), 16));
  const g = channel(parseInt(h.slice(2, 4), 16));
  const b = channel(parseInt(h.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: number, b: number): number {
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Color de letra para el monograma.
 *
 * Crawlos usa los dos colores de la base tal cual, y el §14.4 del brief marca
 * la deuda: son hex cargados a mano y nadie garantiza que el par sea legible.
 * Un acronimo gris claro sobre un fondo gris claro no se lee, y el front no
 * puede arreglar el dato.
 *
 * Lo que SI puede: si el par que vino no llega a 4,5:1, se queda con el fondo
 * (que es la identidad de la empresa y lo que se reconoce de lejos) y cambia
 * la LETRA por blanco o negro, el que gane. El color de empresa se respeta;
 * lo que no se respeta es que el acronimo sea ilegible.
 */
export function inkFor(bg: string | null, preferred: string | null): string | null {
  if (!bg) return null;

  const lbg = luminance(bg);
  if (lbg === null) return null;

  if (preferred) {
    const lp = luminance(preferred);
    if (lp !== null && ratio(lbg, lp) >= 4.5) return preferred;
  }

  /*
   * Blanco o la tinta oscura, la que mas contraste de.
   *
   * Antes decidia comparando contra NEGRO PURO y despues devolvia `#111827`,
   * que no es negro. Para fondos de luminancia media eso elegia la oscura
   * cuando el blanco puntuaba mas alto, y entregaba hasta 3,92:1: la rama que
   * existe para garantizar 4,5 era la que lo rompia. Se compara contra el
   * valor que efectivamente se devuelve.
   */
  const dark = '#111827';
  const ldark = luminance(dark)!;
  return ratio(lbg, 1) >= ratio(lbg, ldark) ? '#ffffff' : dark;
}

/**
 * Estilo del monograma, listo para `style`, o `null`.
 *
 * OJO con el borde: estos colores vienen pensados para fondo claro. Sobre la
 * superficie oscura de la zona app, los recuadros oscuros de la v1 se comen
 * con el fondo —#1F3C88 contra la tarjeta da 1,11:1 y #7A1E1E da 1,09:1, o
 * sea que el cuadrado deja de verse—. Por eso el componente le pone un anillo
 * claro: el color de la empresa se respeta igual, lo que se agrega es el
 * limite. El dato no se toca.
 *
 * Existe para que NINGUN componente escriba un color: si la API no mando
 * colores, o mando algo que no se puede leer, devuelve `null` y la tarjeta
 * usa el token de la zona. Asi el hex vive solo en dos lugares: globals.css
 * (el diseno) y la respuesta de la API (el dato).
 */
export function monogramStyle(
  company: Pick<CompanySummary, 'logo_color' | 'monogram_color'>,
): { backgroundColor: string; color: string } | null {
  if (!company.logo_color) return null;

  const ink = inkFor(company.logo_color, company.monogram_color);
  if (!ink) return null;

  return { backgroundColor: company.logo_color, color: ink };
}
