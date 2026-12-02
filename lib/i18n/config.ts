/**
 * Mismos locales y mismo default que autoscraping.com, para que una URL de
 * AS Lab y una del sitio se comporten igual. El doc lo deja abierto en la Q16
 * (dueno: Angelica); mientras no se cierre, se asume es/en.
 */
export const locales = ['es', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'es';

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}
