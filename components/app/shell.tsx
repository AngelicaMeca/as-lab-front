'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AppBackdrop } from '@/components/app/app-backdrop';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  ExternalLink,
  ChevronDown,
  CreditCard,
  FileText,
  Grid3x3,
  History,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  User,
  Wallet,
  X,
} from 'lucide-react';
import type { Locale } from '@/lib/i18n/config';
import { logoutAction } from '@/lib/auth/actions';
import { cn } from '@/lib/utils';

/* ============================================================================
   SHELL DE LA ZONA APP
   ----------------------------------------------------------------------------
   Sigue la estructura del brief de diseno del dashboard: riel lateral fijo con
   gradiente de marca, cajon deslizable en movil con overlay, panel de cuenta
   al pie del riel, y un area de contenido sobria donde cada pagina trae su
   propio padding.

   Tres cosas del brief NO se copiaron, y cada una por un motivo:

   1. EL VIOLETA. El brief especifica a mano los dos violetas del dashboard
      viejo, que no son los de esta marca. El violeta de AS Lab es el de
      autoscraping.com y vive en los tokens de globals.css
      (brand-violet, brand-violet-deep, brand-navy-soft). El riel usa esos: la
      FORMA es la del brief, el COLOR es el de la marca. Ningun hex aca.

   2. LA API KEY SIEMPRE VISIBLE. El brief la pone en el panel de cuenta con un
      boton de copiar. No se puede: los PAT del backend se guardan hasteados y
      el token se muestra UNA sola vez, al crearlo
      (`PATCreateResponse.token`, `pat_hashing`). Tenerlo visible para siempre
      exigiria guardarlo en claro en algun lado. Gestionar tokens es su propia
      pantalla, con el token revelado una vez; no es un adorno de la barra.

   3. EL FONDO DE ESTRELLAS CON PARALLAX. Tres capas de radial-gradient
      animadas sin fin. El propio brief lo marca como el primer candidato a
      repensar y avisa que no respeta prefers-reduced-motion. Esta zona existe
      para leer tablas de resultados ocho horas seguidas (lo dice globals.css):
      el fondo queda quieto.
   ========================================================================= */

const SITE_URL = 'https://autoscraping.com';

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
};

/**
 * Los textos que el shell necesita, y ni uno mas.
 *
 * NO recibe el `Dictionary` completo, y la diferencia es medible: el shell es
 * un componente cliente, asi que todo lo que se le pasa se serializa en el
 * HTML de CADA pantalla de la zona app. Con el diccionario entero, cada vista
 * cargaba tambien los mensajes de error del login, los textos del catalogo y
 * los estados vacios del historial —unos 66 KB de HTML— para pintar quince
 * strings. Y el problema crece solo: cada clave nueva del diccionario, de
 * cualquier pantalla, engordaba esta carga.
 *
 * Como contra, el layout tiene que armar este objeto a mano. Vale la pena: el
 * tipo deja a la vista de que depende el shell, y el type-check avisa si falta
 * una clave.
 */
export type ShellCopy = {
  brandSuffix: string;
  navOverview: string;
  navScrapers: string;
  navRuns: string;
  navSubscription: string;
  navInvoices: string;
  groupWork: string;
  groupAccount: string;
  navSections: string;
  noSession: string;
  noSessionHelp: string;
  login: string;
  openMenu: string;
  closeMenu: string;
  youAre: string;
  credits: string;
  creditsUnknown: string;
  creditsUnit: string;
  signedInAs: string;
  logout: string;
  backToSite: string;
};

export type AppSession = {
  email: string;
  credits: number | null;
  plan: string | null;
};

