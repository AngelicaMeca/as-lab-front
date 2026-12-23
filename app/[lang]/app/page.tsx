import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle, ArrowRight, Grid3x3, Star, Wallet } from 'lucide-react';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { getBalance, getRunHistory, usingFixtures } from '@/lib/api/server';
import type { RunList } from '@/lib/contract/runs';
import { AsLabApiError, ERR } from '@/lib/contract/errors';
import { getSession } from '@/lib/auth/session';
import { ButtonLink, Callout, CalloutIcon } from '@/components/ui/primitives';
import { RunStatusBadge } from '@/components/app/run-status-badge';
import { NeedsSession } from '@/components/app/needs-session';
import { formatInt, formatUtc } from '@/lib/utils';

export const metadata: Metadata = { title: 'Resumen' };

/** Cuantas corridas recientes entran en el resumen. */
const RECENT = 5;

export default async function OverviewPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const t = getDictionary(lang as Locale);
  // Sin sesion la pantalla se renderiza igual y dice que necesita cuenta: el
  // saldo y las corridas los pide la v1 con JWT. Antes aca se redirigia.
  const session = await getSession();
  if (!session) {
    return (
      <div className="mx-auto w-full max-w-(--app-content) space-y-6 p-6 md:p-8">
        <header>
          <h1 className="text-3xl font-extrabold text-[var(--text-strong)]">{t.overview.title}</h1>
          <p className="mt-2 text-base leading-relaxed text-[var(--text-muted)]">{t.overview.subtitle}</p>
        </header>
        <NeedsSession t={t} lang={lang as Locale} />

        {/* El catalogo SI se puede recorrer sin cuenta, asi que la pantalla no
            queda en un callejon: se ofrece lo que si funciona. */}
        <div className="surface-card flex flex-col gap-4 p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--app-violet)]/10">
              <Grid3x3 className="h-5 w-5 text-[var(--app-violet-ink)]" aria-hidden />
            </span>
            <div>
              <h2 className="font-semibold text-[var(--text-strong)]">{t.overview.browseTitle}</h2>
              <p className="mt-0.5 text-sm text-[var(--text-muted)]">{t.overview.browseBody}</p>
            </div>
          </div>
          <ButtonLink href={`/${lang}/app/scrapers`} variant="brand" size="md" className="shrink-0">
            {t.overview.browseCta}
          </ButtonLink>
        </div>
      </div>
    );
  }

  // `getBalance` esta memoizada por request, asi que esta llamada no repite la
  // que ya hizo el layout para el riel (ver lib/api/server.ts).
  const [balance, recent] = await Promise.all([
    getBalance(session.token).catch(() => ({ credits: null, plan: null })),
    loadRecent(session.token),
  ]);

  return (
    <div className="mx-auto w-full max-w-(--app-content) space-y-8 p-6 md:p-8">
      <header className="space-y-1.5">
        <h1 className="text-3xl font-extrabold text-[var(--text-strong)]">{t.overview.title}</h1>
        <p className="text-sm text-[var(--text-muted)]">{t.overview.subtitle}</p>
      </header>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <CreditsCard t={t} lang={lang as Locale} credits={balance.credits} />
        <PlanCard t={t} plan={balance.plan} />
      </div>

      <RecentRuns t={t} lang={lang as Locale} recent={recent} />

      {/* Atajo al catalogo. La zona app no tiene su propio catalogo: el publico
          ya existe, es el mismo dato, y tener dos listados del mismo catalogo
          seria tener dos lugares donde arreglar el mismo filtro. */}
      <div className="surface-card flex flex-col gap-4 p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--app-violet)]/10">
            <Grid3x3 className="h-5 w-5 text-[var(--app-violet-ink)]" aria-hidden />
          </span>
          <div>
            <h2 className="font-semibold text-[var(--text-strong)]">{t.overview.browseTitle}</h2>
            <p className="mt-0.5 text-sm text-[var(--text-muted)]">{t.overview.browseBody}</p>
          </div>
        </div>
        <ButtonLink href={`/${lang}/app/scrapers`} variant="brand" size="md" className="shrink-0">
          {t.overview.browseCta}
        </ButtonLink>
      </div>
    </div>
  );
}

/**
 * Las corridas recientes del resumen.
 *
 * Devuelve `null` si falla, y la seccion se omite entera: una tarjeta de
 * resumen que dice "no hay corridas" cuando en realidad la consulta fallo
 * invita a concluir que se perdieron. El historial completo, que es donde
 * alguien va a mirar en serio, SI muestra el error con su motivo.
 */
async function loadRecent(token: string): Promise<RunList | null> {
  try {
    return await getRunHistory(token, { page: 1, perPage: RECENT });
  } catch (err) {
    if (err instanceof AsLabApiError && err.code === ERR.SESSION_REJECTED) throw err;
    console.error('[overview] no se pudieron leer las corridas recientes', err);
    return null;
  }
}

/**
 * Tarjeta de saldo.
 *
 * Es la unica pieza decorada de la zona app, y es a proposito: el brief la
 * define como la mas llamativa del dashboard, y el saldo es el dato que
 * decide si una corrida se puede lanzar. Todo lo demas de esta zona queda
 * sobrio. Los circulos son decorativos: aria-hidden y pointer-events-none,
 * o le robarian el click a la tarjeta.
 *
 * El acabado es holografico, de tarjeta fisica iridiscente. Lo que lo
 * sostiene vive en `--app-gradient-credits` (globals.css), junto con la
 * cuenta de contraste que ata la pureza del color, el destello y la opacidad
 * de estos dos circulos: los tres se suman sobre el mismo punto, asi que
 * tocar uno solo, sin mirar los otros, deja el texto por debajo del minimo.
 */
