import { notFound } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import { isLocale, locales, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { apiMode, getBalance } from '@/lib/api/server';
import { getSession } from '@/lib/auth/session';
import { Footer, Navbar, type NavSession } from '@/components/site/chrome';

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const t = getDictionary(lang as Locale);
  const mode = apiMode();

  // ── La sesion, resuelta una vez por request ──────────────────────────────
  // El token se lee aca, en el borde, y lo que baja al navbar es solo el email
  // y el saldo. El JWT no sale de este archivo (§12.1).
  //
  // Si la consulta de saldo falla, la sesion sigue abierta con el saldo sin
  // informar: que la API de creditos este caida no es motivo para echar a
  // alguien ni para mostrarle un 0 que seria mentira.
  const session = await getSession();
  let navSession: NavSession | null = null;

  if (session) {
    let credits: number | null = null;
    try {
      credits = (await getBalance(session.token)).credits;
    } catch {
      credits = null;
    }
    navSession = { email: session.email, credits };
  }

  // Un aviso por modo, y ninguno cuando la API ya cumple el contrato. Lo que
  // se dice cambia porque lo que falta es distinto: con fixtures falta la API
  // entera; con la v1 falta el dato de salud, que es el que sostiene el
  // principio del catalogo honesto (doc §1.2).
  const notice =
    mode === 'fixtures'
      ? { label: t.provisional.label, body: t.provisional.body }
      : mode === 'backend-v1'
        ? { label: t.provisional.v1Label, body: t.provisional.v1Body }
        : null;

  return (
    /* data-zone="public" cambia las variables de superficie a la paleta oscura
       de marca (ver app/globals.css). La zona app, cuando exista, no lleva este
       atributo y hereda las superficies claras por defecto. */
    <div data-zone="public" className="min-h-screen bg-[var(--surface)] text-[var(--text)]">
      <Navbar t={t} lang={lang as Locale} session={navSession} />

      {/* Aviso honesto. Un demo que se hace pasar por producto termina en una
          decision tomada sobre datos inventados; una API a medias que se hace
          pasar por completa, igual. Desaparece solo cuando la API cumpla el
          contrato del §10.2 (AS_LAB_API_MODE=v2). */}
      {notice && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-health-degraded/30 bg-health-degraded/15 backdrop-blur-sm">
          <div className="mx-auto flex max-w-7xl items-start gap-2.5 px-6 py-2.5 text-xs text-white">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-health-degraded" aria-hidden />
            <p>
              <strong className="font-semibold">{notice.label}:</strong> {notice.body}
            </p>
          </div>
        </div>
      )}

      <main className="pt-24">{children}</main>

      <Footer t={t} lang={lang as Locale} />
    </div>
  );
}
