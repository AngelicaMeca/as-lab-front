import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AlertTriangle, History, Info } from 'lucide-react';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { getRunHistory, runHistoryFilterableStatuses, usingFixtures, RUNS_PER_PAGE } from '@/lib/api/server';
import { runStatusSchema, type RunList, type RunStatus } from '@/lib/contract/runs';
import { AsLabApiError, ERR } from '@/lib/contract/errors';
import { getSession } from '@/lib/auth/session';
import { Callout, CalloutIcon } from '@/components/ui/primitives';
import { RunsTable } from '@/components/app/runs-table';
import { RunsToolbar } from '@/components/app/runs-toolbar';
import { NeedsSession } from '@/components/app/needs-session';

export const metadata: Metadata = { title: 'Historial de corridas' };

export default async function RunsPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const t = getDictionary(lang as Locale);
  const sp = await searchParams;

  // El layout ya no exige sesion (el login no entra en esta parte todavia).
  // Sin token no hay historial que pedir: la v1 lo devuelve por usuario.
  const session = await getSession();
  if (!session) {
    return (
      <div className="mx-auto w-full max-w-(--app-content) space-y-6 p-6 md:p-8">
        <header>
          <h1 className="text-3xl font-extrabold text-[var(--text-strong)]">{t.runs.title}</h1>
          <p className="mt-2 text-base leading-relaxed text-[var(--text-muted)]">{t.runs.subtitle}</p>
        </header>
        <NeedsSession t={t} lang={lang as Locale} />
      </div>
    );
  }

  const q = first(sp.q)?.trim() ?? '';
  const rawStatus = first(sp.status) ?? '';
  // Un estado que no existe en el contrato se ignora en vez de romper la
  // pantalla: la URL la escribe cualquiera.
  const parsedStatus = runStatusSchema.safeParse(rawStatus);
  const status: RunStatus | '' = parsedStatus.success ? parsedStatus.data : '';
  const page = toPage(first(sp.page));

  const statuses = runHistoryFilterableStatuses();
  const hasFilters = Boolean(q) || Boolean(status);

  let list: RunList | null = null;
  let error: string | null = null;

  try {
    list = await getRunHistory(session.token, {
      page,
      perPage: RUNS_PER_PAGE,
      q: q || undefined,
      status: status || undefined,
    });
  } catch (err) {
    // Una sesion rechazada ya no echa a nadie: se informa como cualquier otro
    // fallo de lectura, con el motivo que dio la API.

    // El historial que falla NO se muestra como "no hay corridas": alguien
    // podria concluir que perdio sus datos. Se dice que no se pudo leer, con
    // el motivo que la API dio.
    error = err instanceof AsLabApiError ? err.humanMessage(lang as Locale) : t.runs.loadError;
    console.error('[runs] no se pudo leer el historial', err);
  }

  /** Mantiene los filtros al cambiar de pagina. */
  function pageHref(target: number): string {
    const search = new URLSearchParams();
    if (q) search.set('q', q);
    if (status) search.set('status', status);
    if (target > 1) search.set('page', String(target));
    const qs = search.toString();
    return qs ? `/${lang}/app/runs?${qs}` : `/${lang}/app/runs`;
  }

  return (
    <div className="mx-auto w-full max-w-(--app-content) space-y-6 p-6 md:p-8">
      <header className="space-y-1.5">
        <h1 className="flex items-center gap-3 text-3xl font-extrabold text-[var(--text-strong)]">
          <History className="h-7 w-7 shrink-0 text-[var(--app-violet-ink)]" aria-hidden />
          {t.runs.title}
        </h1>
        <p className="text-sm text-[var(--text-muted)]">{t.runs.subtitle}</p>
      </header>

      <RunsToolbar t={t} lang={lang as Locale} q={q} status={status} statuses={statuses} hasFilters={hasFilters} />

      {error ? (
        <Callout tone="danger">
          <CalloutIcon tone="danger" icon={AlertTriangle} />
          <div>
            <p className="font-semibold">{t.runs.loadError}</p>
            <p className="mt-0.5 text-[var(--text)]">{error}</p>
          </div>
        </Callout>
      ) : (
        list && (
          <RunsTable
            list={list}
            t={t}
            lang={lang as Locale}
            filtered={hasFilters}
            fixtures={usingFixtures()}
            pageHref={pageHref}
          />
        )
      )}

      {/* Lo que esta tabla NO puede mostrar, dicho donde se nota la falta.
          Va al pie y en tono bajo porque es informacion para quien se pregunta
          "¿y la tasa de exito?", no un aviso de error. */}
      {list && list.items.length > 0 && (
        <Callout tone="info" className="text-xs">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden />
          <div className="space-y-1">
            <p>{t.runs.noSlugNote}</p>
            <p>{t.runs.missingColumnsNote}</p>
          </div>
        </Callout>
      )}
    </div>
  );
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** `?page=0`, `?page=-3` y `?page=hola` caen en 1 en vez de romper la query. */
function toPage(raw: string | undefined): number {
  const n = Number.parseInt(raw ?? '1', 10);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}
