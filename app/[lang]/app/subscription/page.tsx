import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AlertTriangle, ExternalLink, Info, Star, Zap } from 'lucide-react';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { getBalance, getBillingPortalUrl, getCreditPacks } from '@/lib/api/server';
import { AsLabApiError } from '@/lib/contract/errors';
import { getSession } from '@/lib/auth/session';
import type { CreditPack } from '@/lib/contract/billing';
import { Badge, Button, ButtonLink, Callout, CalloutIcon } from '@/components/ui/primitives';
import { NeedsSession } from '@/components/app/needs-session';
import { formatInt } from '@/lib/utils';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';

/**
 * Suscripcion y creditos (seccion 9 del brief).
 *
 * La tarjeta de saldo decorada NO se repite aca: ya es la pieza principal del
 * resumen, y dos copias del mismo gradiente en dos pantallas del mismo riel
 * compiten entre si. Aca manda el PLAN, que es lo que esta pantalla sirve
 * para cambiar; el saldo viene al lado, sobrio.
 */
export const metadata: Metadata = { title: 'Suscripción y créditos' };

export default async function SubscriptionPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const t = getDictionary(lang as Locale);

  const session = await getSession();
  if (!session) {
    return (
      <div className="mx-auto w-full max-w-(--app-content) space-y-6 p-6 md:p-8">
        <header>
          <h1 className="text-3xl font-extrabold text-[var(--text-strong)]">{t.subscription.title}</h1>
          <p className="mt-2 text-base leading-relaxed text-[var(--text-muted)]">{t.subscription.subtitle}</p>
        </header>
        <NeedsSession t={t} lang={lang as Locale} />
      </div>
    );
  }

  // Las tres lecturas son independientes: que los packs fallen no tiene por
  // que dejar la pantalla sin plan ni saldo.
  const [balance, packs, portalUrl] = await Promise.all([
    getBalance(session.token).catch(() => ({ credits: null, plan: null })),
    // `null` = fallo, `[]` = la API dijo que no hay. No son lo mismo y la
    // pantalla no los puede mostrar igual: decir "no hay packs" cuando la
    // llamada se cayo invita a concluir que se dieron de baja.
    getCreditPacks(session.token).catch((err: unknown) => {
      const code = err instanceof AsLabApiError ? err.code : 'UNKNOWN';
      console.error(`[subscription] no se pudieron leer los packs (${code})`);
      return null;
    }),
    getBillingPortalUrl(session.token),
  ]);

  return (
    <div className="mx-auto w-full max-w-(--app-content) space-y-8 p-6 md:p-8">
      <header>
        <h1 className="text-3xl font-extrabold text-[var(--text-strong)]">{t.subscription.title}</h1>
        <p className="mt-2 text-base leading-relaxed text-[var(--text-muted)]">{t.subscription.subtitle}</p>
      </header>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* ── Plan activo ──────────────────────────────────────────────────── */}
        <section className="surface-card flex flex-col gap-4 p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--app-violet)]/10" aria-hidden>
              <Star className="h-5 w-5 text-[var(--app-violet-ink)]" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
                {t.subscription.planTitle}
              </p>
              <p className="mt-1 truncate text-xl font-bold text-[var(--text-strong)]">
                {balance.plan ?? t.subscription.planNone}
              </p>
            </div>
          </div>

          {!balance.plan && <p className="text-sm text-[var(--text-muted)]">{t.subscription.planNoneHelp}</p>}

          {portalUrl && (
            <ButtonLink
              href={portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              variant="outline"
              className="mt-auto gap-2 border-2 border-[var(--app-violet-ink)] font-semibold text-[var(--app-violet-ink)]"
            >
              {t.subscription.manage}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </ButtonLink>
          )}
          {portalUrl && <p className="text-xs text-[var(--text-muted)]">{t.subscription.manageHelp}</p>}
        </section>

        {/* ── Saldo, sobrio ────────────────────────────────────────────────── */}
        <section className="surface-card flex flex-col gap-3 p-6">
          <p className="text-[10px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
            {t.overview.creditsTitle}
          </p>
          <p className="flex items-baseline gap-2">
            {balance.credits === null ? (
              <span className="text-xl font-bold text-[var(--text-muted)]">{t.app.creditsUnknown}</span>
            ) : (
              <>
                <span className="font-numeric text-2xl font-extrabold tabular-nums text-[var(--text-strong)]">
                  {formatInt(balance.credits, lang as Locale)}
                </span>
                <span className="text-sm font-semibold text-[var(--text-muted)]">{t.units.credits}</span>
              </>
            )}
          </p>
          <p className="text-sm leading-relaxed text-[var(--text-muted)]">
            {balance.credits === null ? t.overview.creditsUnknownHelp : t.overview.creditsHelp}
          </p>
        </section>
      </div>

      {/* ── Packs ──────────────────────────────────────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[var(--text-strong)]">{t.subscription.packsTitle}</h2>

        {packs === null ? (
          <Callout tone="danger">
            <CalloutIcon tone="danger" icon={AlertTriangle} />
            <p className="text-sm">{t.subscription.packsError}</p>
          </Callout>
        ) : packs.length === 0 ? (
          <p className="surface-card px-6 py-10 text-center text-sm text-[var(--text-muted)]">
            {t.subscription.packsEmpty}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {packs.map((pack) => (
              <PackCard key={pack.name} pack={pack} t={t} lang={lang as Locale} />
            ))}
          </div>
        )}

        {/*
         * El precio sin moneda no es un descuido: la v1 no manda la moneda.
         * Ver la cabecera de lib/contract/billing.ts. Y cuanto vale un credito
         * en dolares sigue siendo la Q2.
         */}
        <Callout tone="warning">
          <CalloutIcon tone="warning" icon={Info} />
          <p className="text-sm">{t.subscription.priceProvisional}</p>
        </Callout>
      </section>
    </div>
  );
}

/**
 * Tarjeta de pack.
 *
 * El boton de compra esta DESHABILITADO y lo dice. El backend ya expone
 * `create-checkout-session`, pero sin la pantalla de pago un boton que parece
 * comprar y no compra es peor que uno que avisa. Mismo criterio que
 * `createRun`: lo que no se puede hacer falla diciendolo.
 */
function PackCard({ pack, t, lang }: { pack: CreditPack; t: Dictionary; lang: Locale }) {
  return (
    <article className="surface-card flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold text-[var(--text-strong)]">{pack.name}</h3>
        <Zap className="h-4 w-4 shrink-0 text-[var(--app-violet-ink)]" aria-hidden />
      </div>

      <p className="flex items-baseline gap-2">
        <span className="font-numeric text-2xl font-extrabold tabular-nums text-[var(--text-strong)]">
          {formatInt(pack.credits, lang)}
        </span>
        <span className="text-sm font-medium text-[var(--text-muted)]">{t.subscription.packCredits}</span>
      </p>

      <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--text-muted)]">
        {pack.price !== null && (
          /* Sin simbolo de moneda: la API no la manda. Ver billing.ts. */
          <span className="font-numeric tabular-nums">{formatInt(pack.price, lang)}</span>
        )}
        {pack.duration_days !== null && <Badge>{pack.duration_days} d</Badge>}
      </div>

      <div className="mt-auto space-y-2">
        <Button type="button" variant="outline" disabled className="w-full font-semibold">
          {t.subscription.buy}
        </Button>
        <p className="text-xs leading-relaxed text-[var(--text-muted)]">{t.subscription.unavailable}</p>
      </div>
    </article>
  );
}
