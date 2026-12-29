import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CircleUser,
  ExternalLink,
  Facebook,
  Github,
  GraduationCap,
  Instagram,
  Linkedin,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Wallet,
  Youtube,
} from 'lucide-react';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import type { Locale } from '@/lib/i18n/config';
import { cn } from '@/lib/utils';
import { logoutAction } from '@/lib/auth/actions';
import { SiteMenus } from '@/components/site/site-menus';
import { SiteMobileMenu } from '@/components/site/site-mobile-menu';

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
  /* El selector EN/ES salio del navbar por pedido. Las rutas `/en` y `/es`
     siguen existiendo y funcionando: lo que se fue es la unica forma de
     cambiar de idioma DESDE la interfaz. Hoy solo se llega escribiendo la
     URL. Esto toca la Q16 del doc (idiomas del sitio, duena: Angelica): si
     la respuesta es que el sitio es bilingue, hay que devolver un selector
     en algun lado. */

  /* CUANTO ENTRA EN LA PILDORA, Y POR QUE ESTO SE REESCRIBIO.
     ----------------------------------------------------------------------
     El QA del 29/12/2026 reporto el navbar desbordando con sesion (TC-UI-01)
     y sin hamburguesa en mobile (TC-UI-02). Un primer intento movio los
     enlaces del sitio de `lg` a `xl` y escondio el email, y MEDIDO con un
     navegador seguia roto: "Salir" quedaba 56px afuera de la pildora en todo
     escritorio >=1280, y la hamburguesa caia fuera de pantalla a 375.

     El error de aquel calculo: la pildora tiene DOS capas de `px-6` —este
     `div` y el `nav` de adentro—, o sea 96px de padding, no 48. Con
     `max-w-7xl` eso deja 1184px de interior, no 1232. Y el interior NO crece
     con la pantalla, porque el ancho esta capado.

     La regla que lo arregla de verdad, y que hace imposible el desborde:

       · CON SESION los enlaces del sitio NO van en la barra en ningun ancho.
         Se quedan en el menu compacto. La barra es del producto: logo, saldo,
         Mi panel, email, Salir. Medido, eso pide ~840px contra 1184.
       · SIN SESION entran recien en `xl`. Estaban en `lg` y entre 1024 y
         1119px "Entrar" quedaba cortado por el borde de la pantalla: la barra
         sin sesion pide 1120px de viewport. 1024 es un iPad apaisado.
       · Lo que no entra en un telefono (Mi panel, email, Salir) baja al menu
         compacto, que es ademas la unica forma de que se pueda CERRAR SESION
         desde un telefono: antes "Salir" se dibujaba 111px fuera de pantalla.

     Cada enlace esta siempre exactamente en un lado, nunca en los dos. */
  const conSesion = session !== null;
  const enlaceSitio =
    'hidden items-center gap-1.5 whitespace-nowrap text-sm text-white transition-colors hover:text-white/75 xl:inline-flex';
  const ctaReunion =
    'brand-tile hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm font-medium text-white transition-[filter] hover:brightness-110 xl:inline-flex';

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6">
        <nav className="flex items-center justify-between gap-3 rounded-full border border-white/20 bg-black/60 px-4 py-2.5 backdrop-blur-md sm:gap-4 sm:px-6 sm:py-3">
          {/* El `aria-label` es obligatorio ahora: abajo de `sm` el texto de
              al lado es `display:none` y la imagen es `aria-hidden`, asi que
              sin esto el enlace a la home se anuncia como "enlace" y nada
              mas (WCAG 2.4.4). */}
          <Link
            href={`/${lang}`}
            aria-label="AUTOScraping Lab"
            className="flex min-w-0 shrink items-center gap-2 text-white"
          >
            {/* La marca real de autoscraping.com (public/logo.png, bajada del
                sitio el 17/12/2026 con permiso). Reemplaza al matraz, que era
                un sustituto.

                `aria-hidden` y `alt=""`: es decorativa, el nombre lo dice el
                texto de al lado. Anunciarla seria decir "AUTOScraping" dos
                veces a un lector de pantalla.

                `h-11` y no menos: el isotipo es una grilla de medio centenar
                de celdas y, medido, por debajo de 44px de alto se funden en
                manchas. Aca entra holgado, el navbar tiene ancho de sobra. */}
            <Image
              src="/logo.png"
              alt=""
              width={389}
              height={194}
              priority
              /* `shrink-0` SOLO en la imagen: el `h-11` esta medido (abajo de
                 44px la grilla del isotipo se funde en manchas), asi que lo
                 que cede es el texto, no ella. */
              className="h-11 w-auto shrink-0"
              aria-hidden
            />
            {/* El nombre se va abajo de `sm`. En un telefono con sesion el
                presupuesto entero son ~350px y el saldo no se puede recortar:
                es el dato que decide si podes correr algo. */}
            <span className="hidden truncate text-base font-bold leading-none sm:inline sm:text-lg">
              AUTOScraping
              <span className="ml-1.5 rounded bg-white/15 px-1.5 py-0.5 align-middle text-[0.65rem] font-semibold uppercase tracking-wide">
                Lab
              </span>
            </span>
          </Link>

          <div className="flex min-w-0 items-center gap-1 sm:gap-3 lg:gap-5">
            {/* Aca iba "Catalogo", el unico item propio en una barra de
                enlaces al sitio comercial. Se saco a pedido. El catalogo
                sigue teniendo tres puertas: el CTA del hero, el enlace de
                "Listos para correr" y el item del pie, mas abajo en este
                mismo archivo. */}

            {/* ── Navegacion del sitio oficial ──────────────────────────
                Solo SIN sesion, y recien en `xl`. Con sesion estos cinco
                enlaces viven enteros en el menu compacto: es lo que libera
                los ~650px que hacian desbordar la pildora. Ver el bloque de
                arriba. */}
            {!conSesion && (
              <>
                {/* Los dos desplegables. Son cliente porque necesitan estado;
                    ver components/site/site-menus.tsx. */}
                <SiteMenus sitio={SITE_URL} lang={lang} textos={t.nav} />

                <a href={`${SITE_URL}/${lang}/academy`} className={enlaceSitio}>
                  <GraduationCap className="h-4 w-4 shrink-0" aria-hidden />
                  Academy
                </a>

                <a href={`${SITE_URL}/${lang}/about`} className={enlaceSitio}>
                  <Building2 className="h-4 w-4 shrink-0" aria-hidden />
                  {t.nav.company}
                </a>

                <a href={`${SITE_URL}/${lang}/book-a-meeting`} className={ctaReunion}>
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {t.nav.bookMeeting}
                </a>
              </>
            )}

            {/* La zona app solo se ofrece con sesion ACTIVA, no con sesion
                caducada: ese link redirigiria al login, o sea que seria un
                boton que echa a quien lo toca. Es la unica puerta de entrada
                al panel desde la zona publica. */}
            {session?.state === 'active' && (
              <Link
                href={`/${lang}/app`}
                /* `whitespace-nowrap`: "Mi panel" son dos palabras y sin
                   esto se partia en dos lineas, estirando la pildora a lo
                   alto (TC-UI-01). `md` y no `sm`: a 640px con el saldo al
                   lado ya no entra. Abajo de `md` esta en el menu compacto. */
                className="hidden shrink-0 whitespace-nowrap text-sm text-white transition-colors hover:text-white/75 md:inline"
              >
                {t.nav.dashboard}
              </Link>
            )}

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
              <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                {session.state === 'expired' ? (
                  /* La cookie no se puede borrar al renderizar, asi que se dice
                     lo que paso y el boton de salir —que es lo que lo arregla—
                     queda al lado. Callarlo dejaria a alguien clickeando una
                     pantalla muerta: el `exp` del token todavia esta en el
                     futuro, asi que por el token el front no se enteraria. */
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-pink/40 bg-brand-pink/15 px-3 py-1 text-xs font-medium text-white">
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
                      /* `min-w-0` ademas del `max-w`: sin el, `truncate` no
                         recorta nada dentro de un flex.

                         `xl` y no `sm`: medido, entre 640 y ~860px esta
                         pildora mide 22-38px y muestra CERO caracteres —un
                         circulito con un icono de persona y nada mas—. Ahora
                         que los enlaces del sitio no estan en la barra con
                         sesion, en `xl` sobra lugar y se ve entera. Abajo de
                         `md` el email esta en el menu compacto. */
                      className="hidden min-w-0 max-w-[11rem] items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-xs text-white/70 xl:inline-flex"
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
                    /* `md:inline-flex`: en un telefono esto se dibujaba 111px
                       FUERA DE PANTALLA, asi que no se podia cerrar sesion.
                       Abajo de `md` vive en el menu compacto, donde se llega
                       siempre. */
                    className="hidden h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white md:inline-flex"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden />
                    <span>{t.session.logout}</span>
                  </button>
                </form>
              </div>
            ) : (
              /* Sin sesion el CTA es ENTRAR, no "crear cuenta": el registro no
                 esta abierto (§4). Un boton que ofrece crear una cuenta que
                 despues no se puede usar genera soporte, no clientes. */
              <Link
                href={`/${lang}/login`}
                /* El "Secondary" de la referencia Clear Glass: vidrio
                   transparente con bisel, no un borde claro. */
                className="glass-clear glass-edge inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-white transition-colors"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden />
                {t.nav.login}
              </Link>
            )}

            {/* La hamburguesa va ULTIMA y es el espejo exacto de los enlaces
                de arriba: aparece justo donde ellos se esconden, asi que la
                navegacion del sitio esta siempre en uno de los dos lados y
                nunca duplicada en pantalla. CON sesion esta en todos los
                anchos, porque ahi vive la navegacion del sitio entera. */}
            <SiteMobileMenu
              sitio={SITE_URL}
              lang={lang}
              textos={t.nav}
              textoLogout={t.session.logout}
              email={session?.state === 'active' ? session.email : null}
              conSesion={conSesion}
              sesionActiva={session?.state === 'active'}
            />
          </div>
        </nav>
      </div>
    </header>
  );
}

