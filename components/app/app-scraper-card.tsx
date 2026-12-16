import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { ScraperSummary } from '@/lib/contract/scrapers';
import { monogramStyle, type CompanySummary } from '@/lib/contract/companies';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import { HealthBadge } from '@/components/catalog/health-badge';
import { formatPrice } from '@/lib/utils';
import { cn } from '@/lib/utils';

/* ============================================================================
   TARJETA DE SCRAPER — ZONA APP
   ----------------------------------------------------------------------------
   Es la `ScrapersCard` de Crawlos
   (src/components/dashboard/Scrapers/viewCrawler/ScrapersCard.tsx): monograma
   de la empresa de 56px, nombre del scraper, descripcion con alto minimo, y
   el pie con el precio a la izquierda.

   DOS COSAS DE CRAWLOS QUE NO SE COPIAN, y ninguna es de diseno:

   1. EL PRECIO. Crawlos muestra `price_per_record / 100` y lo rotula
      "Credits/Record". Aca el precio va POR 1.000 REGISTROS y en la unidad
      que dijo la API (regla 3 de CLAUDE.md, doc §12.3), con `formatPrice`.
      No es gusto: el precio por registro de estos scrapers es un numero con
      tantos ceros que no se puede comparar de un vistazo, y la unidad la
      define el contrato, no la pantalla.

   2. LA SALUD. La tarjeta de Crawlos no dice nada del estado del scraper
      porque su API no lo reporta. La nuestra tampoco lo reporta todavia, y
      justamente por eso la tarjeta lleva el badge: "sin verificar" es un
      dato, y es el que sostiene el catalogo honesto (doc §1.2).

   El componente es de SERVIDOR a proposito: no tiene estado ni eventos, y asi
   no se suma al bundle de la grilla.
   ========================================================================= */

export function AppScraperCard({
  scraper,
  company,
  t,
  lang,
}: {
  scraper: ScraperSummary;
  company: CompanySummary;
  t: Dictionary;
  lang: Locale;
}) {
  const mono = monogramStyle(company);

  return (
    <article className="flex flex-col gap-4 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-raised)] p-6 transition-shadow hover:shadow-lg">
      <div className="flex items-start gap-4">
        {/* Mismo monograma que la grilla de sitios: adentro de un sitio, las
            tarjetas comparten el color de la empresa. Ver company-grid.tsx. */}
        <span
          className={cn(
            'flex h-14 w-14 shrink-0 items-center justify-center rounded-lg text-xl font-bold ring-1 ring-white/40',
            !mono && 'bg-[var(--app-violet)] text-white',
          )}
          style={mono ?? undefined}
          aria-hidden
        >
          {company.monogram}
        </span>

        <div className="min-w-0 flex-1">
          <h3 className="mb-1 text-lg font-semibold text-[var(--text-strong)]">{scraper.name}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <HealthBadge health={scraper.health} t={t} />
            {scraper.type === 'discovery' && (
              <span className="rounded-full border border-[var(--surface-border)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                {t.catalog.filters.discovery}
              </span>
            )}
          </div>
        </div>
      </div>

      <p className="min-h-[40px] text-sm text-[var(--text-muted)]">{scraper.summary}</p>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
        {/*
         * Precio por 1.000 registros, en la unidad de la API. El chip ambar es
         * el del brief (seccion 7), pero con LETRA OSCURA: Crawlos lo pinta
         * `text-white` sobre el ambar, que da 2,28:1. Ver el bloque de la zona
         * app en globals.css.
         */}
        <span className="inline-flex items-baseline gap-1.5 rounded-full bg-[var(--app-amber)] px-3 py-1.5 text-sm font-medium text-[var(--app-ink-on-amber)]">
          <span className="font-mono tabular-nums">
            {formatPrice(scraper.price_per_1k_records, scraper.price_unit, t.units.credits)}
          </span>
          <span className="text-xs">{t.catalog.card.per1k}</span>
        </span>

        <Link
          href={`/${lang}/app/scrapers/${encodeURIComponent(company.slug)}/${scraper.slug}`}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-violet)] px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--app-violet-2)]"
        >
          {t.catalog.card.viewDetail}
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </article>
  );
}
