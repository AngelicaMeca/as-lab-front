import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { getCatalogFacets, getScrapers } from '@/lib/api/server';
import { CatalogBrowser } from '@/components/catalog/catalog-browser';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const t = getDictionary(isLocale(lang) ? lang : 'es');
  return { title: t.catalog.title, description: t.catalog.subtitle };
}

/* ============================================================================
   CATALOGO — RF-CAT-01..05, RF-WEB-02
   ----------------------------------------------------------------------------
   El servidor trae la lista completa y las categorias; el navegador filtra en
   cliente y abre el panel de ejecucion sin navegar. Ese es el segundo y ultimo
   clic de la meta de ≤ 2.
   ========================================================================= */

export default async function CatalogPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ try?: string }>;
}) {
  const [{ lang }, { try: tryParam }] = await Promise.all([params, searchParams]);
  if (!isLocale(lang)) notFound();

  const t = getDictionary(lang as Locale);
  const [{ data: scrapers }, { categories }] = await Promise.all([getScrapers(), getCatalogFacets()]);

  return (
    <div className="mx-auto max-w-7xl px-6 pb-24 pt-8">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight text-[var(--text-strong)] sm:text-4xl">
          {t.catalog.title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[var(--text)]">{t.catalog.subtitle}</p>
      </header>

      <div className="mt-10">
        <CatalogBrowser
          scrapers={scrapers}
          categories={categories}
          t={t}
          lang={lang as Locale}
          initialTry={tryParam}
        />
      </div>
    </div>
  );
}