export function AppShell({
  t,
  lang,
  session,
  notice,
  children,
}: {
  t: ShellCopy;
  lang: Locale;
  session: AppSession | null;
  /** Aviso de modo de datos. Lo resuelve el layout; el shell solo lo pinta. */
  notice: { label: string; body: string } | null;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  // El cajon se cierra al navegar. Sin esto, en movil se toca un item, la
  // pagina cambia detras del overlay y parece que no paso nada.
  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Escape cierra el cajon. Es lo que espera cualquiera que lo abrio con el
  // teclado, y sin esto la unica salida era encontrar el boton de cerrar.
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  /*
   * La estructura es la de Crawlos: Scrapers, Historial, Suscripcion y
   * Facturas. Dos cambios sobre el brief:
   *
   *   · "Scrapers" apunta ADENTRO de la app (/app/scrapers, la grilla de
   *     sitios) y no al catalogo publico. Antes el item del riel te sacaba de
   *     la zona app: perdias el riel, el saldo y el contexto de la cuenta a
   *     mitad de una tarea.
   *   · Van en DOS grupos. Cinco items planos mezclan "lo que hago" con "lo
   *     que pago", que es justo lo que uno busca por separado. El brief los
   *     tiene planos porque eran cuatro.
   */
  const work: NavItem[] = [
    { href: `/${lang}/app`, label: t.navOverview, icon: LayoutGrid },
    { href: `/${lang}/app/scrapers`, label: t.navScrapers, icon: Grid3x3 },
    { href: `/${lang}/app/runs`, label: t.navRuns, icon: History },
  ];

  const account: NavItem[] = [
    { href: `/${lang}/app/subscription`, label: t.navSubscription, icon: CreditCard },
    { href: `/${lang}/app/invoices`, label: t.navInvoices, icon: FileText },
  ];

  return (
    /* `h-screen overflow-hidden` y el scroll en la columna de la derecha, no
       en la pagina. Con `min-h-screen` el riel es `md:relative` dentro de un
       flex, asi que SCROLLEABA con el contenido: al llegar al pie del
       historial te quedabas sin navegacion, sin saldo y sin cabecera de
       tabla. Ademas es lo que le da recorrido al `sticky` del thead, que sin
       un contenedor de scroll real no se pega a nada. */
    <div
      data-zone="app"
      className="relative flex h-screen overflow-hidden bg-[var(--surface-sunken)] text-[var(--text)]"
    >
      {/* ── Fondo decorativo ───────────────────────────────────────────────
          Heatwave (canvas WebGL2) detras de todo (z-0), con el campo de
          estrellas de Crawlos como fallback cuando no hay WebGL2. Se ve uno
          o el otro, nunca los dos. `aria-hidden` y `pointer-events-none`:
          es decoracion y no puede comerse un click ni anunciarse.

          Montado UNA sola vez, sin `key` atada a la ruta: el shell sobrevive
          las navegaciones y remontarlo por pantalla iria quemando contextos
          WebGL hasta que el fondo desaparezca solo. */}
      <AppBackdrop />

      {/* ── Overlay del cajon movil ─────────────────────────────────────────
          aria-hidden porque cerrar ya tiene su propio boton rotulado en la
          cabecera: sin esto un lector de pantalla anuncia un boton sin nombre. */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden
        />
      )}

      <Rail t={t} lang={lang} session={session} items={work} accountItems={account} open={open} onClose={() => setOpen(false)} />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-y-auto">
        <MobileHeader t={t} lang={lang} open={open} onToggle={() => setOpen((v) => !v)} />

        {/*
         * Aviso de modo, PLEGADO.
         *
         * Antes era un parrafo de dos lineas a todo el ancho y era lo primero
         * que veia cualquiera al entrar: tapaba el titulo y empujaba la grilla
         * hacia abajo, en cada pantalla. El dashboard que se esta portando no
         * tiene nada ahi arriba, y con razon: el tope de la pantalla es del
         * trabajo.
         *
         * No se saca, porque lo que dice es verdad y hace falta. Se pliega: el
         * rotulo queda siempre a la vista —asi nadie confunde estos datos con
         * los definitivos— y el cuerpo se abre con un click. <details> nativo,
         * sin estado ni JS, y el teclado y los lectores de pantalla ya saben
         * usarlo.
         */}
        {notice && (
          <details className="group border-b border-[var(--callout-warning-border)] bg-[var(--callout-warning-bg)]">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-6 py-1.5 text-xs text-[var(--text-strong)]">
              <AlertTriangle
                className="h-3.5 w-3.5 shrink-0 text-[var(--callout-warning-icon)]"
                aria-hidden
              />
              <strong className="font-semibold">{notice.label}</strong>
              <ChevronDown
                className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <p className="px-6 pb-2.5 pl-[2.1rem] text-xs leading-relaxed text-[var(--text-strong)]">
              {notice.body}
            </p>
          </details>
        )}

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}

function Rail({
  t,
  lang,
  session,
  items,
  accountItems,
  open,
  onClose,
}: {
  t: ShellCopy;
  lang: Locale;
  session: AppSession | null;
  items: NavItem[];
  accountItems: NavItem[];
  open: boolean;
  onClose: () => void;
}) {
  return (
    <aside
      id="as-lab-rail"
      className={cn(
        'fixed inset-y-0 left-0 z-50 flex w-64 flex-col',
        /* El limite del riel NO es decoracion: el panel y el fondo de la
           pagina comparten navy, asi que sin canto la lista de navegacion
           queda flotando sobre nada. Antes lo resolvia un `border-r`; ahora
           lo resuelven el filo completo, el brillo interior y la sombra que
           trae `.brand-surface`, que ademas es lo que hace que se lea como
           una lamina de vidrio y no como una mancha.

           Flotante y redondeado de `md` para arriba, como la referencia. En
           viewport chico sigue siendo un cajon a sangre: un panel flotante
           ahi se comeria ancho de pantalla, que es lo que mas escasea. */
        'brand-surface rounded-r-3xl md:m-3 md:rounded-3xl',
        /* ── Por que `invisible` y no solo `-translate-x-full` ─────────────
           El traslado mueve el riel pero NO lo saca del orden de tabulacion
           ni del arbol de accesibilidad: en un viewport chico, el primer Tab
           de la pagina aterrizaba en el logo de un riel invisible, con el
           anillo de foco a -256px de la pantalla (WCAG 2.4.3 y 2.4.7).

           `visibility: hidden` si quita el foco, y a diferencia de `inert`
           —que es un atributo y no se puede deshacer por breakpoint— entiende
           `md:visible`. Eso importa: de `md` para arriba el riel esta siempre
           a la vista con `open` en false, asi que un `inert` ahi dejaria la
           navegacion de escritorio entera sin teclado.

           `visibility` va en la transicion para que al cerrar el riel alcance
           a salir deslizandose en vez de desaparecer de golpe. */
        'transition-[transform,visibility] duration-300 ease-in-out',
        open ? 'visible translate-x-0' : 'invisible -translate-x-full',
        'md:visible md:relative md:w-56 md:translate-x-0',
      )}
    >
      {/* Marca. Igual que el navbar publico: el logo dice AUTOScraping y "Lab"
          va como sufijo, porque AS Lab es un producto DENTRO de AUTOScraping y
          no una marca aparte. */}
      <div className="flex items-start justify-between p-6">
        {/* Apilado, no en linea. El isotipo es una grilla en perspectiva de
            medio centenar de celdas: medido, a 28px de alto las celdas caen
            por debajo del pixel y se funden en manchas, y recien a 44 se
            distingue la grilla. A 44 el logo mide 88px de ancho y el bloque
            de marca tiene 174 utiles (riel de 224 menos `p-6` a los lados),
            asi que el nombre al lado ya no entra: baja abajo.

            `items-start` en el contenedor para que el boton de cerrar quede
            arriba, a la altura del logo, y no centrado contra dos lineas. */}
        <Link href={`/${lang}`} className="flex flex-col items-start gap-2 text-white">
          {/* El mismo logo que el navbar publico (public/logo.png), no el
              matraz: AS Lab es un producto DENTRO de AUTOScraping, y dos
              simbolos distintos para la misma marca la parten en dos.

              `aria-hidden` y `alt=""`: es decorativa, el nombre lo dice el
              texto de al lado. Anunciarla seria decir "AUTOScraping" dos
              veces a un lector de pantalla. */}
          <Image
            src="/logo.png"
            alt=""
            width={389}
            height={194}
            priority
            className="h-11 w-auto"
            aria-hidden
          />
          <span className="text-base font-bold leading-none">
            AUTOScraping
            <span className="ml-1.5 rounded bg-white/20 px-1.5 py-0.5 align-middle text-[0.65rem] font-semibold uppercase tracking-wide">
              {t.brandSuffix}
            </span>
          </span>
        </Link>

        <button
          type="button"
          onClick={onClose}
          aria-label={t.closeMenu}
          className="-mr-2 rounded-lg p-2 text-white transition-colors hover:bg-white/10 hover:text-white md:hidden"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>

      {/* Un solo <nav> con dos grupos rotulados y no dos <nav>: para un lector
          de pantalla dos regiones de navegacion en el mismo riel se anuncian
          como dos menus distintos cuando es uno con dos secciones. */}
      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label={t.navSections}>
        {/*
         * Lista PLANA. Antes iba partida en "Trabajo" y "Cuenta", con un
         * rotulo cada una; el dashboard que se porta las tiene seguidas y se
         * lee de un golpe. Con cinco items los rotulos agregaban dos lineas de
         * ruido y ningun recorrido mas corto.
         *
         * La separacion no se pierde, cambia de medio: un separador fino entre
         * los dos grupos, que es forma y no texto. El `aria-label` del <nav>
         * sigue nombrando la navegacion entera.
         */}
        <NavList items={items} />
        <div className="my-3 border-t border-white/15" />
        <NavList items={accountItems} />
      </nav>

      <AccountPanel t={t} lang={lang} session={session} />
    </aside>
  );
}

/**
 * Un grupo del riel: rotulo + sus items.
 *
 * El rotulo va en BLANCO PLENO, no en /80 ni /70.
 *
 * Es el unico texto chico que cae en la franja mas clara del riel, y ahi el
 * contraste depende de la altura de la ventana: el primer rotulo queda a
 * ~90px del tope, o sea y≈8-9% en 1080px, donde /80 da ~4,2:1 y no alcanza
 * para 10px. Blanco pleno da 5,75:1 y deja de depender del alto de pantalla.
 * Los rotulos del panel de cuenta se quedan en /70 porque ahi el fondo ya es
 * navy y dan 9,17:1.
 *
 * El id sale de una clave fija (`work`, `account`) y NO del texto traducido:
 * un rotulo con espacio rompe el aria-labelledby sin avisar.
 */
function NavList({ items }: { items: NavItem[] }) {
  if (items.length === 0) return null;

  return (
    <ul className="space-y-1">
      {items.map((item) => (
        <li key={item.href}>
          <NavLink item={item} />
        </li>
      ))}
    </ul>
  );
}

/**
 * Un item del riel.
 *
 * El activo se decide con prefijo y no con igualdad exacta: el brief compara
 * `pathname === item.href`, y con eso una ruta anidada (el detalle de una
 * corrida dentro del historial) deja el riel sin ningun item marcado, asi que
 * la persona pierde la referencia de donde esta justo cuando mas abajo navego.
 *
 * `/app` se exceptua porque es prefijo de todo lo demas: si no, el resumen
 * quedaria activo en todas las pantallas.
 */
function NavLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const isRoot = /\/app$/.test(item.href);
  const active = isRoot ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
        /* OJO con subir este `/20`: el blanco se apila sobre el panel de
           vidrio del riel y es lo primero que se cae. Medido sobre el fondo
           actual da 4,90:1 contra el 4,5 de WCAG 1.4.3, o sea 0,40 de
           margen. Si alguna vez se aclara el fondo de la zona app, este
           valor hay que bajarlo (con un campo de luz violeta detras medimos
           4,10:1, que no pasa). */
        active ? 'bg-white/20 text-white' : 'text-white hover:bg-white/10 hover:text-white',
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      {item.label}
    </Link>
  );
}

