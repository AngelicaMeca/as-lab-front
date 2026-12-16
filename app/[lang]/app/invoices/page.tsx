import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle, Download, Info, Receipt } from 'lucide-react';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { getPurchases } from '@/lib/api/server';
import { AsLabApiError } from '@/lib/contract/errors';
import { getSession } from '@/lib/auth/session';
import type { Purchase, PurchaseList } from '@/lib/contract/billing';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import { Callout, CalloutIcon } from '@/components/ui/primitives';
import { PurchaseStatusBadge } from '@/components/app/purchase-status-badge';
import { NeedsSession } from '@/components/app/needs-session';
import { formatInt, formatUtc } from '@/lib/utils';
import { cn } from '@/lib/utils';

/**
 * Facturas (seccion 10 del brief): el historial de compras de creditos.
 *
 * La paginacion es por URL (?page=N) y no por estado de cliente, igual que el
 * historial de corridas: una factura es algo que se comparte y se vuelve a
 * mirar, y una pagina que no se puede enlazar no se puede compartir.
 */
export const metadata: Metadata = { title: 'Facturas' };

export default async function InvoicesPage({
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

  const session = await getSession();
  if (!session) {
    return (
      <div className="mx-auto w-full max-w-(--app-content) space-y-6 p-6 md:p-8">
        <Header t={t} total={null} lang={lang as Locale} pages={0} />
        <NeedsSession t={t} lang={lang as Locale} />
      </div>
    );
  }

  const raw = Array.isArray(sp.page) ? sp.page[0] : sp.page;
  const page = Math.max(1, Number.parseInt(raw ?? '1', 10) || 1);

  let list: PurchaseList;
  try {
    list = await getPurchases(session.token, page);
  } catch (err) {
    const code = err instanceof AsLabApiError ? err.code : 'UNKNOWN';
    console.error(`[invoices] no se pudieron leer las compras (${code})`);

    return (
      <div className="mx-auto w-full max-w-(--app-content) p-6 md:p-8">
        <Header t={t} total={null} lang={lang as Locale} pages={0} />
        <Callout tone="danger" className="mt-6">
          <CalloutIcon tone="danger" icon={AlertTriangle} />
          <div>
            <p className="font-semibold">{t.invoices.error}</p>
            <Link href={`/${lang}/app/invoices`} className="mt-2 inline-block text-sm font-semibold underline">
              {t.invoices.retry}
            </Link>
          </div>
        </Callout>
      </div>
    );
  }

  const totalCredits = list.data.reduce((n, p) => n + (p.credits ?? 0), 0);

  return (
    <div className="mx-auto w-full max-w-(--app-content) p-6 md:p-8">
      <Header t={t} total={totalCredits} lang={lang as Locale} pages={list.pages} />

      {list.data.length === 0 ? (
        <section className="surface-card mt-8 flex flex-col items-center gap-3 px-6 py-14 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[var(--app-violet)]/10" aria-hidden>
            <Receipt className="h-10 w-10 text-[var(--app-violet-ink)]" />
          </span>
          <p className="text-base font-medium text-[var(--text-strong)]">{t.invoices.empty}</p>
          <p className="max-w-md text-sm leading-relaxed text-[var(--text-muted)]">{t.invoices.emptyHint}</p>
        </section>
      ) : (
        <>
          {/* ── Tabla (desde md) ─────────────────────────────────────────── */}
          <div className="mt-8 hidden overflow-hidden rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-raised)] shadow-sm md:block">
            <table className="w-full border-collapse text-left">
              <thead className="bg-[var(--surface-sunken)]">
                <tr className="border-b border-[var(--surface-border)]">
                  <Th>{t.invoices.columns.date}</Th>
                  <Th>{t.invoices.columns.concept}</Th>
                  <Th>{t.invoices.columns.type}</Th>
                  <Th align="right">{t.invoices.columns.credits}</Th>
                  <Th align="right">{t.invoices.columns.amount}</Th>
                  <Th>{t.invoices.columns.status}</Th>
                  <Th>{''}</Th>
                </tr>
              </thead>
              <tbody>
                {list.data.map((p, i) => (
                  <tr
                    key={p.id}
                    className={cn(
                      'transition-colors hover:bg-[var(--app-violet)]/[0.03]',
                      i < list.data.length - 1 && 'border-b border-[var(--surface-border)]',
                    )}
                  >
                    <Td>{formatUtc(p.date, lang as Locale) ?? <Missing t={t} />}</Td>
                    <Td>{p.product_name ?? <Missing t={t} />}</Td>
                    <Td>{typeLabel(p, t)}</Td>
                    <Td align="right">
                      {p.credits === null ? (
                        <Missing t={t} />
                      ) : (
                        <span className="font-mono tabular-nums">{formatInt(p.credits, lang as Locale)}</span>
                      )}
                    </Td>
                    {/* Sin simbolo de moneda: la v1 no la manda. Ver billing.ts. */}
                    <Td align="right">
                      {p.amount === null ? (
                        <Missing t={t} />
                      ) : (
                        <span className="font-mono tabular-nums">{formatInt(p.amount, lang as Locale)}</span>
                      )}
                    </Td>
                    <Td>
                      <PurchaseStatusBadge status={p.status} t={t} />
                    </Td>
                    <Td>
                      {p.receipt_url && (
                        <a
                          href={p.receipt_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-violet-ink)]/30 bg-[var(--app-violet)]/5 px-3 py-1.5 text-xs font-semibold text-[var(--app-violet-ink)] transition-colors hover:bg-[var(--app-violet)] hover:text-white"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden />
                          PDF
                        </a>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ── Tarjetas (movil) ─────────────────────────────────────────── */}
          <div className="mt-8 space-y-4 md:hidden">
            {list.data.map((p) => (
              <article key={p.id} className="surface-card space-y-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold text-[var(--text-strong)]">{p.product_name ?? <Missing t={t} />}</p>
                  <PurchaseStatusBadge status={p.status} t={t} />
                </div>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <Field label={t.invoices.columns.date}>{formatUtc(p.date, lang as Locale) ?? <Missing t={t} />}</Field>
                  <Field label={t.invoices.columns.type}>{typeLabel(p, t)}</Field>
                  <Field label={t.invoices.columns.credits}>
                    {p.credits === null ? <Missing t={t} /> : formatInt(p.credits, lang as Locale)}
                  </Field>
                  <Field label={t.invoices.columns.amount}>
                    {p.amount === null ? <Missing t={t} /> : formatInt(p.amount, lang as Locale)}
                  </Field>
                </dl>
                {p.receipt_url && (
                  <a
                    href={p.receipt_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--app-violet-ink)] underline"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden />
                    PDF
                  </a>
                )}
              </article>
            ))}
          </div>

          {/* ── Paginacion ───────────────────────────────────────────────── */}
          {list.pages > 1 && (
            <nav className="mt-6 flex flex-wrap items-center justify-center gap-2" aria-label={t.invoices.title}>
              {Array.from({ length: list.pages }, (_, i) => i + 1).map((n) => (
                <Link
                  key={n}
                  href={`/${lang}/app/invoices?page=${n}`}
                  aria-current={n === list.page ? 'page' : undefined}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-lg text-sm font-semibold transition-colors',
                    n === list.page
                      ? 'bg-[var(--app-violet)] text-white shadow-sm'
                      : 'border border-[var(--surface-border)] text-[var(--text)] hover:border-[var(--app-violet-ink)] hover:text-[var(--app-violet-ink)]',
                  )}
                >
                  {n}
                </Link>
              ))}
            </nav>
          )}
        </>
      )}

      {/* La moneda no viaja en la v1: decirlo es mas honesto que poner "US$". */}
      <Callout tone="warning" className="mt-8">
        <CalloutIcon tone="warning" icon={Info} />
        <p className="text-sm">{t.subscription.priceProvisional}</p>
      </Callout>
    </div>
  );
}

function Header({ t, total, lang, pages }: { t: Dictionary; total: number | null; lang: Locale; pages: number }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold text-[var(--text-strong)]">{t.invoices.title}</h1>
        <p className="mt-2 text-base leading-relaxed text-[var(--text-muted)]">{t.invoices.subtitle}</p>
      </div>

      {total !== null && total > 0 && (
        <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--app-violet)]/5 px-5 py-3 text-center">
          {/*
            * El rotulo depende de si hay una pagina o varias: esta cifra suma
            * lo que vino en ESTA pagina, no la cuenta entera. La API manda
            * `total` de filas pero no el total de creditos comprados, asi que
            * decir "en total" con varias paginas seria falso.
            */}
          <p className="text-[10px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
            {pages > 1 ? t.invoices.pageLabel : t.invoices.totalLabel}
          </p>
          <p className="font-mono text-2xl font-extrabold tabular-nums text-[var(--app-violet-ink)]">
            {formatInt(total, lang)}
          </p>
          <p className="text-xs text-[var(--text-muted)]">{t.units.credits}</p>
        </div>
      )}
    </header>
  );
}

