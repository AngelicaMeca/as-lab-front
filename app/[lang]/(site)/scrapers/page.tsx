import { redirect } from 'next/navigation';
import { isLocale, defaultLocale } from '@/lib/i18n/config';

/* ============================================================================
   CATALOGO PUBLICO — REDIRIGIDO A LA ZONA APP
   ----------------------------------------------------------------------------
   Antes aca vivia un catalogo propio: lista PLANA, con su propio buscador
   (`CatalogBrowser`) y su propio panel de ejecucion (`RunPanel`). La zona app
   entra por SITIO y usa otra vista. Eran dos secciones distintas sobre los
   mismos datos, y esa duplicacion es la que se saca.

   Decision del Product Owner (16/12/2026): un solo catalogo, el de la app.

   LO QUE SE PIERDE, y hay que decirlo porque estaba puesto a proposito:
     - La indexacion en Google de esta pagina (RF-WEB-02). El catalogo ahora
       vive detras de /app, que no esta pensado para SEO.
     - Que alguien SIN cuenta mire precios aca. Hoy /app/scrapers igual
       renderiza sin sesion, asi que se puede mirar; si manana se cierra la
       zona app a quien no tiene sesion, esto se convierte en una puerta
       cerrada y hay que revisar esta decision.

   El redirect es TEMPORAL (307), no permanente, a proposito: un 308 queda
   cacheado en el navegador y volver atras se vuelve molesto. Si la decision
   se confirma, pasarlo a `permanentRedirect`.
   ========================================================================= */

export default async function CatalogPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const safeLang = isLocale(lang) ? lang : defaultLocale;

  redirect(`/${safeLang}/app/scrapers`);
}
