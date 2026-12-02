import { es } from './dictionaries/es';
import { en } from './dictionaries/en';
import type { Locale } from './config';

const dictionaries = { es, en } as const;

export function getDictionary(lang: Locale) {
  return dictionaries[lang] ?? dictionaries.es;
}