/**
 * Panel de cuenta al pie del riel.
 *
 * El SALDO va primero y en tono pleno, y la identidad apagada debajo, por la
 * misma razon que en el navbar publico: el saldo es el dato que cambia y el
 * que decide si una corrida se puede lanzar; el email es confirmacion.
 */
function AccountPanel({ t, lang, session }: { t: ShellCopy; lang: Locale; session: AppSession | null }) {
  const nf = new Intl.NumberFormat(lang === 'es' ? 'es-AR' : 'en-US', { maximumFractionDigits: 0 });

  /*
   * Sin sesion el panel NO se esconde: el riel sin su pie queda cortado y, mas
   * importante, es el unico lugar donde decir por que no hay saldo. Un saldo
   * en blanco sin explicacion se lee como saldo cero.
   */
  if (!session) {
    return (
      <div className="border-t border-white/10 p-3">
        <div className="space-y-3 rounded-xl bg-[var(--app-rail-panel)] p-4">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-widest text-white">{t.youAre}</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-white">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-white/60" aria-hidden />
              {t.noSession}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-white">{t.noSessionHelp}</p>
          </div>

          <Link
            href={`/${lang}/login`}
            className="flex w-full items-center gap-2 rounded-lg px-1 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {t.login}
          </Link>
        </div>

        <a
          href={SITE_URL}
          className="mt-2 flex items-center gap-2 rounded-lg px-4 py-2 text-xs text-white transition-colors hover:bg-white/10 hover:text-white"
        >
          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
          {t.backToSite}
        </a>
      </div>
    );
  }

  return (
    <div className="border-t border-white/10 p-3">
      <div className="space-y-3 rounded-xl bg-[var(--app-rail-panel)] p-4">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-widest text-white">
            {t.credits}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-white">
            {/* El saldo desconocido lleva OTRO icono y no el mismo Wallet en
                gris: distinguir "no hay numero" no puede depender de notar un
                cambio de tono (RNF-USA-02). */}
            {session.credits === null ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-white/60" aria-hidden />
            ) : (
              <Wallet className="h-3.5 w-3.5 shrink-0 text-white" aria-hidden />
            )}
            {session.credits === null
              ? t.creditsUnknown
              : `${nf.format(session.credits)} ${t.creditsUnit}`}
          </p>
        </div>

        {/* Avatar + email, la fila de identidad del brief (seccion 4): circulo
            de 40px con el gradiente de marca, anillo y sombra, y el email al
            lado truncado. El icono es `User`, no la inicial: con el email
            truncado una inicial sola no identifica nada. */}
        <div className="flex items-center gap-2 border-t border-white/10 pt-3">
          <span
            className="app-avatar-surface flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-2 ring-white/20 shadow-md"
            aria-hidden
          >
            <User className="h-5 w-5 text-white" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium uppercase tracking-widest text-white">{t.youAre}</p>
            {/* aria-label con el email completo: el title solo no alcanza
                porque un <p> no es focusable y sin mouse no existe
                (WCAG 4.1.2). */}
            <p
              className="truncate text-sm font-medium text-white"
              title={session.email}
              aria-label={`${t.signedInAs} ${session.email}`}
            >
              {session.email}
            </p>
          </div>
        </div>

        {/* POST y no un link GET: con GET, cualquier prefetch o <img> de un
            tercero cerraria la sesion sin que la toques (§6.4). */}
        <form action={logoutAction}>
          <input type="hidden" name="lang" value={lang} />
          <button
            type="submit"
            className="flex w-full items-center gap-2 rounded-lg px-1 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {t.logout}
          </button>
        </form>
      </div>

      <a
        href={SITE_URL}
        className="mt-2 flex items-center gap-2 rounded-lg px-4 py-2 text-xs text-white transition-colors hover:bg-white/10 hover:text-white"
      >
        <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {t.backToSite}
      </a>
    </div>
  );
}

