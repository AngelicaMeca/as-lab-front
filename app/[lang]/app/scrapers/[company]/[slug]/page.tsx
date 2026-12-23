import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft } from 'lucide-react';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { getCompany, getScraper } from '@/lib/api/server';
import { monogramStyle } from '@/lib/contract/companies';
import { HealthBadge } from '@/components/catalog/health-badge';
import { ScraperTabs } from '@/components/app/scraper-tabs';
import { formatPrice } from '@/lib/utils';

/* ============================================================================
   DETALLE DEL SCRAPER — TERCER NIVEL DE LA ZONA APP
   ----------------------------------------------------------------------------
   Sitios -> scrapers del sitio -> ESTE. Es el tercer nivel de la jerarquia de
   Crawlos (seccion 7 del brief).

   POR QUE EXISTE, teniendo el detalle publico en /[lang]/scrapers/[slug]:
   porque sin el, hacer click en un scraper desde la app te EXPULSA de la app.
   Cambiaba la paleta, aparecia la barra publica, desaparecia el riel, y el
   camino de vuelta era el boton atras del navegador. Eso no es un detalle de
   estilo: rompe la estructura de tres niveles que es justamente lo que se
   estaba portando.

   El detalle publico se queda donde esta y como esta: es la pagina que ve
   quien todavia no entro, y tiene que verse como autoscraping.com.
   ========================================================================= */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};

  const scraper = await getScraper(slug);
  if (!scraper) return {};

  return { title: scraper.name, description: scraper.summary };
}

export default async function AppScraperDetailPage({
  params,
}: {
  params: Promise<{ lang: string; company: string; slug: string }>;
}) {
  const { lang, company: companySlug, slug } = await params;
  if (!isLocale(lang)) notFound();

  const t = await getDictionary(lang as Locale);

  // Las dos en paralelo: el scraper trae el detalle, la empresa trae el
  // monograma y el nombre para el breadcrumb.
  const [scraper, found] = await Promise.all([
    getScraper(slug),
    getCompany(decodeURIComponent(companySlug)),
  ]);

  if (!scraper || !found) notFound();

  const { company } = found;
  const mono = monogramStyle(company);

  return (
    <div className="mx-auto w-full max-w-(--app-content) space-y-6 px-6 py-8">
      {/* Breadcrumb de tres tramos: el nivel que falta en Crawlos, donde el
          detalle solo tiene un "volver". */}
      <nav aria-label={t.companies.backToSites}>
        <ol className="flex flex-wrap items-center gap-1.5 text-sm">
          <li>
            <Link
              href={`/${lang}/app/scrapers`}
              className="inline-flex items-center gap-1.5 font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--app-violet-ink)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              {t.companies.backToSites}
            </Link>
          </li>
          <li aria-hidden className="text-[var(--text-muted)]">
            &gt;
          </li>
          <li>
            <Link
              href={`/${lang}/app/scrapers/${encodeURIComponent(company.slug)}`}
              className="font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--app-violet-ink)]"
            >
              {company.name}
            </Link>
          </li>
          <li aria-hidden className="text-[var(--text-muted)]">
            &gt;
          </li>
          <li aria-current="page" className="font-medium text-[var(--text-strong)]">
            {scraper.name}
          </li>
        </ol>
      </nav>

      <header className="flex flex-wrap items-start gap-4">
        <span
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-lg text-xl font-bold ring-1 ring-white/40${
            mono ? '' : ' bg-[var(--app-violet)] text-white'
          }`}
          style={mono ?? undefined}
          aria-hidden
        >
          {company.monogram}
        </span>

        <div className="min-w-0 flex-1">
          <h1 className="text-4xl font-bold text-[var(--app-violet-ink)]">{scraper.name}</h1>
          <p className="mt-2 text-lg text-[var(--text-muted)]">{scraper.summary}</p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <HealthBadge health={scraper.health} t={t} />

            {/* Precio por 1.000 registros en la unidad de la API, no por
                registro como Crawlos. Regla 3 / doc §12.3. */}
            <span className="inline-flex items-baseline gap-1.5 rounded-full bg-[var(--app-amber)] px-3 py-1.5 text-sm font-medium text-[var(--app-ink-on-amber)]">
              <span className="font-numeric tabular-nums">
                {formatPrice(scraper.price_per_1k_records, scraper.price_unit, t.units.credits)}
              </span>
              <span className="text-xs">{t.catalog.card.per1k}</span>
            </span>
          </div>
        </div>
      </header>

      <ScraperTabs scraper={scraper} t={t} />
    </div>
  );
}
