import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Formatea USD para la tarjeta y el detalle. Doc 12.3: precio por 1.000 registros. */
export function formatUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/** "hace 14 dias" / "14 days ago". Para la ultima verificacion de salud. */
export function formatRelative(iso: string | null, lang: 'es' | 'en'): string {
  if (!iso) return lang === 'es' ? 'sin verificar' : 'never checked';
  const diffMs = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diffMs / 86_400_000);
  if (days < 1) return lang === 'es' ? 'hoy' : 'today';
  if (days === 1) return lang === 'es' ? 'ayer' : 'yesterday';
  if (days < 30) return lang === 'es' ? `hace ${days} dias` : `${days} days ago`;
  const months = Math.floor(days / 30);
  return lang === 'es' ? `hace ${months} meses` : `${months} months ago`;
}

/**
 * Pluraliza con las plantillas del diccionario. Reemplaza a lo que antes era
 * una funcion dentro del diccionario, que React rechaza al pasar el objeto a
 * un componente cliente.
 */
export function formatCount(tpl: { one: string; many: string }, n: number): string {
  return n === 1 ? tpl.one : tpl.many.replace('{n}', String(n));
}

/**
 * Precio en la unidad que dijo la API. No convierte entre unidades.
 *
 * as-lab-backend cobra en creditos (`crawler_price_per_record`), y la tasa
 * credito -> dolar depende del pack que se compre (2.5M por USD 29, 10M por
 * USD 109, 25M por USD 259: tres tasas distintas). Elegir una seria contestar
 * la Q2, que es del Product Owner. Asi que se muestra la unidad real.
 */
export function formatPrice(
  value: number,
  unit: 'usd' | 'credits',
  /** Texto de la unidad, desde el diccionario (`t.units.credits`). */
  creditsLabel: string,
): string {
  if (unit === 'usd') return formatUsd(value);
  return `${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(value)} ${creditsLabel}`;
}

/**
 * Fecha y hora en UTC, para el historial de corridas.
 *
 * UTC explicito y no la zona del navegador, por dos razones: el backend guarda
 * `datetime.utcnow()` y el soporte compara estas fechas con los logs del
 * servidor, que tambien estan en UTC. Una tabla que muestra la hora local de
 * quien mira obliga a convertir de cabeza cada vez que alguien reporta un
 * problema. El rotulo de la columna lo dice, asi que el dato no es ambiguo.
 */
export function formatUtc(iso: string | null, lang: 'es' | 'en'): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(lang === 'es' ? 'es-AR' : 'en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    // Reloj de 24 h explicito. Sin esto, es-AR rinde las 14:02 como
    // "02:02 p. m.": correcto pero mas largo que la celda y, sobre todo, mas
    // lento de comparar contra un log del servidor, que es para lo que alguien
    // mira esta columna. en-GB ya usa 24 h; asi los dos idiomas coinciden.
    hour12: false,
  }).format(d);
}

/** Entero con separador de miles. Para registros, inputs y limites. */
export function formatInt(value: number, lang: 'es' | 'en'): string {
  return new Intl.NumberFormat(lang === 'es' ? 'es-AR' : 'en-US', { maximumFractionDigits: 0 }).format(value);
}
