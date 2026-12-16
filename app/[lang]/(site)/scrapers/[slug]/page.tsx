import { redirect } from 'next/navigation';
import { isLocale, defaultLocale } from '@/lib/i18n/config';
import { getScraper } from '@/lib/api/server';

/* ============================================================================
   DETALLE PUBLICO — REDIRIGIDO A LA ZONA APP
   ----------------------------------------------------------------------------
   Antes: /[lang]/scrapers/[slug], una ficha plana.
   Ahora: /[lang]/app/scrapers/[company]/[slug], la ficha de la app.

   La URL vieja no trae la empresa, asi que hay que resolverla. El slug de
   empresa ES el dominio normalizado: `groupByCompany` arma la clave con
   `domain.replace(/^www\./, '').toLowerCase()`, y `getCompany` normaliza
   igual. Se repite esa normalizacion aca y nada mas; si cambia alla, cambia
   aca, por eso queda dicho de donde sale.

   Si el scraper no existe o la API no responde, se cae a la grilla de sitios
   en vez de a un 404: la URL vieja era valida y quien la tenia guardada
   merece llegar al catalogo, no a una pared.
   ========================================================================= */

export default async function ScraperDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  const safeLang = isLocale(lang) ? lang : defaultLocale;

  // Destino por defecto: la grilla. Solo mejora si se puede resolver la empresa.
  let target = `/${safeLang}/app/scrapers`;

  try {
    const scraper = await getScraper(slug);
    if (scraper) {
      const companySlug = scraper.domain.replace(/^www\./, '').toLowerCase();
      target =
        `/${safeLang}/app/scrapers/${encodeURIComponent(companySlug)}` +
        `/${encodeURIComponent(scraper.slug)}`;
    }
  } catch {
    // El catalogo caido no justifica un 404 en una URL que era valida.
  }

  // FUERA del try: `redirect` tira una excepcion de control de Next y el catch
  // de arriba la tomaria como un fallo de la API.
  redirect(target);
}
