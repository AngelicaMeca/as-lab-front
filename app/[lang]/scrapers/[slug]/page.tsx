import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Clock, Database, ExternalLink, Github, Hash } from 'lucide-react';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { getScraper } from '@/lib/api/server';
import { isRunnable } from '@/lib/contract/scrapers';
import { HealthBadge, HealthWarning } from '@/components/catalog/health-badge';
import { OutputTable } from '@/components/catalog/output-table';
import { Badge } from '@/components/ui/primitives';
import { formatPrice, formatRelative } from '@/lib/utils';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  const scraper = await getScraper(slug);
  if (!scraper) return { title: 'No encontrado' };

  return {
    title: `${scraper.name}`,
    description: scraper.summary,
    alternates: { canonical: `/${isLocale(lang) ? lang : 'es'}/scrapers/${slug}` },
  };
}

/* ============================================================================
   DETALLE DE SCRAPER — RF-CAT-04, RF-CAT-06, RF-WEB-03
   ----------------------------------------------------------------------------
   Pagina publica e indexable (cuando EP-12 levante el noindex global). Tiene
   que contestar las tres preguntas de compra sin cuenta:

     que me devuelve  → ejemplo real en tabla, nunca JSON crudo (§12.3)
     que le doy       → los inputs, con cual es obligatorio
     cuanto sale      → precio por 1.000 registros

   Y RF-CAT-06, origen trazable: de donde sale este scraper, repo o ID externo.
   Un cliente que revende datos necesita poder decir de donde vinieron.
   ========================================================================= */

