import type { Metadata } from 'next';
import { AlertTriangle } from 'lucide-react';
import { getScrapers } from '@/lib/api/server';
import { AsLabApiError } from '@/lib/contract/errors';
import { isRunnable, type ScraperSummary } from '@/lib/contract/scrapers';
import { defaultLocale, isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { Callout, CalloutIcon } from '@/components/ui/primitives';
import { LandingFibers } from '@/components/site/landing-fibers';
import { PublicCatalog } from '@/components/site/public-catalog';

/* ============================================================================
   CATALOGO PUBLICO
   ----------------------------------------------------------------------------
   REINSTALADO el 29/12/2026, a pedido: la biblioteca completa tiene que poder
   mirarse sin iniciar sesion, y "Ver el catalogo" no puede meter a nadie en la
   zona app.

   Esto REVIERTE la decision del Product Owner del 16/12/2026 ("un solo
   catalogo, el de la app"). Queda anotado porque la reversion no la decide
   quien programa: vino del jefe via Angelica. El archivo que estaba aca
   enumeraba lo que esa decision costaba —la indexacion en Google (RF-WEB-02)
   y que alguien sin cuenta mire precios— y es exactamente lo que se recupera.

   DIFERENCIA CON `/app/scrapers`, para que no vuelvan a ser lo mismo:

     · Aca la lista es PLANA, un scraper por tarjeta, y se indexa.
     · En la app se entra por SITIO (empresa), que es la vista de trabajo.

   No hay panel de ejecucion. Correr algo pide sesion (`createRun` devuelve 401
   AUTH_REQUIRED, y el login es EP-6), asi que ofrecerlo aca seria un boton que
   echa a quien lo toca. Las tarjetas llevan a la ficha publica.
   ========================================================================= */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const safeLang: Locale = isLocale(lang) ? lang : defaultLocale;
  const t = getDictionary(safeLang);
  return {
    title: t.catalog.title,
    description: t.catalog.subtitle,
    alternates: {
      canonical: `/${safeLang}/scrapers`,
      languages: { es: '/es/scrapers', en: '/en/scrapers' },
    },
  };
}

export default async function CatalogPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const safeLang: Locale = isLocale(lang) ? lang : defaultLocale;
  const t = getDictionary(safeLang);

  /* Mismo patron que la landing: el catalogo caido degrada, no tira 500. Esta
     pagina ES el catalogo, asi que sin datos no queda nada que mostrar salvo
     el aviso. */
  let scrapers: ScraperSummary[] = [];
  let catalogDown = false;

  try {
    ({ data: scrapers } = await getScrapers());
  } catch (err) {
    const code = err instanceof AsLabApiError ? err.code : 'UNKNOWN';
    console.error(`[catalogo publico] no se pudo leer el catalogo (${code})`);
    catalogDown = true;
  }

  const ejecutables = scrapers.filter(isRunnable).length;

  return (
    /* MISMO fondo que la landing, a pedido (29/12/2026): las tres capas en el
       mismo orden, porque las tres trabajan juntas.

         · `.public-field`  — el degradado y el grano. `absolute`, no `fixed`:
            asi el campo mide todo el documento y scrollea con las tarjetas.
            Con `fixed`, el vidrio desenfoca un fondo que no se mueve y el
            material se lee como calcomania. Se estira hacia arriba por detras
            del navbar con el `top` negativo que trae la clase.
         · `LandingFibers` — las fibras animadas. Es cliente y se apaga sola
            con `prefers-reduced-motion`.
         · `.public-glass`  — el velo que hace que las `surface-card` de
            adentro se lean como vidrio sobre el campo.

       Va ACA y no en el layout por el mismo motivo que en la landing: es
       historia, no diseno. Las tres paginas publicas repiten estas capas y lo
       correcto seria subirlas al layout; ver la nota de la landing. */
    <div className="public-glass relative">
      <div className="public-field" aria-hidden />
      <LandingFibers />

      <div className="relative z-10 mx-auto max-w-7xl px-6 py-12">
      <header>
        <h1 className="text-3xl font-bold text-[var(--text-strong)] sm:text-4xl">
          {t.catalog.title}
        </h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-[var(--text-muted)]">
          {t.catalog.subtitle}
        </p>
        {/* El conteo no se muestra con el catalogo caido: "0 scrapers" seria
            mentira, y es la misma regla que ya aplica la landing. */}
        {!catalogDown && (
          <p className="mt-3 text-sm text-[var(--text-muted)]">
            {scrapers.length} · {ejecutables}{' '}
            {safeLang === 'es' ? 'se pueden ejecutar' : 'can run'}
          </p>
        )}
      </header>

      {catalogDown ? (
        /* `warning`, no `danger`: `--callout-danger-*` deriva de
           `--color-health-broken`, asi que en este codigo el rojo significa
           "scraper roto", no "error". Un corte de nuestra propia API no es
           eso. Misma eleccion y mismo pendiente que en la landing. */
        <Callout tone="warning" className="mt-8 max-w-2xl">
          <CalloutIcon tone="warning" icon={AlertTriangle} />
          <div>
            <p className="font-semibold">{t.landing.catalogDown}</p>
            <p className="mt-1 text-sm">{t.landing.catalogDownHint}</p>
          </div>
        </Callout>
      ) : (
        <div className="mt-8">
          <PublicCatalog scrapers={scrapers} t={t} lang={safeLang} />
        </div>
      )}
      </div>
    </div>
  );
}
