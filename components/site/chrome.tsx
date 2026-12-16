import Link from 'next/link';
import { AlertTriangle, CircleUser, ExternalLink, FlaskConical, LogIn, LogOut, Wallet } from 'lucide-react';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import type { Locale } from '@/lib/i18n/config';
import { BrandBar } from '@/components/brand/brand';
import { cn } from '@/lib/utils';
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
/**
 * Lo que el navbar necesita saber de la sesion: nada mas que esto.
 *
 * Es una union y no un objeto con campos opcionales para que no exista el
 * estado imposible "sesion caducada con email y saldo": cuando la sesion no
 * sirve, no hay nada que mostrar mas que el aviso y la salida.
 *
 * `expired` cubre los dos caminos por los que una sesion deja de servir, y los
 * junta porque para la persona son el mismo hecho con el mismo remedio:
 *   · el `exp` del token ya paso, o
 *   · la API devolvio 401/403 (cambio de contrasena, cuenta desactivada),
 *     que es lo UNICO que el front puede saber de esos dos casos.
 */
export type NavSession =
  | { state: 'active'; email: string; credits: number | null }
  | { state: 'expired' };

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
              href={`/${lang}/app/scrapers`}
              className="hidden text-sm text-white transition-colors hover:text-white/75 sm:inline"
            >
              {t.nav.catalog}
            </Link>

            {/* La zona app solo se ofrece con sesion ACTIVA, no con sesion
                caducada: ese link redirigiria al login, o sea que seria un
                boton que echa a quien lo toca. Es la unica puerta de entrada
                al panel desde la zona publica. */}
            {session?.state === 'active' && (
              <Link
                href={`/${lang}/app`}
                className="hidden text-sm text-white transition-colors hover:text-white/75 sm:inline"
              >
                {t.nav.dashboard}
              </Link>
            )}

            <Link
              href={`/${otherLang}`}
              className="rounded px-2 py-1 text-xs font-medium uppercase text-white/70 transition-colors hover:text-white"
              aria-label={otherLang === 'en' ? 'Switch to English' : 'Cambiar a español'}
            >
              {otherLang}
            </Link>

            {session ? (
              /* ── Con sesion: quien sos, cuanto tenes, y como salir ────────
                 DOS pills, no uno, y el reparto no es estetico:

                   · El SALDO es el dato que cambia y el que decide si podes
                     correr algo. Va en tono pleno, con el Wallet adelante (el
                     icono rotula el dato que explica, no el de al lado) y
                     NUNCA truncado.
                   · La IDENTIDAD es confirmacion, no accion. Va apagada y es
                     la que se recorta cuando falta lugar.
                   · Salir pasa a ghost. Antes tenia el mismo borde y el mismo
                     contraste que la informacion, asi que lo que mas se leia
                     como clickeable era la accion mas rara y menos
                     reversible de las tres.

                 En mobile sobrevive el SALDO y se esconde el email: con el
                 panel de cliente en T-7.3, hoy el navbar es el unico lugar
                 donde alguien puede ver su saldo, y antes desaparecia entero
                 abajo de 640px. */
              <div className="flex items-center gap-1.5 sm:gap-2">
                {session.state === 'expired' ? (
                  /* La cookie no se puede borrar al renderizar, asi que se dice
                     lo que paso y el boton de salir —que es lo que lo arregla—
                     queda al lado. Callarlo dejaria a alguien clickeando una
                     pantalla muerta: el `exp` del token todavia esta en el
                     futuro, asi que por el token el front no se enteraria. */
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-health-degraded/40 bg-health-degraded/15 px-3 py-1 text-xs font-medium text-white">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--callout-warning-icon)]" aria-hidden />
                    {t.session.expired}
                  </span>
                ) : (
                  <>
                    {/* Saldo. Visible desde 0px. */}
                    <span
                      className={cn(
                        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs',
                        session.credits === null
                          ? 'border-white/10 text-white/60'
                          : 'border-white/20 font-medium text-white',
                      )}
                    >
                      {/* El saldo desconocido lleva OTRO icono, no el mismo
                          Wallet en gris: es el estado que mas rapido hay que
                          distinguir, porque dice "no hay numero", y leerlo no
                          puede depender de notar un cambio de tono. */}
                      {session.credits === null ? (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-white/50" aria-hidden />
                      ) : (
                        <Wallet className="h-3.5 w-3.5 shrink-0 text-white/70" aria-hidden />
                      )}
                      {session.credits === null
                        ? t.session.creditsUnknown
                        : `${new Intl.NumberFormat(lang === 'es' ? 'es-AR' : 'en-US', {
                            maximumFractionDigits: 0,
                          }).format(session.credits)} ${t.units.credits}`}
                    </span>

                    {/* Identidad. Apagada, y la primera en recortarse.
                        El `aria-label` lleva el email COMPLETO: el `title` solo
                        no alcanza, porque un <span> no es focusable y sin mouse
                        no existe. */}
                    <span
                      className="hidden max-w-[11rem] items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-xs text-white/70 sm:inline-flex"
                      title={`${t.session.signedInAs} ${session.email}`}
                      aria-label={`${t.session.signedInAs} ${session.email}`}
                    >
                      <CircleUser className="h-3.5 w-3.5 shrink-0 text-white/50" aria-hidden />
                      <span className="truncate">{session.email}</span>
                    </span>
                  </>
                )}

                {/* POST, no un link GET: con GET, cualquier <img> o prefetch de
                    un tercero te cerraria la sesion sin que la toques (§6.4). */}
                <form action={logoutAction}>
                  <input type="hidden" name="lang" value={lang} />
                  <button
                    type="submit"
                    /* `aria-label` siempre: abajo de 640px el texto es
                       `display:none`, que lo saca del arbol de accesibilidad, y
                       el icono es aria-hidden. Sin esto un lector de pantalla
                       anuncia "boton" y nada mas (WCAG 4.1.2). */
                    aria-label={t.session.logout}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white"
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
                  <Link href={`/${lang}/app/scrapers`} className="text-[var(--text)] hover:text-white">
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