export default async function ScraperDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();

  const scraper = await getScraper(slug);
  if (!scraper) notFound();

  const t = getDictionary(lang as Locale);
  const runnable = isRunnable(scraper);

  return (
    <article className="mx-auto max-w-5xl px-6 pb-24 pt-8">
      <Link
        href={`/${lang}/scrapers`}
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--text-strong)]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        {t.detail.backToCatalog}
      </Link>

      {/* ── Encabezado ───────────────────────────────────────────────────── */}
      <header className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl font-bold tracking-tight text-[var(--text-strong)]">{scraper.name}</h1>
            <HealthBadge health={scraper.health} t={t} />
          </div>

          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--text-muted)]">
            <span className="font-mono">{scraper.domain}</span>
            <span aria-hidden>·</span>
            <span>{scraper.category}</span>
            {/* "Verificado hace X" solo se dice si alguien verifico algo. Con la
                v1 no hay chequeo de salud, asi que esta linea no aparece en vez
                de mostrar "Verificado nunca". */}
            {scraper.health_source === 'verified' && (
              <>
                <span aria-hidden>·</span>
                <span>
                  {t.health.checked} {formatRelative(scraper.health_checked_at, lang as Locale)}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="text-right">
          <p className="text-2xl font-semibold leading-none text-[var(--text-strong)]">
            {formatPrice(scraper.price_per_1k_records, scraper.price_unit, t.units.credits)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{t.catalog.card.per1k}</p>
        </div>
      </header>

      <div className="mt-6">
        <HealthWarning health={scraper.health} healthSource={scraper.health_source} t={t} />
      </div>

      {/* ── Que extrae ───────────────────────────────────────────────────── */}
      <section className="mt-10">
        <h2 className="text-lg font-semibold text-[var(--text-strong)]">{t.detail.whatItExtracts}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--text)]">{scraper.description}</p>
      </section>

      {/* ── Ejemplo de resultado ─────────────────────────────────────────── */}
      <section className="mt-10">
        <h2 className="text-lg font-semibold text-[var(--text-strong)]">{t.detail.outputExample}</h2>
        <div className="mt-3">
          <OutputTable columns={scraper.output_columns} rows={scraper.output_example} t={t} />
        </div>
      </section>

      {/* ── Inputs ───────────────────────────────────────────────────────── */}
      <section className="mt-10">
        <h2 className="text-lg font-semibold text-[var(--text-strong)]">{t.detail.inputs}</h2>
        <dl className="mt-3 divide-y divide-[var(--surface-border)] rounded-[var(--radius-card)] border border-[var(--surface-border)]">
          {scraper.input_fields.map((f) => (
            <div key={f.name} className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-3">
              <dt className="min-w-[10rem]">
                <span className="font-mono text-sm text-[var(--text-strong)]">{f.name}</span>
                <span className="ml-2 text-xs text-[var(--text-muted)]">
                  {f.required ? t.detail.required : t.detail.optional}
                </span>
              </dt>
              <dd className="flex-1 text-sm text-[var(--text)]">
                {f.label}
                {f.description && (
                  <span className="block text-xs text-[var(--text-muted)]">{f.description}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* ── Origen y limites ─────────────────────────────────────────────── */}
      <section className="mt-10 grid gap-6 sm:grid-cols-2">
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-strong)]">{t.detail.source}</h2>
          {/* RF-CAT-06 pide origen trazable. La v1 guarda `external_provider`
              en la tabla pero ningun endpoint publico lo devuelve, asi que se
              dice que no se sabe en vez de adivinar entre propio y Bright Data. */}
          <p className="mt-2 flex items-center gap-2 text-sm text-[var(--text)]">
            <Database className="h-4 w-4 text-[var(--text-muted)]" aria-hidden />
            {scraper.provider === 'own'
              ? t.detail.sourceOwn
              : scraper.provider === 'brightdata'
                ? t.detail.sourceBrightData
                : t.detail.sourceUnknown}
          </p>

          {scraper.source_repo && (
            <p className="mt-2 flex items-center gap-2 text-sm">
              <Github className="h-4 w-4 text-[var(--text-muted)]" aria-hidden />
              <span className="font-mono text-xs text-[var(--text-muted)]">{scraper.source_repo}</span>
            </p>
          )}

          {scraper.external_url && (
            <p className="mt-2">
              <a
                href={scraper.external_url}
                rel="noopener noreferrer nofollow"
                target="_blank"
                className="inline-flex items-center gap-1.5 text-sm text-brand-violet hover:underline"
              >
                {lang === 'es' ? 'Ver en Bright Data' : 'View on Bright Data'}
                <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            </p>
          )}
        </div>

        <div>
          <h2 className="text-lg font-semibold text-[var(--text-strong)]">{t.detail.limits}</h2>
          <dl className="mt-2 space-y-2 text-sm">
            {/* La v1 no define limite ni timeout por scraper. Se omite la fila
                en vez de inventar un numero que el cliente podria tomar como
                un compromiso. */}
            {scraper.default_max_records !== null && (
              <div className="flex items-center gap-2">
                <Hash className="h-4 w-4 text-[var(--text-muted)]" aria-hidden />
                <dt className="text-[var(--text-muted)]">{t.detail.maxRecords}:</dt>
                <dd className="font-mono text-[var(--text-strong)]">
                  {scraper.default_max_records.toLocaleString(lang === 'es' ? 'es-AR' : 'en-US')}
                </dd>
              </div>
            )}
            {scraper.timeout_s !== null && (
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[var(--text-muted)]" aria-hidden />
                <dt className="text-[var(--text-muted)]">{t.detail.timeout}:</dt>
                <dd className="font-mono text-[var(--text-strong)]">
                  {Math.round(scraper.timeout_s / 60)} min
                </dd>
              </div>
            )}
            {scraper.default_max_records === null && scraper.timeout_s === null && (
              <p className="text-[var(--text-muted)]">{t.detail.limitsUnknown}</p>
            )}
          </dl>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────────────────────
          Desde el detalle, "Probar" vuelve al catalogo y abre el panel ahi.
          El formulario vive en un solo lugar: duplicarlo en esta pagina seria
          tener dos implementaciones del paso que cobra dinero. */}
      {runnable && (
        <div className="mt-12 flex flex-wrap items-center gap-3 border-t border-[var(--surface-border)] pt-8">
          <Link
            href={`/${lang}/scrapers?try=${scraper.slug}`}
            className="brand-tile inline-flex h-12 items-center gap-2 rounded-full px-7 text-base font-medium text-white transition-[filter] hover:brightness-110"
          >
            {t.catalog.card.try}
          </Link>
          {scraper.views > 0 && (
            <Badge>
              {scraper.views.toLocaleString(lang === 'es' ? 'es-AR' : 'en-US')}{' '}
              {lang === 'es' ? 'vistas' : 'views'}
            </Badge>
          )}
        </div>
      )}
    </article>
  );
}
