'use client';

import * as React from 'react';
import Link from 'next/link';
import { ChevronRight, ClipboardList, Globe, Search, ShieldQuestion } from 'lucide-react';
import { initialOf, monogramStyle, type CompanySummary } from '@/lib/contract/companies';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import { Button, Input, Select } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

/* ============================================================================
   GRILLA DE SITIOS — PRIMER NIVEL DEL CATALOGO
   ----------------------------------------------------------------------------
   Sigue la seccion 5 del brief: cabecera con contador vivo, panel de filtros
   de cuatro columnas (busqueda, industria, orden), grilla de tarjetas y carga
   por lotes de 12 con estado final explicito.

   Tres diferencias con el brief, las tres a proposito:

   1. EL SCROLL INFINITO ES UN BOTON. El brief usa `useInfiniteScroll`, que
      carga al llegar al pie. Con 63 sitios eso deja el pie de pagina
      inalcanzable (el clasico "scroll infinito te come el footer") y a quien
      navega con teclado lo deja sin forma de llegar al final. Aca el lote
      siguiente entra con un boton que SI recibe foco, y se anuncia cuanto
      queda. El brief igual lo marcaba como lote de 12: ese numero se respeta.

   2. EL CONTADOR DICE LAS DOS CIFRAS. El brief muestra "+N Collectors" con un
      punto verde. El punto verde sin texto es color como unico portador
      (RNF-USA-02): aca el numero viene con su palabra, y el punto es adorno.

   3. EL MONOGRAMA ES DE UN SOLO TONO. Ver lib/contract/companies.ts.
   ========================================================================= */

const BATCH = 12;

type Sort = 'name' | 'count';

