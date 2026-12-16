import * as React from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Globe, History, SearchX } from 'lucide-react';
import type { RunList, RunListItem } from '@/lib/contract/runs';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import type { Locale } from '@/lib/i18n/config';
import { ButtonLink } from '@/components/ui/primitives';
import { CopyButton } from '@/components/app/copy-button';
import { RunStatusBadge } from '@/components/app/run-status-badge';
import { cn, formatInt, formatUtc } from '@/lib/utils';

/* ============================================================================
   TABLA DEL HISTORIAL
   ----------------------------------------------------------------------------
   Sigue el brief: cabecera pegajosa, filas con hover, pildora de estado,
   celda de ID con boton de copiar, y paginacion de cuadrados de 32px.

   Diferencias con el brief, todas por lo que la API da o no da:

   · NO hay columna SUCCESS RATE. El brief la tiene comentada en el codigo; la
     razon de fondo es que el endpoint de lista no la devuelve aunque la tabla
     la guarde.                                                     -> T-1.6
   · NO hay columna ACTIONS. Los endpoints existen (download_records,
     download_input, cancel_run) pero los tres piden el JWT, y el JWT no puede
     salir al navegador (§12.1): hacen falta rutas del BFF que hagan de
     intermediario. Es trabajo de T-7.2, y poner un menu que no hace nada seria
     peor que no ponerlo.
   · El nombre del scraper NO es un link. La API de lista devuelve `crawler_id`
     y `crawler_name`, no el slug, asi que no hay a donde linkear. Un link
     adivinando el slug desde el nombre llevaria a un 404.          -> T-1.6

   En movil la tabla se convierte en tarjetas. Ocho columnas a 375px no se leen
   ni con scroll horizontal, y este historial es lo que alguien mira desde el
   telefono para saber si la corrida que lanzo termino.
   ========================================================================= */

