/**
 * Punto de entrada de textos. Hoy solo español; para sumar inglés o
 * portugués se agrega un archivo con la misma forma (ver es.ts) y se
 * registra en LOCALES.
 */
import { es, type Locale } from './es';
export type { Locale };
export const LOCALES: Record<string, Locale> = { es };
export const DEFAULT_LOCALE = 'es';
export function t(locale = DEFAULT_LOCALE): Locale {
  return LOCALES[locale] ?? es;
}
