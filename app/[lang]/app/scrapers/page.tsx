import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { getCatalogFacets, getCompanies } from '@/lib/api/server';
import { AsLabApiError } from '@/lib/contract/errors';
import { Callout, CalloutIcon } from '@/components/ui/primitives';
import { CompanyGrid } from '@/components/app/company-grid';

/**
 * Primer nivel del catalogo dentro de la app: la grilla de SITIOS.
 *
 * Es la estructura de Crawlos (seccion 5 del brief): al catalogo se entra por
 * sitio y recien adentro aparecen sus scrapers. El catalogo publico de
 * /[lang]/scrapers sigue existiendo y sigue siendo plano: vive para que Google
 * lo indexe y para que alguien sin cuenta pueda mirar precios. Los dos leen
 * los MISMOS datos (getScrapers); lo que cambia es por donde se entra.
 */
export const metadata: Metadata = { title: 'Scrapers' };

export default async function AppScrapersPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const t = getDictionary(lang as Locale);

  let companies;
  let categories: string[] = [];

  try {
    [companies, { categories }] = await Promise.all([getCompanies(), getCatalogFacets()]);
  } catch (err) {
    // El catalogo caido no echa a nadie de la app: se dice que no se pudo
    // leer y el riel sigue entero para ir al historial o al saldo.
    const code = err instanceof AsLabApiError ? err.code : 'UNKNOWN';
    console.error(`[app/scrapers] no se pudo leer el catalogo (${code})`);

    return (
      <div className="mx-auto w-full max-w-(--app-content) p-6 md:p-8">
        <h1 className="text-4xl font-bold text-[var(--app-violet-ink)]">{t.companies.title}</h1>
        <Callout tone="danger" className="mt-6">
          <CalloutIcon tone="danger" icon={AlertTriangle} />
          <div>
            <p className="font-semibold">{t.companies.error}</p>
            <p className="mt-1 text-sm">{t.companies.errorHint}</p>
          </div>
        </Callout>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-(--app-content) p-6 md:p-8">
      <CompanyGrid companies={companies.data} categories={categories} t={t} lang={lang as Locale} />
    </div>
  );
}