export function RunsTable({
  list,
  t,
  lang,
  /** `true` si hay busqueda o filtro activo: cambia el estado vacio. */
  filtered,
  /** `true` en modo fixtures: el vacio tiene otra explicacion. */
  fixtures,
  /** Construye el href de una pagina conservando los filtros. */
  pageHref,
}: {
  list: RunList;
  t: Dictionary;
  lang: Locale;
  filtered: boolean;
  fixtures: boolean;
  pageHref: (page: number) => string;
}) {
  if (list.items.length === 0) {
    return (
      <EmptyState
        t={t}
        lang={lang}
        filtered={filtered}
        fixtures={fixtures}
        /* Pagina vacia PERO con corridas en total: no es que no haya historial,
           es que la URL pide una pagina que no existe (`?page=99`). Sin esta
           distincion la pantalla decia "todavia no hay corridas" habiendo 23,
           que es la clase de mentira que hace creer que se perdieron los datos. */
        outOfRangeHref={list.total > 0 ? pageHref(1) : null}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* ── Tabla, desde md ────────────────────────────────────────────────── */}
      <div className="hidden overflow-hidden rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-raised)] shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            {/* SIN `sticky top-0`, que estaba y era un no-op: el <thead> vive
                dentro de un div con `overflow-x-auto`, y en CSS eso vuelve el
                `overflow-y` tambien `auto`, asi que ese div es el scrollport
                del sticky. Su altura es automatica, o sea que nunca scrollea
                en vertical, o sea que el sticky no tiene recorrido: la
                cabecera se iba con la pagina como cualquier thead.
                Con 8 filas por pagina (424px de alto) tampoco hace falta. Si
                el tamano de pagina sube, el arreglo es darle altura maxima a
                este contenedor, no volver a poner el sticky solo. */}
            <thead className="bg-[var(--surface-sunken)]">
              <tr className="border-b border-[var(--surface-border)]">
                <Th>{t.runs.columns.id}</Th>
                <Th>{t.runs.columns.scraper}</Th>
                <Th>{t.runs.columns.status}</Th>
                <Th>{t.runs.columns.started}</Th>
                <Th>{t.runs.columns.ended}</Th>
                <Th align="right">{t.runs.columns.records}</Th>
                <Th align="right">{t.runs.columns.limit}</Th>
                <Th align="right">{t.runs.columns.inputs}</Th>
              </tr>
            </thead>
            <tbody>
              {list.items.map((run) => (
                <tr
                  key={run.id}
                  className="border-b border-[var(--surface-border)] transition-colors last:border-0 hover:bg-[var(--surface-hover)]"
                >
                  <Td>
                    <div className="flex items-center gap-1">
                      {/* El ID es un dato que se copia y se pega en un ticket:
                          mono, y recortado con el valor completo en el title. */}
                      <span className="max-w-[9rem] truncate font-mono text-xs" title={run.id}>
                        {run.id}
                      </span>
                      <CopyButton value={run.id} label={t.runs.copyId} copiedLabel={t.runs.copied} />
                    </div>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-2">
                      <span
                        className="max-w-[18rem] truncate font-medium text-[var(--text-strong)]"
                        title={run.scraper_name}
                      >
                        {run.scraper_name}
                      </span>
                      {run.external && <ExternalMark t={t} />}
                    </div>
                  </Td>
                  <Td>
                    <RunStatusBadge status={run.status} t={t} />
                  </Td>
                  <Td>{formatUtc(run.started_at, lang) ?? <Missing t={t} />}</Td>
                  <Td>
                    {/* Una corrida sin fecha de fin no tiene un dato faltante:
                        todavia no termino. Decirlo es distinto de un guion. */}
                    {formatUtc(run.ended_at, lang) ?? (
                      <span className="text-xs italic text-[var(--text-muted)]">{t.runs.stillRunning}</span>
                    )}
                  </Td>
                  {/* Registros y limite PEGADOS, con inputs despues: el dato que
                      alguien compara es "trajo 40 de 1.000", y con inputs en el
                      medio esa fraccion habia que armarla salteando una columna. */}
                  <Td align="right">
                    {run.records === null ? (
                      <Missing t={t} />
                    ) : (
                      <span className="font-medium text-[var(--text-strong)]">{formatInt(run.records, lang)}</span>
                    )}
                  </Td>
                  <Td align="right">{run.max_records === null ? <Missing t={t} /> : formatInt(run.max_records, lang)}</Td>
                  <Td align="right">{run.inputs_count === null ? <Missing t={t} /> : formatInt(run.inputs_count, lang)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Tarjetas, abajo de md ──────────────────────────────────────────── */}
      <ul className="space-y-3 md:hidden">
        {list.items.map((run) => (
          <li key={run.id}>
            <RunCard run={run} t={t} lang={lang} />
          </li>
        ))}
      </ul>

      <Pagination list={list} t={t} lang={lang} pageHref={pageHref} />
    </div>
  );
}

function Th({ children, align = 'left' }: { children: React.ReactNode; align?: 'left' | 'right' }) {
  return (
    <th
      scope="col"
      className={cn(
        'whitespace-nowrap px-6 py-3.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]',
        align === 'right' && 'text-right',
      )}
    >
      {children}
    </th>
  );
}

function Td({ children, align = 'left' }: { children: React.ReactNode; align?: 'left' | 'right' }) {
  return (
    /* `tabular-nums` en las columnas numericas: con Inter proporcional los
       digitos no se alinean en vertical, y comparar dos cifras de cuatro
       digitos obliga a leerlas en vez de barrerlas. */
    <td
      className={cn(
        'whitespace-nowrap px-6 py-4 text-sm text-[var(--text)]',
        align === 'right' && 'text-right tabular-nums',
      )}
    >
      {children}
    </td>
  );
}

/**
 * Dato que la API no informo.
 *
 * El guion va `aria-hidden` y el motivo en texto para lectores: el `title` de
 * un <span> no es alcanzable sin mouse, asi que por teclado y por lector de
 * pantalla el dato era un guion mudo. Es el mismo arreglo que el email del
 * riel, que tenia el problema inverso. Y el texto sale del diccionario: antes
 * estaba escrito en espanol dentro del componente, asi que alguien en ingles
 * lo leia en espanol.
 */
function Missing({ t }: { t: Dictionary }) {
  return (
    <>
      <span aria-hidden className="text-[var(--text-muted)]" title={t.runs.notReported}>
        —
      </span>
      <span className="sr-only">{t.runs.notReported}</span>
    </>
  );
}

function ExternalMark({ t }: { t: Dictionary }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-[var(--surface-border)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]"
      title={t.runs.externalHelp}
    >
      <Globe className="h-3 w-3 shrink-0" aria-hidden />
      {t.runs.external}
    </span>
  );
}

function RunCard({ run, t, lang }: { run: RunListItem; t: Dictionary; lang: Locale }) {
  return (
    <div className="surface-card space-y-3 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium text-[var(--text-strong)]">{run.scraper_name}</p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-muted)]" title={run.id}>
            {run.id}
          </p>
        </div>
        <RunStatusBadge status={run.status} t={t} />
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        {/* La fraccion y no el numero suelto: una corrida PARTIAL que trajo 40
            necesita el denominador para distinguirse de una que salio bien, y
            en la tarjeta el limite no tenia columna propia donde aparecer. */}
        <Field label={t.runs.columns.records}>
          {run.records === null ? (
            <Missing t={t} />
          ) : run.max_records === null ? (
            formatInt(run.records, lang)
          ) : (
            <span className="tabular-nums">
              {formatInt(run.records, lang)} / {formatInt(run.max_records, lang)}
            </span>
          )}
        </Field>
        <Field label={t.runs.columns.inputs}>
          {run.inputs_count === null ? <Missing t={t} /> : formatInt(run.inputs_count, lang)}
        </Field>
        <Field label={t.runs.columns.started}>{formatUtc(run.started_at, lang) ?? <Missing t={t} />}</Field>
        <Field label={t.runs.columns.ended}>
          {formatUtc(run.ended_at, lang) ?? <span className="italic">{t.runs.stillRunning}</span>}
        </Field>
      </dl>

      <div className="flex items-center justify-between border-t border-[var(--surface-border)] pt-2.5">
        {run.external ? <ExternalMark t={t} /> : <span />}
        <CopyButton value={run.id} label={t.runs.copyId} copiedLabel={t.runs.copied} />
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-medium uppercase tracking-wide text-[var(--text-muted)]">{label}</dt>
      <dd className="mt-0.5 truncate text-[var(--text)]">{children}</dd>
    </div>
  );
}

