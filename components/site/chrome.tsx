import Link from 'next/link';
import { ExternalLink, FlaskConical, LogIn, LogOut, Wallet } from 'lucide-react';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import type { Locale } from '@/lib/i18n/config';
import { BrandBar } from '@/components/brand/brand';
import { logoutAction } from '@/lib/auth/actions';

/* ============================================================================
   CHROME DE LA ZONA PUBLICA
   ----------------------------------------------------------------------------
   Navbar pill flotante con blur, igual que autoscraping.com
   (bg-black/60 backdrop-blur-md border-white/20, rounded-full).

   AS Lab es un producto DENTRO de AUTOScraping, no una marca aparte: el logo
   dice AUTOScraping y "Lab" va como sufijo, y el footer siempre ofrece la
   vuelta al sitio principal. Si la gente no entiende que es de la misma
   empresa, el hilo de diseno no sirvio de nada.
   ========================================================================= */

const SITE_URL = 'https://autoscraping.com';

/** Lo que el navbar necesita saber de la sesion: nada mas que esto. */
export type NavSession = { email: string; credits: number | null };

export function Navbar({
  t,
  lang,
  session,
}: {
  t: Dictionary;
  lang: Locale;
  /** `null` = nadie entro. El navbar no lee cookies: le llega resuelto. */
  session: NavSession | null;
}) {
  const otherLang: Locale = lang === 'es' ? 'en' : 'es';

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
        <nav className="flex items-center justify-between gap-4 rounded-full border border-white/20 bg-black/60 px-4 py-2.5 backdrop-blur-md sm:px-6 sm:py-3">
          <Link href={`/${lang}`} className="flex items-center gap-2 text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
              <FlaskConical className="h-4 w-4" aria-hidden />
            </span>
            <span className="text-base font-bold leading-none sm:text-lg">
              AUTOScraping
              <span className="ml-1.5 rounded bg-white/15 px-1.5 py-0.5 align-middle text-[0.65rem] font-semibold uppercase tracking-wide">
                Lab
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-1 sm:gap-5">
            <Link
              href={`/${lang}/scrapers`}
              className="hidden text-sm text-white transition-colors hover:text-white/75 sm:inline"
            >
              {t.nav.catalog}
            </Link>

            <Link
              href={`/${otherLang}`}
              className="rounded px-2 py-1 text-xs font-medium uppercase text-white/70 transition-colors hover:text-white"
              aria-label={otherLang === 'en' ? 'Switch to English' : 'Cambiar a espanol'}
            >
              {otherLang}
            </Link>

            {session ? (
              /* ── Con sesion: quien sos, cuanto tenes, y como salir ──
                 El saldo va con su unidad al lado y no como un numero suelto:
                 "40" no dice nada, "40 creditos" si. Cuando la v1 no lo
                 informa se dice eso, en vez de mostrar un 0 que seria falso.
                 Y el icono acompana al texto, porque el color nunca es el
                 unico portador de informacion (RNF-USA-02). */
              <div className="flex items-center gap-2 sm:gap-3">
                <span
                  className="hidden max-w-[14rem] items-center gap-1.5 truncate rounded-full border border-white/20 px-3 py-1 text-xs text-white sm:inline-flex"
                  title={`${t.session.signedInAs} ${session.email}`}
                >
                  <Wallet className="h-3.5 w-3.5 shrink-0 text-white/70" aria-hidden />
                  <span className="truncate">{session.email}</span>
                  <span className="shrink-0 text-white/50" aria-hidden>
                    ·
                  </span>
                  <span className="shrink-0 font-medium">
                    {session.credits === null
                      ? t.session.creditsUnknown
                      : `${new Intl.NumberFormat(lang === 'es' ? 'es-AR' : 'en-US', {
                          maximumFractionDigits: 0,
                        }).format(session.credits)} ${t.units.credits}`}
                  </span>
                </span>

                {/* POST, no un link GET: con GET, cualquier <img> o prefetch de
                    un tercero te cerraria la sesion sin que la toques (§6.4). */}
                <form action={logoutAction}>
                  <input type="hidden" name="lang" value={lang} />
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 px-3.5 text-sm font-medium text-white transition-colors hover:bg-white/10"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden />
                    <span className="hidden sm:inline">{t.session.logout}</span>
                  </button>
                </form>
              </div>
            ) : (
              /* Sin sesion el CTA es ENTRAR, no "crear cuenta": el registro no
                 esta abierto (§4). Un boton que ofrece crear una cuenta que
                 despues no se puede usar genera soporte, no clientes. */
              <Link
                href={`/${lang}/login`}
                className="brand-tile inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-white transition-[filter] hover:brightness-110"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden />
                {t.nav.login}
              </Link>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

export function Footer({ t, lang }: { t: Dictionary; lang: Locale }) {
  return (
    <footer className="relative mt-20 border-t border-white/10 bg-[var(--surface-sunken)]">
      <BrandBar className="absolute left-0 top-0" />

      <div className="mx-auto max-w-7xl px-6 py-12">
        <div className="flex flex-col gap-8 sm:flex-row sm:justify-between">
          <div className="max-w-xs">
            <p className="text-base font-bold text-white">
              AUTOScraping
              <span className="ml-1.5 rounded bg-white/15 px-1.5 py-0.5 align-middle text-[0.65rem] font-semibold uppercase tracking-wide">
                Lab
              </span>
            </p>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              {lang === 'es'
                ? 'Scrapers a demanda, con salud verificada y cobro por registro obtenido.'
                : 'On-demand scrapers with verified health, charged per record returned.'}
            </p>
          </div>

          <nav className="flex gap-12">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                {t.footer.product}
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link href={`/${lang}/scrapers`} className="text-[var(--text)] hover:text-white">
                    {t.nav.catalog}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                {t.footer.company}
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <a
                    href={SITE_URL}
                    className="inline-flex items-center gap-1.5 text-[var(--text)] hover:text-white"
                  >
                    {t.footer.backToSite}
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                </li>
              </ul>
            </div>
          </nav>
        </div>

        <p className="mt-10 border-t border-white/10 pt-6 text-xs text-[var(--text-muted)]">
          © {new Date().getFullYear()} AUTOScraping. {t.footer.rights}
        </p>
      </div>
    </footer>
  );
}
