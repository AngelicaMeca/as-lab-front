'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  ClipboardList,
  Globe,
  LayoutGrid,
  List as ListIcon,
  Search,
  ShieldQuestion,
} from 'lucide-react';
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

/* ── VISTA Y ORDEN ──────────────────────────────────────────────────────────
   Agregado el 29/12/2026 a pedido: poder ver el catalogo como tarjetas o como
   lista con clasificacion.

   UN SOLO ESTADO DE ORDEN PARA LAS DOS VISTAS, y esto es lo que mas importa
   del diseño. El select "Ordenar por" y las cabeceras clickeables de la lista
   escriben la MISMA pareja (clave, direccion). La alternativa —que la lista
   tuviera su propio orden— significa que cambiar de vista reordena el
   catalogo sin que nadie lo haya pedido, y que el select miente sobre lo que
   se esta viendo.

   Por eso el select ofrece las CINCO combinaciones y no dos: si una columna
   de la lista puede ordenar por industria o por nombre descendente, el select
   tiene que poder representar ese estado al volver a tarjetas. Un control que
   no puede mostrar el estado actual es un control roto.

   La vista elegida se recuerda en `localStorage`: es una preferencia de como
   mirar, no un filtro, y perderla en cada navegacion seria molesto. Se lee en
   un efecto y no durante el render, porque el servidor no tiene
   `localStorage` y leerlo al renderizar da un desajuste de hidratacion. */

type Vista = 'cards' | 'list';
type SortKey = 'name' | 'category' | 'count';
type SortDir = 'asc' | 'desc';

const LLAVE_VISTA = 'as-lab:companies-view';