/**
 * Paginacion.
 *
 * Es por numero de pagina y no por cursor porque la API pagina asi (ver
 * runListSchema). Se muestra "pagina N de M" ademas de las flechas: con solo
 * flechas, quien esta en la pagina 4 de 12 no tiene forma de saber cuanto
 * falta, y este historial puede tener cientos de corridas.
 */
function Pagination({
  list,
  t,
  lang,
  pageHref,
}: {
  list: RunList;
  t: Dictionary;
  lang: Locale;
  pageHref: (page: number) => string;
}) {
  const pages = Math.max(1, list.total_pages);
  if (pages <= 1) return null;

  const current = Math.min(list.page, pages);
  // Ventana de 5 alrededor de la actual: con cientos de corridas, pintar un
  // cuadrado por pagina desborda la fila.
  const from = Math.max(1, Math.min(current - 2, pages - 4));
  const to = Math.min(pages, from + 4);
  const window: number[] = [];
  for (let p = from; p <= to; p++) window.push(p);

  return (
    <nav
      className="flex flex-wrap items-center justify-between gap-3"
      /* Nombre ESTABLE para el landmark. Antes se llamaba "Pagina 4 de 12":
         un punto de referencia cuyo nombre cambia al navegar, y ademas el
         mismo texto se repite visible dos lineas mas abajo, asi que un lector
         de pantalla lo decia dos veces. */
      aria-label={t.runs.pagination}
    >
      <p className="text-xs text-[var(--text-muted)]">
        {t.runs.pageOf.replace('{n}', String(current)).replace('{m}', String(pages))} ·{' '}
        {t.runs.countLabel.many.replace('{n}', formatInt(list.total, lang))}
      </p>

      <div className="flex items-center gap-1">
        <PageArrow href={current > 1 ? pageHref(current - 1) : null} label={t.runs.prev} dir="prev" />
        {window.map((p) => (
          <PageLink key={p} href={pageHref(p)} page={p} active={p === current} />
        ))}
        <PageArrow href={current < pages ? pageHref(current + 1) : null} label={t.runs.next} dir="next" />
      </div>
    </nav>
  );
}

