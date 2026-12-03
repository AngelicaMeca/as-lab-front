import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Check, ExternalLink, Eye } from 'lucide-react';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/get-dictionary';
import { ButtonLink } from '@/components/ui/primitives';
import { LoginForm } from '@/components/auth/login-form';

/* ============================================================================
   PANTALLA DE LOGIN — EP-6
   ----------------------------------------------------------------------------
   `force-dynamic` por la §6.6: esta pantalla y cualquiera con datos de sesion
   quedan fuera de toda cache. Hoy no lee cookies, pero el dia que lo haga el
   olvido costaria servirle a alguien el saldo de otro, asi que la regla va
   escrita ahora.

   Dice TRES cosas, y ninguna es decorativa (§6.3):

     1. Que destraba la sesion. Sin esto el formulario pide credenciales sin
        decir para que.
     2. Que las cuentas las da de alta el equipo. Sin esto, quien no tiene
        cuenta queda en una pantalla sin salida y prueba contrasenas.
     3. Que el catalogo se ve sin entrar. El login no es un muro: la mitad del
        producto es publica, y esconderlo perderia a quien solo vino a mirar.
   ========================================================================= */

export const dynamic = 'force-dynamic';

/** Una pantalla de sesion no tiene nada que hacer en un indice de busqueda. */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const SITE_URL = 'https://autoscraping.com';

export default async function LoginPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  const t = getDictionary(lang as Locale);

  // Por donde se pide una cuenta es una PREGUNTA ABIERTA (§9, dueno: Francisco):
  // nadie definio todavia un canal de activacion ni una direccion de soporte.
  // Hasta que se defina, se manda al canal de contacto que SI existe y que
  // alguien lee, en vez de inventar un mail que nadie atiende.
  const requestAccountUrl = `${SITE_URL}/${lang}/book-a-meeting`;

  return (
    <div className="mx-auto max-w-5xl px-6 py-14 sm:py-20">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-16">
        {/* ── El formulario ── */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
            {t.auth.eyebrow}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--text-strong)] sm:text-4xl">
            {t.auth.title}
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--text)]">{t.auth.subtitle}</p>

          <div className="mt-8 rounded-card border border-[var(--surface-border)] bg-[var(--surface-raised)] p-6">
            <LoginForm t={t} lang={lang as Locale} />
          </div>
        </div>

        {/* ── Las tres cosas que la pantalla tiene que decir ── */}
        <aside className="space-y-8 lg:pt-20">
          <section>
            <h2 className="text-sm font-semibold text-[var(--text-strong)]">{t.auth.unlocksTitle}</h2>
            <ul className="mt-3 space-y-2">
              {t.auth.unlocks.map((item) => (
                <li key={item} className="flex gap-2.5 text-sm text-[var(--text)]">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-health-healthy" aria-hidden />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-card border border-[var(--surface-border)] bg-[var(--surface-sunken)] p-5">
            <h2 className="text-sm font-semibold text-[var(--text-strong)]">{t.auth.noAccountTitle}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{t.auth.noAccountBody}</p>
            <ButtonLink
              href={requestAccountUrl}
              variant="outline"
              size="sm"
              className="mt-4"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t.auth.noAccountCta}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </ButtonLink>
          </section>

          <section>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--text-strong)]">
              <Eye className="h-4 w-4 text-[var(--text-muted)]" aria-hidden />
              {t.auth.browseTitle}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{t.auth.browseBody}</p>
            <Link
              href={`/${lang}/scrapers`}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-strong)] underline decoration-[var(--surface-border)] underline-offset-4 hover:decoration-[var(--accent)]"
            >
              {t.auth.browseCta}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