/* ── Datos del pie, tomados del sitio oficial ─────────────────────────────
   Leidos de autoscraping.com en vivo el 17/12/2026, no de memoria. El email
   venia ofuscado por Cloudflare en el HTML y se leyo de la pagina renderizada.

   Las rutas interpolan `lang`: el sitio tiene version en ingles
   (autoscraping.com/en) y arma sus propias rutas con el locale adelante.
   Un comentario anterior aca afirmaba que no existia `/en`; era falso.

   Esto es una COPIA, no una fuente: si el sitio oficial cambia un enlace o
   una direccion, aca no se entera nadie. */
const SOCIALS = [
  { Icon: Linkedin, label: 'LinkedIn', href: 'https://www.linkedin.com/company/autoscraping' },
  { Icon: Instagram, label: 'Instagram', href: 'https://www.instagram.com/autoscraping' },
  { Icon: Facebook, label: 'Facebook', href: 'https://www.facebook.com/autoscraping' },
  { Icon: Github, label: 'GitHub', href: 'https://github.com/autoscraping' },
  { Icon: Youtube, label: 'YouTube', href: 'https://www.youtube.com/@Autoscraping' },
] as const;

const CONTACTO = [
  { Icon: Mail, text: 'info@autoscraping.com', href: 'mailto:info@autoscraping.com' },
  { Icon: Phone, text: '+1 (631) 400-4766', href: 'tel:+16314004766' },
  { Icon: MapPin, text: 'Urquiza 123, Santiago del Estero, Argentina', href: null },
  { Icon: MapPin, text: '8 The Green STE A Dover, DE 19901, USA', href: null },
] as const;