function MobileHeader({
  t,
  lang,
  open,
  onToggle,
}: {
  t: ShellCopy;
  lang: Locale;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <header className="app-header-surface relative z-10 flex items-center justify-between px-4 py-3 text-white md:hidden">
      <Link href={`/${lang}`} className="flex items-center gap-2">
        {/* Mismo alto que el riel, por el mismo motivo: mas chico, la grilla
            del isotipo no se lee. Aca si queda en linea con el nombre: el
            header movil tiene el ancho completo de la pantalla, no los 174px
            del riel. */}
        <Image src="/logo.png" alt="" width={389} height={194} className="h-11 w-auto" aria-hidden />
        <span className="text-sm font-bold leading-none">
          AUTOScraping
          <span className="ml-1.5 rounded bg-white/20 px-1.5 py-0.5 align-middle text-[0.6rem] font-semibold uppercase tracking-wide">
            {t.brandSuffix}
          </span>
        </span>
      </Link>

      <button
        type="button"
        onClick={onToggle}
        aria-label={open ? t.closeMenu : t.openMenu}
        aria-expanded={open}
        aria-controls="as-lab-rail"
        className="rounded-lg p-2 transition-colors hover:bg-white/10"
      >
        <Menu className="h-5 w-5" aria-hidden />
      </button>
    </header>
  );
}