function PageLink({ href, page, active }: { href: string; page: number; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs font-medium transition-colors',
        active
          ? 'bg-[var(--app-violet)] text-white'
          : 'border border-[var(--surface-border)] bg-[var(--surface-raised)] text-[var(--text)] hover:border-[var(--app-violet-ink)] hover:text-[var(--app-violet-ink)]',
      )}
    >
      {page}
    </Link>
  );
}

/**
 * Flecha de paginacion. En el borde es un <span> y no un <a> deshabilitado: un
 * link sin href sigue siendo focusable y anunciable, asi que un lector de
 * pantalla ofrece "anterior" en la pagina 1 y no pasa nada al activarlo.
 */
function PageArrow({ href, label, dir }: { href: string | null; label: string; dir: 'prev' | 'next' }) {
  const Icon = dir === 'prev' ? ChevronLeft : ChevronRight;
  const shape = 'inline-flex h-8 w-8 items-center justify-center rounded-lg border text-xs transition-colors';

  if (!href) {
    return (
      <span aria-hidden className={cn(shape, 'border-[var(--surface-border)] text-[var(--text-muted)] opacity-40')}>
        <Icon className="h-4 w-4" />
      </span>
    );
  }

  return (
    <Link
      href={href}
      aria-label={label}
      className={cn(
        shape,
        'border-[var(--surface-border)] bg-[var(--surface-raised)] text-[var(--text)] hover:border-[var(--app-violet-ink)] hover:text-[var(--app-violet-ink)]',
      )}
    >
      <Icon className="h-4 w-4" aria-hidden />
    </Link>
  );
}

function EmptyState({
  t,
  lang,
  filtered,
  fixtures,
  outOfRangeHref,
}: {
  t: Dictionary;
  lang: Locale;
  filtered: boolean;
  fixtures: boolean;
  /** Href a la pagina 1 cuando la pagina pedida se fue del final. */
  outOfRangeHref: string | null;
}) {
  // Cuatro vacios distintos porque son cuatro causas distintas, y la accion que
  // resuelve cada una tambien: volver a la pagina 1, sacar un filtro, lanzar una
  // corrida, o enterarse de que no hay API. Un solo "no hay nada" las tapa todas.
  const outOfRange = Boolean(outOfRangeHref);
  const copy = outOfRange
    ? t.runs.emptyOutOfRange
    : filtered
      ? t.runs.emptyFiltered
      : fixtures
        ? t.runs.emptyFixtures
        : t.runs.empty;
  const Icon = outOfRange || filtered ? SearchX : History;

  return (
    <div className="surface-card flex flex-col items-center gap-4 px-6 py-14 text-center shadow-sm">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--app-violet)]/10">
        <Icon className="h-7 w-7 text-[var(--app-violet-ink)]" aria-hidden />
      </span>
      <div className="max-w-md space-y-1.5">
        <h2 className="text-lg font-semibold text-[var(--text-strong)]">{copy.title}</h2>
        <p className="text-sm text-[var(--text-muted)]">{copy.body}</p>
      </div>
      {outOfRangeHref ? (
        <ButtonLink href={outOfRangeHref} variant="brand" size="md">
          {t.runs.emptyOutOfRange.cta}
        </ButtonLink>
      ) : (
        /* Al catalogo solo desde el vacio "todavia no corriste nada": con un
           filtro puesto seria un desvio, y en fixtures no hay nada que lanzar. */
        /* Al catalogo de la APP, no al publico: desde un historial vacio,
           salir a la zona publica te deja sin riel, sin saldo y con otra
           paleta. Es el mismo motivo por el que existe el detalle propio. */
        !filtered &&
        !fixtures && (
          <ButtonLink href={`/${lang}/app/scrapers`} variant="brand" size="md">
            {t.runs.empty.cta}
          </ButtonLink>
        )
      )}
    </div>
  );
}