/** Las combinaciones que ofrece el select, en orden de uso esperado. */
const ORDENES: { id: string; key: SortKey; dir: SortDir; label: (t: Dictionary) => string }[] = [
  { id: 'name-asc', key: 'name', dir: 'asc', label: (t) => t.companies.sortName },
  { id: 'name-desc', key: 'name', dir: 'desc', label: (t) => t.companies.sortNameDesc },
  { id: 'count-desc', key: 'count', dir: 'desc', label: (t) => t.companies.sortCount },
  { id: 'count-asc', key: 'count', dir: 'asc', label: (t) => t.companies.sortCountAsc },
  { id: 'category-asc', key: 'category', dir: 'asc', label: (t) => t.companies.sortCategory },
];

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
  const [sortKey, setSortKey] = React.useState<SortKey>('name');
  const [sortDir, setSortDir] = React.useState<SortDir>('asc');
  const [vista, setVista] = React.useState<Vista>('cards');
  const [shown, setShown] = React.useState(BATCH);

  /* La vista guardada. En un efecto y no en el estado inicial: el servidor no
     tiene `localStorage`, asi que leerla al renderizar pintaria una vista en
     el servidor y otra en el cliente. */
  React.useEffect(() => {
    try {
      const guardada = window.localStorage.getItem(LLAVE_VISTA);
      if (guardada === 'cards' || guardada === 'list') setVista(guardada);
    } catch {
      // Safari en privado tira al tocar localStorage. No tener preferencia
      // guardada no rompe nada: se queda en tarjetas.
    }
  }, []);

  const cambiarVista = (v: Vista) => {
    setVista(v);
    try {
      window.localStorage.setItem(LLAVE_VISTA, v);
    } catch {
      /* idem */
    }
  };

  /* Clickear una cabecera: si ya ordena por esa columna, invierte; si no,
     ordena por ella con su direccion natural —alfabetico ascendente, numerico
     descendente, que es lo que la gente espera de "cantidad"—. */
  const ordenarPor = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortKey(key);
    setSortDir(key === 'count' ? 'desc' : 'asc');
  };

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

    /* `localeCompare` con 'es' y `sensitivity: 'base'`: sin eso "Ñ" cae
       despues de "Z" y los acentos se ordenan por code point. Es el mismo
       criterio que ya usa `groupByCompany`.

       Desempate SIEMPRE por nombre: sin el, dos sitios con la misma cantidad
       de scrapers o la misma industria se intercambian de lugar entre
       renders, que se ve como si la lista temblara al escribir. */
    const porNombre = (a: CompanySummary, b: CompanySummary) =>
      a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });

    const comparar = (a: CompanySummary, b: CompanySummary) => {
      let d = 0;
      if (sortKey === 'count') d = a.scraper_count - b.scraper_count;
      else if (sortKey === 'category')
        // La primera categoria es la mas frecuente del sitio: es la que se
        // muestra en la tarjeta y en la columna, asi que es por la que se
        // ordena. Ordenar por la lista entera ordenaria por algo invisible.
        d = (a.categories[0] ?? '').localeCompare(b.categories[0] ?? '', 'es', {
          sensitivity: 'base',
        });
      else d = porNombre(a, b);

      if (d === 0) return porNombre(a, b);
      return sortDir === 'asc' ? d : -d;
    };

    return [...list].sort(comparar);
  }, [companies, q, category, sortKey, sortDir]);

  // Cambiar un filtro vuelve al primer lote: si alguien ya habia abierto 48
  // sitios y despues filtra, dejar el lote abierto muestra "48 de 3".
  React.useEffect(() => {
    setShown(BATCH);
  }, [q, category, sortKey, sortDir]);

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
  /* LA COLUMNA "sin verificar" SOLO SI EL CATALOGO ES MIXTO DE VERDAD, y
     esto NO es lo mismo que `mixedHealth`.

     `mixedHealth` pregunta si alguna empresa tiene algo verificado, que es lo
     que la tarjeta necesita. Para una columna hace falta mas: que haya algo
     que mostrar Y algo con que contrastarlo. Medido en los dos modos:

       · contra la v1, ningun scraper reporta salud: todas las filas dirian el
         mismo numero que la columna "Scrapers" de al lado. Una columna que
         repite a su vecina.
       · con fixtures pasa lo contrario, nadie tiene pendientes: la columna
         sale entera con rayas. Lo vi en pantalla antes de escribir esto.

     En los dos casos ocupa ancho y no distingue a nadie, asi que no va. */
  const catalogoMixto =
    companies.some((c) => c.unverified_count > 0) &&
    companies.some((c) => c.unverified_count < c.scraper_count);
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
      <section className="surface-card grid grid-cols-1 gap-4 p-6 md:grid-cols-2 xl:grid-cols-5">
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

        <div>
          <label htmlFor="company-sort" className="mb-2 block text-sm font-medium text-[var(--text)]">
            {t.companies.sortLabel}
          </label>
          {/* Las cinco combinaciones, no dos: este select y las cabeceras de
              la lista escriben el mismo estado, asi que tiene que poder
              representar cualquier orden que la lista pueda producir. */}
          <Select
            id="company-sort"
            value={`${sortKey}-${sortDir}`}
            onChange={(e) => {
              const o = ORDENES.find((x) => x.id === e.target.value);
              if (!o) return;
              setSortKey(o.key);
              setSortDir(o.dir);
            }}
          >
            {ORDENES.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label(t)}
              </option>
            ))}
          </Select>
        </div>

        {/* ── Conmutador de vista ──────────────────────────────────────────
            Dos botones y no un select: son dos opciones excluyentes que se
            alternan, y un `aria-pressed` dice cual esta activa sin depender
            del color. Van con ICONO Y TEXTO: el icono solo deja la opcion
            adivinando cual es cual, y el estado activo no puede apoyarse solo
            en el relleno (RNF-USA-02). */}
        <div>
          <span id="company-view-label" className="mb-2 block text-sm font-medium text-[var(--text)]">
            {t.companies.viewLabel}
          </span>
          <div
            role="group"
            aria-labelledby="company-view-label"
            className="inline-flex rounded-full border border-[var(--surface-border)] p-1"
          >
            {([
              { id: 'cards' as const, Icono: LayoutGrid, texto: t.companies.viewCards },
              { id: 'list' as const, Icono: ListIcon, texto: t.companies.viewList },
            ]).map(({ id, Icono, texto }) => (
              <button
                key={id}
                type="button"
                aria-pressed={vista === id}
                onClick={() => cambiarVista(id)}
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-medium transition-colors',
                  vista === id
                    ? 'bg-[var(--surface-raised)] text-[var(--text-strong)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]',
                )}
              >
                <Icono className="h-4 w-4 shrink-0" aria-hidden />
                {texto}
              </button>
            ))}
          </div>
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

          {vista === 'cards' ? (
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
          ) : (
            <CompanyList
              companies={visible}
              mostrarSinVerificar={catalogoMixto}
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={ordenarPor}
              t={t}
              lang={lang}
            />
          )}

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

/* ── Lista con clasificacion ──────────────────────────────────────────────── */

/**
 * UNA TABLA DE VERDAD, no divs con `role`. Son datos tabulares: filas de
 * sitios, columnas comparables. Con `<table>` el lector de pantalla anuncia
 * "columna 3 de 4, Scrapers" al moverse, `aria-sort` dice por cual esta
 * ordenada, y la navegacion por tabla del lector funciona sola. Reconstruir
 * eso con `role="grid"` es trabajo para empatar.
 *
 * LA FILA ENTERA NO ES EL ENLACE, al reves que en la tarjeta. Un `<a>` que
 * envuelve un `<tr>` es HTML invalido, y meter uno por celda hace que el
 * lector anuncie cuatro enlaces al mismo lugar. El enlace vive en la primera
 * celda, que es el nombre del sitio: lo que uno esperaria clickear.
 */