export function Footer({ t, lang }: { t: Dictionary; lang: Locale }) {
  const legales = [
    { label: t.siteFooter.privacy, href: `${SITE_URL}/${lang}/privacy-policy` },
    { label: t.siteFooter.terms, href: `${SITE_URL}/${lang}/terms-and-conditions` },
    { label: t.siteFooter.disclaimer, href: `${SITE_URL}/${lang}/disclaimer` },
    { label: t.siteFooter.cookies, href: `${SITE_URL}/${lang}/cookie-policy` },
  ];

  return (
    /* `site-footer` trae el gradiente del pie oficial (ver app/globals.css).
       Reemplaza al `bg-[var(--surface-sunken)]` plano que habia antes. */
    /* Sin `BrandBar`. Esa franja de colores arriba del pie venia del diseno
       anterior y el pie oficial de autoscraping.com no la tiene: con el
       gradiente del sitio puesto, quedaba como una linea suelta que no
       pertenece a ninguno de los dos. `BrandBar` sigue existiendo en
       components/brand/brand.tsx, ahora sin usar.

       Tampoco lleva `mt-20`. Ese margen dejaba ver el fondo plano de la
       pagina entre el contenido y el pie: con todo navy liso no se notaba,
       pero con el campo de luz arriba y el gradiente del pie abajo quedaba
       una banda oscura con dos bordes duros, que es justo lo que no tiene
       que haber ahi. El aire lo pone el `py-14` de adentro. */
    <footer className="site-footer relative">

      <div className="relative mx-auto max-w-7xl px-6 py-14">
        <div className="grid gap-10 md:grid-cols-3">
          {/* ── Marca ──────────────────────────────────────────────────── */}
          <div className="max-w-xs">
            <p className="text-xl font-bold leading-none text-white">
              AUTO<span className="text-[var(--color-brand-violet-ink)]">Scraping</span>
              {/* El sufijo "Lab" NO esta en el pie del sitio oficial. Se deja
                  a proposito: este pie es el de AS Lab, y sin el sufijo la
                  pagina no dice en que producto estas parado. Es la misma
                  regla que ya aplica el navbar. */}
              <span className="ml-2 rounded bg-white/15 px-1.5 py-0.5 align-middle text-[0.6rem] font-semibold uppercase tracking-wide">
                Lab
              </span>
            </p>

            <p className="mt-4 text-sm leading-relaxed text-white/75">
              {t.siteFooter.tagline}
            </p>

            <ul className="mt-6 flex flex-wrap gap-2">
              {SOCIALS.map(({ Icon, label, href }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer noopener"
                    aria-label={label}
                    className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20"
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* ── Links ──────────────────────────────────────────────────── */}
          <nav aria-label={t.siteFooter.links}>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
              {t.siteFooter.links}
            </h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <a href={`${SITE_URL}/${lang}`} className="text-white/75 transition-colors hover:text-white">
                  {t.siteFooter.home}
                </a>
              </li>
              <li>
                <a href={`${SITE_URL}/${lang}/data-factory`} className="text-white/75 transition-colors hover:text-white">
                  {t.siteFooter.dataFactory}
                </a>
              </li>
              <li>
                <a href={`${SITE_URL}/${lang}/data-squad`} className="text-white/75 transition-colors hover:text-white">
                  {t.siteFooter.dataSquad}
                </a>
              </li>
              <li>
                <a href={`${SITE_URL}/${lang}/about`} className="text-white/75 transition-colors hover:text-white">
                  {t.siteFooter.about}
                </a>
              </li>
              {/* El catalogo NO esta en el pie oficial, y se agrega igual: este
                  es el pie de AS Lab, y dejar al producto sin su propia
                  navegacion en su propio pie seria una regresion. */}
              <li>
                {/* Al catalogo PUBLICO: este es el pie de la zona publica y
                    mandaba a la zona app. */}
                <Link href={`/${lang}/scrapers`} className="text-white/75 transition-colors hover:text-white">
                  {t.nav.catalog}
                </Link>
              </li>
            </ul>
          </nav>

          {/* ── Contacto ───────────────────────────────────────────────── */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
              {t.siteFooter.contact}
            </h2>
            <ul className="mt-4 space-y-3 text-sm">
              {CONTACTO.map(({ Icon, text, href }) => (
                <li key={text} className="flex items-start gap-2.5">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-white/75" aria-hidden />
                  {href ? (
                    <a href={href} className="text-white/75 transition-colors hover:text-white">
                      {text}
                    </a>
                  ) : (
                    <span className="text-white/75">{text}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ── Barra legal ──────────────────────────────────────────────── */}
        <div className="mt-12 flex flex-col gap-4 border-t border-white/15 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-white/70">
            © {new Date().getFullYear()} AUTOScraping. {t.footer.rights}
          </p>

          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
            {legales.map(({ label, href }) => (
              <li key={href}>
                <a href={href} className="text-white/70 transition-colors hover:text-white">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