function typeLabel(p: Purchase, t: Dictionary): string {
  if (p.type === 'subscription') return t.invoices.typeSubscription;
  if (p.type === 'pack') return t.invoices.typePack;
  return t.invoices.typeUnknown;
}

function Th({ children, align = 'left' }: { children: React.ReactNode; align?: 'left' | 'right' }) {
  return (
    <th
      scope="col"
      className={cn(
        'px-6 py-3.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]',
        align === 'right' && 'text-right',
      )}
    >
      {children}
    </th>
  );
}

function Td({ children, align = 'left' }: { children: React.ReactNode; align?: 'left' | 'right' }) {
  return (
    <td className={cn('px-6 py-4 text-sm text-[var(--text)]', align === 'right' && 'text-right')}>{children}</td>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[10px] font-medium uppercase tracking-widest text-[var(--text-muted)]">{label}</dt>
      <dd className="mt-0.5 text-[var(--text)]">{children}</dd>
    </div>
  );
}

/**
 * Un dato que la API no mando. Mismo tratamiento que en runs-table: un guion
 * para el ojo y el motivo para el lector de pantalla. Clave propia y no
 * `typeUnknown`, que es el rotulo de la columna TIPO: reusarla haria que el
 * dia que alguien la traduzca a "Tipo desconocido", la columna de fechas
 * vacia diga eso.
 */
function Missing({ t }: { t: Dictionary }) {
  return (
    <>
      <span className="text-[var(--text-muted)]" aria-hidden>
        —
      </span>
      <span className="sr-only">{t.invoices.notReported}</span>
    </>
  );
}