function CompanyList({
  companies,
  mostrarSinVerificar,
  sortKey,
  sortDir,
  onSort,
  t,
  lang,
}: {
  companies: CompanySummary[];
  /** Ver `catalogoMixto` arriba: no es `mixedHealth`. */
  mostrarSinVerificar: boolean;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (k: SortKey) => void;
  t: Dictionary;
  lang: Locale;
}) {
  const columnas: { key: SortKey | null; label: string; numerica?: boolean }[] = [
    { key: 'name', label: t.companies.colSite },
    { key: 'category', label: t.companies.colCategory },
    { key: 'count', label: t.companies.colScrapers, numerica: true },
    // Sin clave: "sin verificar" solo aparece cuando el catalogo es mixto, y
    // una columna que a veces ordena y a veces no es peor que una que nunca
    // ordena. El dato ya se ordena por su columna hermana.
    ...(mostrarSinVerificar
      ? [{ key: null, label: t.companies.colUnverified, numerica: true }]
      : []),
  ];

  return (
    <section className="surface-card overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{t.companies.title}</caption>
        <thead>
          <tr className="border-b border-[var(--surface-border)]">
            {columnas.map((col) => {
              const activa = col.key !== null && col.key === sortKey;
              const Flecha = sortDir === 'asc' ? ArrowUp : ArrowDown;
              return (
                <th
                  key={col.label}
                  scope="col"
                  /* `aria-sort` solo en la columna activa: ponerlo en todas,
                     aunque sea con "none", hace que el lector lo repita en
                     cada cabecera y pierde el unico dato que importa. */
                  aria-sort={activa ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
                  className={cn(
                    'px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]',
                    col.numerica ? 'text-right' : 'text-left',
                  )}
                >
                  {col.key === null ? (
                    col.label
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSort(col.key as SortKey)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded transition-colors hover:text-[var(--text)]',
                        activa && 'text-[var(--text-strong)]',
                      )}
                    >
                      {col.label}
                      {/* La flecha es el portador VISIBLE del orden; el color
                          mas claro de la columna activa es refuerzo, no el
                          dato (RNF-USA-02). Y el texto del `title` lo dice
                          con palabras para quien no lee la flecha. */}
                      {activa ? (
                        <Flecha className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      ) : null}
                      <span className="sr-only">
                        {activa
                          ? sortDir === 'asc'
                            ? t.companies.sortAsc
                            : t.companies.sortDesc
                          : t.companies.sortBy}
                      </span>
                    </button>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {companies.map((company) => {
            const mono = monogramStyle(company);
            const plural =
              company.scraper_count === 1 ? t.companies.scraperOne : t.companies.scraperMany;
            return (
              <tr
                key={company.slug}
                className="border-b border-[var(--surface-border)] last:border-0 transition-colors hover:bg-[var(--surface-raised)]"
              >
                <th scope="row" className="px-4 py-3 text-left font-normal">
                  <Link
                    href={`/${lang}/app/scrapers/${encodeURIComponent(company.slug)}`}
                    className="group flex items-center gap-3"
                  >
                    {/* Monograma mas chico que en la tarjeta: en una fila de
                        48px de alto, el de 56 la estiraria. Mismo color, que
                        es dato de la API. */}
                    <span
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold',
                        // Mismo respaldo que la tarjeta: sin color de la API,
                        // el token de la zona. Nunca un monograma invisible.
                        !mono && 'bg-[var(--app-violet)] text-white',
                      )}
                      style={mono ?? undefined}
                      aria-hidden
                    >
                      {initialOf(company)}
                    </span>
                    {/* SIN CHEVRON, al reves que la tarjeta. Ahi el chevron
                        es la unica afordancia, porque la tarjeta entera es el
                        enlace y nada mas lo delata. Aca el nombre ES el
                        enlace y se subraya al pasar por encima; un chevron
                        pegado al nombre cae a una altura distinta en cada
                        fila —los nombres miden distinto— y una columna de
                        flechas desalineadas se lee como un error de maqueta,
                        no como una invitacion a clickear. */}
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-[var(--text-strong)] group-hover:underline">
                        {company.name}
                      </span>
                      <span className="block truncate text-xs text-[var(--text-muted)]">
                        {company.domain}
                      </span>
                    </span>
                  </Link>
                </th>
                <td className="px-4 py-3 text-[var(--text-muted)]">
                  {company.categories[0] ?? '—'}
                </td>
                <td className="px-4 py-3 text-right text-[var(--text)]">
                  <span className="font-numeric tabular-nums">{company.scraper_count}</span>{' '}
                  <span className="text-[var(--text-muted)]">{plural}</span>
                </td>
                {mostrarSinVerificar ? (
                  <td className="px-4 py-3 text-right">
                    {/* Mismo criterio que la tarjeta: el numero con su
                        palabra, nunca un punto de color solo. El icono
                        acompaña, no informa por si mismo. */}
                    {company.unverified_count > 0 ? (
                      <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                        <ShieldQuestion className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span className="font-numeric tabular-nums">
                          {company.unverified_count}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[var(--text-muted)]">—</span>
                    )}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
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
