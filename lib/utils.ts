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
