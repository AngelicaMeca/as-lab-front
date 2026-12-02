'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Search, SlidersHorizontal } from 'lucide-react';
import type { ScraperDetail, ScraperSummary } from '@/lib/contract/scrapers';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import type { Locale } from '@/lib/i18n/config';
import { Button, Input, Select } from '@/components/ui/primitives';
import { ScraperCard } from './scraper-card';
import { RunPanel } from './run-panel';
import { formatCount } from '@/lib/utils';

/* ============================================================================
   NAVEGADOR DEL CATALOGO
   ----------------------------------------------------------------------------
   Doc RF-CAT-03 (busqueda y filtros) y la meta de UX del doc §5.3: "Clics
   desde la landing al formulario de ejecucion ≤ 2".

   Como se cumplen esos 2 clics:
     clic 1 → "Ver el catalogo" en la landing
     clic 2 → "Probar" en una tarjeta, que abre el panel ACA MISMO

   Por eso el filtrado es en cliente sobre la lista que ya trajo el servidor,
   y no un refetch por tecla: escribir en el buscador no es un clic, pero una
   espera de red en cada letra se siente igual de lenta.

   Cuando el catalogo pase de unos cientos de scrapers esto hay que mover a
   busqueda en servidor con el endpoint GET /scrapers ya previsto en el BFF.
   ========================================================================= */

export function CatalogBrowser({
  scrapers,
  categories,
  t,
  lang,
  initialTry,
}: {
  scrapers: ScraperSummary[];
  categories: string[];
  t: Dictionary;
  lang: Locale;
  /** Slug que llega por ?try= desde el detalle: abre el panel al entrar. */
  initialTry?: string;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [type, setType] = useState('');
  const [provider, setProvider] = useState('');

  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [detail, setDetail] = useState<ScraperDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // RF-CAT-03 pide filtrar por origen, pero la v1 no devuelve el proveedor en
  // ningun endpoint publico. Un <select> que no puede filtrar nada es peor que
  // no tenerlo: se esconde mientras el dato no venga.
  const hasProvider = useMemo(() => scrapers.some((s) => s.provider !== null), [scrapers]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return scrapers.filter((s) => {
      if (category && s.category !== category) return false;
      if (type && s.type !== type) return false;
      if (provider && s.provider !== provider) return false;
      if (!needle) return true;
      return [s.name, s.company, s.domain, s.category, s.summary]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [scrapers, query, category, type, provider]);

  const openPanel = useCallback(async (slug: string) => {
    setOpenSlug(slug);
    setLoadingDetail(true);
    setDetail(null);
    try {
      const res = await fetch(`/api/v2/scrapers/${encodeURIComponent(slug)}`);
      if (res.ok) setDetail((await res.json()) as ScraperDetail);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  // El detalle linkea a /scrapers?try=<slug>. Honrarlo aca es lo que hace que
  // ese CTA abra el panel en vez de solo volver al catalogo.
  useEffect(() => {
    if (initialTry) void openPanel(initialTry);
  }, [initialTry, openPanel]);

  function closePanel() {
    setOpenSlug(null);
    setDetail(null);
  }

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      {/* ── Lista ────────────────────────────────────────────────────────── */}
      <div className="min-w-0 flex-1">
        {/* Controles */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.catalog.searchPlaceholder}
              aria-label={t.catalog.searchPlaceholder}
              className="pl-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden />

            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label={t.catalog.filters.category}
            >
              <option value="">{`${t.catalog.filters.category}: ${t.catalog.filters.all}`}</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>

            <Select value={type} onChange={(e) => setType(e.target.value)} aria-label={t.catalog.filters.type}>
              <option value="">{`${t.catalog.filters.type}: ${t.catalog.filters.all}`}</option>
              <option value="discovery">{t.catalog.filters.discovery}</option>
              <option value="pdp">{t.catalog.filters.pdp}</option>
            </Select>

            {hasProvider && (
              <Select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                aria-label={t.catalog.filters.provider}
              >
                <option value="">{`${t.catalog.filters.provider}: ${t.catalog.filters.all}`}</option>
                <option value="own">{t.catalog.filters.own}</option>
                <option value="brightdata">{t.catalog.filters.brightdata}</option>
              </Select>
            )}
          </div>
        </div>

        <p className="mt-4 text-sm text-[var(--text-muted)]" aria-live="polite">
          {formatCount(t.catalog.resultCount, filtered.length)}
        </p>

        {/* Grilla o estado vacio */}
        {filtered.length === 0 ? (
          <div className="mt-4 rounded-[var(--radius-card)] border border-dashed border-[var(--surface-border)] px-6 py-12 text-center">
            <h3 className="text-base font-semibold text-[var(--text-strong)]">{t.catalog.empty.title}</h3>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-[var(--text-muted)]">{t.catalog.empty.body}</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => {
              setQuery('');
              setCategory('');
              setType('');
              setProvider('');
            }}>
              {lang === 'es' ? 'Limpiar filtros' : 'Clear filters'}
            </Button>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((s) => (
              <ScraperCard key={s.slug} scraper={s} t={t} lang={lang} onTry={openPanel} />
            ))}
          </div>
        )}
      </div>

      {/* ── Panel ────────────────────────────────────────────────────────────
          En escritorio queda fijo al costado; en movil ocupa la pantalla.
          Nunca navega: el catalogo sigue detras con los filtros puestos. */}
      {openSlug && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={closePanel}
            aria-hidden
          />
          <div className="fixed inset-x-0 bottom-0 top-16 z-50 lg:sticky lg:top-24 lg:z-auto lg:h-[calc(100vh-8rem)] lg:w-[26rem] lg:shrink-0">
            {loadingDetail || !detail ? (
              <div className="surface-card flex h-full items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-[var(--text-muted)]" aria-hidden />
                <span className="sr-only">{lang === 'es' ? 'Cargando' : 'Loading'}</span>
              </div>
            ) : (
              <RunPanel scraper={detail} t={t} lang={lang} onClose={closePanel} />
            )}
          </div>
        </>
      )}
    </div>
  );
}
