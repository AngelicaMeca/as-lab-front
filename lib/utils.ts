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
