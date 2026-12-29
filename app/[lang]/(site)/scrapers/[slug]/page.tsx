import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { getScraper } from '@/lib/api/server';
import { isRunnable } from '@/lib/contract/scrapers';
import { defaultLocale, isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { Badge, ButtonLink } from '@/components/ui/primitives';
import { HealthBadge } from '@/components/catalog/health-badge';
import { OutputTable } from '@/components/catalog/output-table';
import { formatPrice } from '@/lib/utils';

/* ============================================================================
   FICHA PUBLICA DE UN SCRAPER
   ----------------------------------------------------------------------------
   REINSTALADA el 29/12/2026, junto con el catalogo publico. Antes de hoy esta
   URL era un redirect a `/app/scrapers/[company]/[slug]`, y con el catalogo de
   vuelta en la zona publica ese redirect volvia a meter en la zona app a quien
   acababa de entrar sin sesion: el catalogo publico quedaba a un clic de no
   serlo.

   ES UNA FICHA, NO UN FORMULARIO. No lleva panel de ejecucion a proposito:
   correr algo pide sesion (`createRun` → 401 AUTH_REQUIRED, login en EP-6), y
   un formulario que al enviarse echa al visitante es peor que no tenerlo. El
   CTA es entrar; la corrida se arma del otro lado, donde el formulario se
   genera del schema (ADR-08).

   `isRunnable()` decide si se ofrece entrar a correrlo (regla dura 2,
   RF-CAT-02). No se compara `health` a mano en ningun lado de este archivo.
   ========================================================================= */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  const safeLang: Locale = isLocale(lang) ? lang : defaultLocale;

  try {
    const scraper = await getScraper(slug);
    if (!scraper) return { title: getDictionary(safeLang).catalog.title };
    return {
      title: `${scraper.name} · ${scraper.company}`,
      description: scraper.summary,
      alternates: {
        canonical: `/${safeLang}/scrapers/${slug}`,
        languages: { es: `/es/scrapers/${slug}`, en: `/en/scrapers/${slug}` },
      },
    };
  } catch {
    /* El catalogo caido no justifica romper el <head>. Sin metadata propia la
       pagina hereda la del layout, que es correcta aunque generica. */
    return { title: getDictionary(safeLang).catalog.title };
  }
}

export default async function ScraperDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  const safeLang: Locale = isLocale(lang) ? lang : defaultLocale;
  const t = getDictionary(safeLang);

  /* A diferencia del catalogo, aca el catalogo caido NO degrada a un aviso:
     sin datos no hay ficha que mostrar. Se cae al 404 de Next, que al menos
     no afirma nada falso sobre el scraper. */
  const scraper = await getScraper(slug).catch(() => null);
  if (!scraper) notFound();

  const ejecutable = isRunnable(scraper);

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <Link
        href={`/${safeLang}/scrapers`}
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] transition-colors hover:text-[var(--text-strong)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        {t.detail.backToCatalog}
      </Link>

      <header className="mt-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{scraper.category}</Badge>
          {/* La salud lleva icono y texto, nunca solo color (RNF-USA-02). */}
          <HealthBadge health={scraper.health} t={t} />
        </div>
        <h1 className="mt-3 text-3xl font-bold text-[var(--text-strong)] sm:text-4xl">
          {scraper.name}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{scraper.domain}</p>
      </header>

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {t.detail.whatItExtracts}
        </h2>
        <p className="mt-2 text-base leading-relaxed text-[var(--text)]">{scraper.description}</p>
      </section>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {t.detail.inputs}
          </h2>
          <ul className="mt-2 space-y-1.5">
            {scraper.input_fields.map((f) => (
              <li key={f.name} className="text-sm text-[var(--text)]">
                <span className="font-medium text-[var(--text-strong)]">{f.label}</span>{' '}
                <span className="text-[var(--text-muted)]">
                  · {f.required ? t.detail.required : t.detail.optional}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {t.detail.pricing}
          </h2>
          {/* Por 1.000 registros y en la unidad que dijo la API, no en USD a
              secas: la v1 cobra en creditos y cuanto vale un credito es la Q2
              (duena: Francisco). Por eso `formatPrice` y no `formatUsd`
              (regla dura 3). Todo precio del codigo es PROVISORIO hasta Q2. */}
          <p className="mt-2 text-2xl font-bold text-[var(--text-strong)]">
            {formatPrice(scraper.price_per_1k_records, scraper.price_unit, t.units.credits)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{t.catalog.card.per1k}</p>
        </section>
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {t.detail.outputExample}
        </h2>
        {/* En tabla, nunca JSON crudo (§12.3). */}
        <div className="mt-2">
          <OutputTable columns={scraper.output_columns} rows={scraper.output_example} t={t} />
        </div>
      </section>

      {/* El CTA solo si se puede correr. Ofrecer "entrar para ejecutarlo" sobre
          un scraper fuera de servicio seria mandar a alguien a crear una cuenta
          para encontrarse con un boton bloqueado. */}
      {ejecutable && (
        <div className="mt-10 border-t border-[var(--surface-border)] pt-8">
          <ButtonLink href={`/${safeLang}/login`} variant="brand" size="lg">
            {t.nav.login}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