function CreditsCard({ t, lang, credits }: { t: Dictionaryish; lang: Locale; credits: number | null }) {
  const unknown = credits === null;

  return (
    <section className="app-credits-surface relative overflow-hidden rounded-2xl p-6 text-white shadow-lg">
      {/* Circulos decorativos. Al 6% y NO al 10%: se apilan sobre el punto mas
          claro del holografico y, al 10%, el texto chico de la tarjeta caia a
          3,9:1. Ver la nota de `--app-gradient-credits` en globals.css. */}
      <span aria-hidden className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full bg-white/[0.06]" />
      <span aria-hidden className="pointer-events-none absolute -bottom-6 -left-6 h-32 w-32 rounded-full bg-white/[0.06]" />

      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[10px] font-medium uppercase tracking-widest text-white">
            {t.overview.creditsTitle}
          </h2>
          <p className="mt-2 flex items-baseline gap-2 text-4xl font-extrabold">
            {unknown ? (
              /* El saldo desconocido NO se pinta como un cero gigante: un 0 es
                 un numero, y diria que la cuenta no tiene plata cuando lo que
                 pasa es que la API no contesto. */
              <span className="text-xl font-bold text-white">{t.app.creditsUnknown}</span>
            ) : (
              <>
                {/* Chivo y tabular: la familia de los numeros, y este es EL
                    numero de la tarjeta. */}
                <span className="font-numeric tabular-nums">{formatInt(credits, lang)}</span>
                <span className="text-sm font-semibold text-white">{t.units.credits}</span>
              </>
            )}
          </p>
          <p className="mt-3 max-w-sm text-xs leading-relaxed text-white">
            {unknown ? t.overview.creditsUnknownHelp : t.overview.creditsHelp}
          </p>
        </div>

        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/20">
          {unknown ? (
            <AlertTriangle className="h-5 w-5" aria-hidden />
          ) : (
            <Wallet className="h-5 w-5" aria-hidden />
          )}
        </span>
      </div>
    </section>
  );
}

/**
 * Tarjeta de plan.
 *
 * El plan se muestra como el texto que manda la API y NADA mas: ni badge de
 * "activo", ni features, ni precio. La API devuelve un nombre de plan suelto,
 * asi que cualquier estado o beneficio que pintaramos al lado seria inventado,
 * y los planes y precios son justo la pregunta abierta Q2 (dueno: Francisco).
 */
function PlanCard({ t, plan }: { t: Dictionaryish; plan: string | null }) {
  return (
    <section className="surface-card flex flex-col gap-4 p-6 shadow-sm">
      <div className="flex items-start gap-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--app-violet)]/10">
          <Star className="h-5 w-5 text-[var(--app-violet-ink)]" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-[10px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
            {t.overview.planTitle}
          </h2>
          <p className="mt-1 truncate text-xl font-bold text-[var(--text-strong)]">
            {plan ?? t.app.planUnknown}
          </p>
        </div>
      </div>

      {!plan && <p className="text-sm text-[var(--text-muted)]">{t.overview.planUnknownHelp}</p>}

      <Callout tone="warning" className="mt-auto text-xs">
        <CalloutIcon tone="warning" icon={AlertTriangle} />
        <p>{t.overview.planProvisional}</p>
      </Callout>
    </section>
  );
}

function RecentRuns({ t, lang, recent }: { t: Dictionaryish; lang: Locale; recent: RunList | null }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold text-[var(--text-strong)]">{t.overview.lastRuns}</h2>
        <Link
          href={`/${lang}/app/runs`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--app-violet-ink)] hover:underline"
        >
          {t.overview.seeAllRuns}
          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
        </Link>
      </div>

      {/* El fallo de lectura se dice, y la seccion NO se esconde entera: el link
          "ver el historial completo" vive aca adentro, asi que ocultarla dejaba
          al resumen sin ninguna salida al historial salvo el riel. Mostrar "no
          hay corridas" seria peor —invita a creer que se perdieron—, por eso es
          un aviso con el motivo y no un vacio. */}
      {!recent ? (
        <Callout tone="danger">
          <CalloutIcon tone="danger" icon={AlertTriangle} />
          <p>{t.runs.loadError}</p>
        </Callout>
      ) : recent.items.length === 0 ? (
        <div className="surface-card p-6 text-sm text-[var(--text-muted)] shadow-sm">
          {usingFixtures() ? t.runs.emptyFixtures.body : t.runs.empty.body}
        </div>
      ) : (
        <ul className="surface-card divide-y divide-[var(--surface-border)] overflow-hidden shadow-sm">
          {recent.items.map((run) => (
            <li key={run.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <div className="min-w-0">
                <p className="truncate font-medium text-[var(--text-strong)]">{run.scraper_name}</p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {formatUtc(run.started_at, lang) ?? '—'}
                  {run.records !== null && ` · ${formatInt(run.records, lang)} ${t.runs.columns.records.toLowerCase()}`}
                </p>
              </div>
              <RunStatusBadge status={run.status} t={t} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Alias local: el diccionario completo, sin repetir el import en cada firma. */
type Dictionaryish = ReturnType<typeof getDictionary>;
