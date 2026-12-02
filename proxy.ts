import { NextResponse, type NextRequest } from 'next/server';
import { defaultLocale, locales, type Locale } from '@/lib/i18n/config';

/**
 * Misma estrategia que autoscraping.com: el idioma vive en el path y el
 * middleware etiqueta la respuesta con x-lang para que el layout raiz pueda
 * poner el atributo lang en <html> del lado del servidor.
 *
 * Diferencia a proposito: el sitio redirige con 301. Aca va 307, porque el
 * 301 queda cacheado en el navegador y en Cloudflare, y mientras la Q16 del
 * doc (idiomas) no este cerrada no conviene grabar en piedra que / va a /es.
 */
function detectLocale(request: NextRequest): Locale {
  const header = request.headers.get('accept-language') ?? '';
  const preferred = header.split(',')[0]?.split('-')[0]?.toLowerCase();
  return preferred === 'en' ? 'en' : defaultLocale;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const hasLocale = locales.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));

  if (hasLocale) {
    const lang: Locale = pathname.startsWith('/en') ? 'en' : 'es';
    const response = NextResponse.next();
    response.headers.set('x-lang', lang);
    return response;
  }

  const lang = detectLocale(request);
  const url = request.nextUrl.clone();
  url.pathname = `/${lang}${pathname}`;
  const response = NextResponse.redirect(url, { status: 307 });
  response.headers.set('x-lang', lang);
  return response;
}

export const config = {
  matcher: [
    // El BFF (/api) queda afuera: es una API, no tiene version por idioma.
    '/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\.png|.*\.svg|.*\.ico|.*\.webp).*)',
  ],
};
