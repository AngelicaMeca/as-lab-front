import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ShieldQuestion } from 'lucide-react';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { getCompany } from '@/lib/api/server';
import { monogramStyle } from '@/lib/contract/companies';
import { AppScraperCard } from '@/components/app/app-scraper-card';
import { Badge, Callout, CalloutIcon } from '@/components/ui/primitives';

/**
 * Segundo nivel del catalogo: los scrapers de UN sitio (seccion 6 del brief).
 *
 * Dos cosas del brief que aca se hacen distinto, las dos de ruteo:
 *
 *   1. EL SEGMENTO ES EL DOMINIO, NO EL NOMBRE. El brief usa el nombre de la
 *      empresa en la URL y normaliza los espacios con replaceAll('%20', ' ');
 *      el propio §6 lo marca como fragil. El dominio ya es unico y ya es
 *      seguro para URL.
 *   2. EL DETALLE ES EL QUE YA EXISTE. La tarjeta lleva a
 *      /[lang]/scrapers/[slug], que es donde vive el panel de corrida. Un
 *      tercer nivel propio de la app seria una segunda copia de la misma
 *      pantalla: una sola dice que extrae, que necesita y cuanto cuesta.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; company: string }>;
}): Promise<Metadata> {
  const { company } = await params;
  const found = await getCompany(company);
  return { title: found ? `Scrapers de ${found.company.name}` : 'Scrapers' };
}

export default async function AppCompanyPage({
  params,
}: {
  params: Promise<{ lang: string; company: string }>;
}) {
  const { lang, company: slug } = await params;
  if (!isLocale(lang)) notFound();

  const t = getDictionary(lang as Locale);
  const found = await getCompany(slug);

  // Un dominio que no existe es 404 y no una grilla vacia: la URL la escribe
  // cualquiera, y "no hay scrapers" y "ese sitio no existe" no son lo mismo.
  if (!found) notFound();

  const { company, scrapers } = found;
  const mono = monogramStyle(company);
  const allUnverified = company.unverified_count === company.scraper_count && company.scraper_count > 0;

  return (
    <div className="mx-auto w-full max-w-(--app-content) p-6 md:p-8">
      {/* Breadcrumb de la seccion 6 del brief: el enlace al listado, el
          separador y el nombre del sitio en tinta fuerte. `aria-current` en el
          ultimo, que es la pagina donde estamos. */}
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
          <li aria-current="page" className="font-medium text-[var(--text-strong)]">
            {company.name}
          </li>
        </ol>
      </nav>

      <header className="mt-4 flex items-start gap-4">
        <span
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-lg text-xl font-bold ring-1 ring-white/40${mono ? '' : ' bg-[var(--app-violet)] text-white'}`}
          style={mono ?? undefined}
          aria-hidden
        >
          {company.monogram}
        </span>

        <div className="min-w-0 flex-1">
          {/* h1 de 4xl en el violeta de marca, como el brief. El texto es
              "{Empresa} scrapers" alla; aca el nombre solo, porque el <h2> de
              abajo ya dice que son los scrapers del sitio. */}
          <h1 className="text-4xl font-bold text-[var(--app-violet-ink)]">{company.name}</h1>
          {/* Ver el comentario de company-grid.tsx: en la v1 el nombre ES el dominio. */}
          {company.name.toLowerCase() !== company.domain.toLowerCase() && (
            <p className="mt-1 font-mono text-sm text-[var(--text-muted)]">{company.domain}</p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {company.categories.map((c) => (
              <Badge key={c}>{c}</Badge>
            ))}
            <span className="text-sm text-[var(--text-muted)]">
              <span className="font-numeric tabular-nums">{company.scraper_count}</span>{' '}
              {company.scraper_count === 1 ? t.companies.scraperOne : t.companies.scraperMany}
            </span>
          </div>
        </div>
      </header>

      {company.description && (
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-[var(--text-muted)]">{company.description}</p>
      )}

      {/*
       * El aviso de salud va ANTES de la grilla, no dentro de cada tarjeta:
       * si los scrapers del sitio estan todos sin verificar, repetirlo siete
       * veces lo vuelve ruido y deja de leerse.
       */}
      {allUnverified && (
        <Callout tone="warning" className="mt-4">
          <CalloutIcon tone="warning" icon={ShieldQuestion} />
          <p className="text-sm">{t.health.unreportedWarning}</p>
        </Callout>
      )}

      <h2 className="mt-8 text-lg font-semibold text-[var(--text-strong)]">{t.companies.siteScrapers}</h2>

      {scrapers.length === 0 ? (
        <p className="surface-card mt-4 px-6 py-10 text-center text-sm text-[var(--text-muted)]">
          {t.companies.siteEmpty}
        </p>
      ) : (
        <section className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {scrapers.map((s) => (
            <AppScraperCard key={s.slug} scraper={s} company={company} t={t} lang={lang as Locale} />
          ))}
        </section>
      )}
    </div>
  );
}