export function CompanyGrid({
  companies,
  categories,
  t,
  lang,
}: {
  companies: CompanySummary[];
  categories: string[];
  t: Dictionary;
  lang: Locale;
}) {
  const [q, setQ] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [sort, setSort] = React.useState<Sort>('name');
  const [shown, setShown] = React.useState(BATCH);

  const filtered = React.useMemo(() => {
    const needle = q.trim().toLowerCase();

    const list = companies.filter((c) => {
      if (category && !c.categories.includes(category)) return false;
      if (!needle) return true;
      /* Los cuatro ejes que pidio Angelica el 29/12/2026, iguales en los tres
         buscadores del producto:

           · dominio    → `c.domain`. Entra a proposito: quien trabaja con
                          datos busca "mercadolibre.com.ar" antes que
                          "Mercado Libre".
           · scraper    → `c.keywords`, que trae el nombre de cada scraper de
                          la empresa. Esta grilla muestra EMPRESAS, asi que sin
                          esto buscar "detalle de publicacion" no encontraba la
                          tarjeta que lo contiene.
           · categoria  → `c.categories`.
           · palabra clave → el resumen de cada scraper, tambien en `keywords`,
                          mas la descripcion de la empresa cuando la v1 la
                          trae. */
      return `${c.name} ${c.domain} ${c.categories.join(' ')} ${c.keywords.join(' ')} ${c.description ?? ''}`
        .toLowerCase()
        .includes(needle);
    });

    return sort === 'count'
      ? [...list].sort((a, b) => b.scraper_count - a.scraper_count || a.name.localeCompare(b.name))
      : list;
  }, [companies, q, category, sort]);

  // Cambiar un filtro vuelve al primer lote: si alguien ya habia abierto 48
  // sitios y despues filtra, dejar el lote abierto muestra "48 de 3".
  React.useEffect(() => {
    setShown(BATCH);
  }, [q, category, sort]);

  const visible = filtered.slice(0, shown);

  /*
   * ¿El catalogo tiene sitios verificados Y sin verificar, o son todos
   * iguales? Si son todos iguales, la linea "ninguno verificado" de cada
   * tarjeta no separa a nadie de nadie y no se pinta (ver CompanyCard).
   *
   * Se mide sobre `companies`, el catalogo entero, y no sobre lo filtrado o
   * lo visible: si no, la linea aparecia y desaparecia al escribir en el
   * buscador, que es el tipo de cosa que hace dudar de si el dato cambio.
   */
  const mixedHealth = companies.some(
    (c) => c.scraper_count > 0 && c.unverified_count < c.scraper_count,
  );
  const remaining = filtered.length - visible.length;
  const totalScrapers = companies.reduce((n, c) => n + c.scraper_count, 0);

  return (
    <div className="space-y-6">
      {/* ── Cabecera con el contador vivo ─────────────────────────────────── */}
      <header>
        {/* Seccion 5 del brief: h1 de 4xl en el violeta de marca, con la
            fuente de titulos, y el subtitulo en lg. */}
        <h1 className="text-4xl font-bold text-[var(--app-violet-ink)]">{t.companies.title}</h1>
        <p className="mt-2 text-lg text-[var(--text-muted)]">{t.companies.subtitle}</p>
        {/*
          * El brief pone un punto VERDE antes de este contador. Aca no va, y
          * no por contraste: `health-healthy` es un token de ESTADO
          * ("nunca se usan como color de marca", globals.css) y usarlo de
          * adorno arriba de un catalogo donde la v1 no reporta salud se lee
          * como "todo sano". El numero no necesita viñeta.
          */}
        <p className="mt-3 flex items-center gap-2 text-sm font-medium text-[var(--text)]">
          <span className="font-numeric tabular-nums">{totalScrapers}</span>
          {t.companies.counter}
          <span className="font-numeric tabular-nums">{companies.length}</span>
          {t.companies.counterSites}
        </p>
      </header>

      {/* ── Filtros ───────────────────────────────────────────────────────── */}
      <section className="surface-card grid grid-cols-1 gap-4 p-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <label htmlFor="company-q" className="mb-2 block text-sm font-medium text-[var(--text)]">
            {t.companies.searchLabel}
          </label>
          <div className="relative">
            <Input
              id="company-q"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.companies.searchPlaceholder}
              className="pr-10"
            />
            <Search
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden
            />
          </div>
        </div>

        <div>
          <label htmlFor="company-cat" className="mb-2 block text-sm font-medium text-[var(--text)]">
            {t.companies.categoryLabel}
          </label>
          <Select id="company-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">{t.companies.categoryAll}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>

        <div className="md:col-start-4">
          <label htmlFor="company-sort" className="mb-2 block text-sm font-medium text-[var(--text)]">
            {t.companies.sortLabel}
          </label>
          <Select id="company-sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="name">{t.companies.sortName}</option>
            <option value="count">{t.companies.sortCount}</option>
          </Select>
        </div>
      </section>

      {/* ── Grilla ────────────────────────────────────────────────────────── */}
      {filtered.length === 0 ? (
        <section className="surface-card flex flex-col items-center gap-2 px-6 py-12 text-center">
          <Globe className="h-8 w-8 text-[var(--text-muted)]" aria-hidden />
          <p className="text-base font-medium text-[var(--text-strong)]">{t.companies.empty}</p>
          <p className="text-sm text-[var(--text-muted)]">{t.companies.emptyHint}</p>
        </section>
      ) : (
        <>
          {/*
           * `aria-live` sobre el contador y no sobre la grilla: anunciar 12
           * tarjetas enteras cada vez que entra un lote es ilegible con
           * lector de pantalla. Lo que importa es cuantas hay ahora.
           */}
          <p className="sr-only" aria-live="polite">
            {visible.length} / {filtered.length}
          </p>

          <section
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            aria-label={t.companies.title}
          >
            {visible.map((company) => (
              <CompanyCard
                key={company.slug}
                company={company}
                mixedHealth={mixedHealth}
                t={t}
                lang={lang}
              />
            ))}
          </section>

          <div className="flex flex-col items-center gap-2 py-4">
            {remaining > 0 ? (
              <>
                <Button type="button" variant="outline" onClick={() => setShown((n) => n + BATCH)} className="gap-2 font-semibold">
                  {t.companies.loadMore}
                  <span className="font-numeric tabular-nums text-[var(--text-muted)]">+{Math.min(BATCH, remaining)}</span>
                </Button>
                <p className="text-sm text-[var(--text-muted)]">
                  <span className="font-numeric tabular-nums">{visible.length}</span> / {filtered.length}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm text-[var(--text-muted)]">{t.companies.allShown}</p>
                <p className="text-sm text-[var(--text-muted)]">{t.companies.missing}</p>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/* ── Tarjeta de sitio ─────────────────────────────────────────────────────── */

/**
 * La tarjeta entera es el enlace, no solo un boton "View" como en el brief:
 * el area clickeable de una tarjeta de 300px no deberia ser un boton de 90.
 * El `ChevronRight` del pie hace de afordancia visible y se mueve en hover.
 */
function CompanyCard({
  company,
  mixedHealth,
  t,
  lang,
}: {
  company: CompanySummary;
  /** Ver el bloque de abajo: si TODO el catalogo esta sin verificar, la linea
   *  por tarjeta no distingue nada y no se pinta. */
  mixedHealth: boolean;
  t: Dictionary;
  lang: Locale;
}) {
  const plural = company.scraper_count === 1 ? t.companies.scraperOne : t.companies.scraperMany;

  // Monograma con los colores de la empresa, como Crawlos. `inkFor` deja el
  // fondo intacto y corrige SOLO la letra si el par no llega a 4,5:1.
  const mono = monogramStyle(company);

  return (
    <Link
      href={`/${lang}/app/scrapers/${encodeURIComponent(company.slug)}`}
      className={cn(
        'surface-card group flex flex-col gap-4 p-6',
        'transition-shadow hover:shadow-lg',
      )}
    >
      <div className="flex items-start gap-4">
        {/*
          * Monograma de color. El fondo y la letra salen de la API
          * (`company_logo` guarda un COLOR, no una URL, y `acronym_color`):
          * son datos, no estilo, por eso van en `style` y no en clases, y por
          * eso no rompen la regla 1. Sin datos cae al token de la zona, que es
          * lo que pasa en fixtures y pasara en la v2.
          */}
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
          <h2 className="mb-1 truncate text-lg font-semibold text-[var(--text-strong)]" title={company.name}>
            {company.name}
          </h2>
          {/*
            * El dominio solo si NO es el nombre. En la v1 `company_name` ES
            * el dominio en los 63 scrapers, asi que sin esto la tarjeta
            * imprime "google.com" dos veces, una debajo de la otra. No se
            * embellece el nombre ("google.com" -> "Google") porque eso es
            * inventar la marca: "dnb.com" no es "Dnb". Hueco B-15.
            */}
          {company.name.toLowerCase() !== company.domain.toLowerCase() && (
            <p className="truncate font-mono text-xs text-[var(--text-muted)]">{company.domain}</p>
          )}
          {company.categories.length > 0 && (
            <p className="mt-1 truncate text-sm text-[var(--text-muted)]">
              {company.categories.slice(0, 2).join(' · ')}
            </p>
          )}
        </div>
      </div>

      {/*
       * `min-h` fija la altura aunque no haya descripcion, para que las
       * tarjetas de una fila no queden de alturas distintas. La v1 trae
       * descripcion de empresa; fixtures y la v2 no (ver companies.ts).
       */}
      <p className="line-clamp-3 min-h-[60px] text-sm text-[var(--text-muted)]">
        {company.description ?? ''}
      </p>

      {/*
        * "Ninguno verificado" SOLO cuando distingue a este sitio de otros.
        *
        * Hoy la v1 no reporta salud de NADIE, asi que esta linea aparecia
        * identica en las 36 tarjetas: 36 veces la misma frase, que es ruido y
        * no informacion —lo que se repite en todas las filas pertenece a la
        * cabecera, no a la fila—. Y el aviso de arriba ya lo dice una vez,
        * para toda la pantalla.
        *
        * El dia que la API verifique algunos sitios y otros no, la linea
        * vuelve sola, y ahi si separa un sitio de otro. `mixedHealth` se
        * calcula sobre el catalogo COMPLETO, no sobre la pagina visible.
        */}
      {mixedHealth && company.unverified_count === company.scraper_count && company.scraper_count > 0 && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-health-unknown-ink">
          <ShieldQuestion className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {t.companies.runnableNone}
        </p>
      )}

      {/* Pie del brief: boton "View" a la izquierda, contador con el icono
          ambar a la derecha. El boton es un <span> y no un <button>: la
          tarjeta entera ya es el <Link>, y un control dentro de otro control
          es HTML invalido y un foco de mas con el teclado. */}
      <div className="mt-auto flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-violet)] px-5 py-2 text-sm font-medium text-white transition-colors group-hover:bg-[var(--app-violet-2)]">
          {t.companies.view}
          <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>

        <span className="flex items-center gap-1.5 text-sm font-medium text-[var(--text-strong)]">
          <ClipboardList className="h-5 w-5 shrink-0 text-[var(--app-amber)]" aria-hidden />
          <span className="font-numeric tabular-nums">{company.scraper_count}</span>
          {plural}
        </span>
      </div>
    </Link>
  );
}

/** Indice alfabetico. Se exporta para la pagina, que lo pone sobre la grilla. */
export function initials(companies: CompanySummary[]): string[] {
  return [...new Set(companies.map(initialOf))].sort();
}
