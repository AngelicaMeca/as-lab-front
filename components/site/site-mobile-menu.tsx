'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Calendar,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  X,
} from 'lucide-react';

import { logoutAction } from '@/lib/auth/actions';
import { gruposDelSitio, ICONOS, type TextosNav } from '@/components/site/site-menus';
import { ButtonLink } from '@/components/ui/primitives';

/* ============================================================================
   MENU COMPACTO DE LA ZONA PUBLICA
   ----------------------------------------------------------------------------
   Guarda todo lo que no entra en la pildora, y es por eso la pieza que hace
   que el navbar no pueda desbordar (ver el bloque de chrome.tsx).

   Que guarda, y cuando:

     · Los enlaces del sitio (Soluciones, Recursos, Academy, Empresa, Agendar
       Reunion). SIN sesion, abajo de `xl`. CON sesion, SIEMPRE: la barra se
       queda con lo del producto.
     · Mi panel, el email y SALIR, abajo de `md`. Esto no es comodidad: en un
       telefono "Salir" se dibujaba 111px fuera de pantalla, o sea que no
       habia forma de cerrar sesion desde la zona publica (QA 29/12/2026).

   Los items NO se declaran aca: salen de `gruposDelSitio()` y `ICONOS`, los
   mismos que arman los desplegables de escritorio.

   GEOMETRIA, que tiene una trampa. El `<nav>` lleva `backdrop-blur-md`, y un
   `backdrop-filter` convierte al elemento en bloque contenedor de sus
   descendientes `fixed`. O sea que un `fixed inset-x-4` aca NO se ancla a la
   ventana sino a la pildora, aunque el codigo diga lo contrario. Por eso el
   panel va `absolute` colgado del boton: asi la referencia es la que se ve, y
   el `max-h` se calcula contra algo que existe. `max-w` contra el viewport
   para que a 375px no se salga por la derecha.
   ========================================================================= */

export function SiteMobileMenu({
  sitio,
  lang,
  textos,
  textoLogout,
  email,
  conSesion,
  sesionActiva,
}: {
  sitio: string;
  lang: string;
  textos: TextosNav & {
    company: string;
    bookMeeting: string;
    dashboard: string;
    menuOpen: string;
    menuClose: string;
  };
  /* "Salir" vive en `t.session`, no en `t.nav`: el diccionario lo agrupa con
     lo de la sesion, no con la navegacion. */
  textoLogout: string;
  /* El email, para mostrarlo abajo de `xl`, donde la pildora de la barra no
     entra. `null` cuando no hay sesion. */
  email: string | null;
  /* Hay cookie de sesion (activa o caducada): los enlaces del sitio se van
     enteros al menu. */
  conSesion: boolean;
  /* La sesion sirve: ademas aparecen Mi panel y Salir. Con sesion caducada
     "Mi panel" no se ofrece, porque ese link redirige al login. */
  sesionActiva: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!abierto) return;

    const alTocarAfuera = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false);
    };
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAbierto(false);
      boton.current?.focus();
    };

    document.addEventListener('mousedown', alTocarAfuera);
    document.addEventListener('keydown', alTeclear);
    return () => {
      document.removeEventListener('mousedown', alTocarAfuera);
      document.removeEventListener('keydown', alTeclear);
    };
  }, [abierto]);

  /* Cerrar al pasar a un ancho donde el boton ya no existe. Sin esto el panel
     queda `display:none` pero `aria-expanded` sigue en "true", y al volver a
     achicar la ventana REAPARECE abierto solo. */
  useEffect(() => {
    if (!abierto || conSesion) return;
    const mq = window.matchMedia('(min-width: 1280px)');
    const alCambiar = () => mq.matches && setAbierto(false);
    alCambiar();
    mq.addEventListener('change', alCambiar);
    return () => mq.removeEventListener('change', alCambiar);
  }, [abierto, conSesion]);

  const grupos = gruposDelSitio(sitio, lang, textos);
  /* Con sesion la hamburguesa esta SIEMPRE: es donde viven los enlaces del
     sitio y, abajo de `md`, la unica salida de la sesion. */
  const visibilidad = conSesion ? '' : 'xl:hidden';
  const cerrar = () => setAbierto(false);

  return (
    <div ref={caja} className={`relative shrink-0 ${visibilidad}`}>
      <button
        ref={boton}
        type="button"
        aria-expanded={abierto}
        aria-haspopup="true"
        aria-controls={panelId}
        aria-label={abierto ? textos.menuClose : textos.menuOpen}
        onClick={() => setAbierto((v) => !v)}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
      >
        {abierto ? (
          <X className="h-5 w-5" aria-hidden />
        ) : (
          <MenuIcon className="h-5 w-5" aria-hidden />
        )}
      </button>

      {abierto && (
        <div
          id={panelId}
          className="absolute right-0 top-full z-50 mt-3 w-80 max-w-[calc(100vw-3rem)] overflow-y-auto rounded-2xl border border-white/15 bg-[var(--surface-sunken)] p-2 shadow-2xl"
          style={{ maxHeight: 'calc(100dvh - 8rem)' }}
        >
          {/* ── Lo de la sesion, primero y solo en pantallas chicas ────────
              Arriba de `md` estas tres cosas estan en la barra. */}
          {conSesion && (
            <div className="md:hidden">
              {email && (
                <p className="truncate px-3 pb-1 pt-2 text-xs text-[var(--text-muted)]">{email}</p>
              )}
              {sesionActiva && (
                <ul>
                  <li>
                    <Link
                      href={`/${lang}/app`}
                      onClick={cerrar}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-white transition-colors hover:bg-white/10"
                    >
                      <LayoutDashboard className="h-4 w-4 shrink-0 text-white/70" aria-hidden />
                      {textos.dashboard}
                    </Link>
                  </li>
                </ul>
              )}
              {/* `logoutAction` es una server action (`'use server'` en
                  lib/auth/actions.ts), asi que un componente cliente la puede
                  pasar a `action` directamente. No hace falta inyectar el
                  form desde el servidor. */}
              <form action={logoutAction}>
                <input type="hidden" name="lang" value={lang} />
                <button
                  type="submit"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-white transition-colors hover:bg-white/10"
                >
                  <LogOut className="h-4 w-4 shrink-0 text-white/70" aria-hidden />
                  {textoLogout}
                </button>
              </form>
              <div className="my-1 border-t border-white/10" />
            </div>
          )}

          {grupos.map((g) => (
            <div key={g.id} className="pb-1">
              <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {g.encabezado ?? g.etiqueta}
              </p>
              <ul>
                {g.items.map((it) => {
                  const { Icono, tono } = ICONOS[it.icono];
                  return (
                    <li key={it.href}>
                      <a
                        href={it.href}
                        onClick={cerrar}
                        className="group flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-white/10"
                      >
                        <span
                          className={`${tono} flex h-10 w-10 shrink-0 items-center justify-center rounded-xl`}
                        >
                          <Icono className="h-4 w-4 text-white" aria-hidden />
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-1.5">
                            <span className="text-sm font-semibold text-white">{it.titulo}</span>
                            <ArrowRight
                              className="h-3 w-3 shrink-0 text-white/25 transition-all group-hover:translate-x-0.5 group-hover:text-[var(--color-brand-violet-ink)]"
                              aria-hidden
                            />
                          </span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-[var(--text-muted)]">
                            {it.desc}
                          </span>
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          <ul className="mt-1 border-t border-white/10 pt-2">
            <li>
              <a
                href={`${sitio}/${lang}/academy`}
                onClick={cerrar}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-white transition-colors hover:bg-white/10"
              >
                <GraduationCap className="h-4 w-4 shrink-0 text-white/70" aria-hidden />
                Academy
              </a>
            </li>
            <li>
              <a
                href={`${sitio}/${lang}/about`}
                onClick={cerrar}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-white transition-colors hover:bg-white/10"
              >
                <Building2 className="h-4 w-4 shrink-0 text-white/70" aria-hidden />
                {textos.company}
              </a>
            </li>
          </ul>

          {/* La primitiva, no `brand-tile` a mano: la receta del boton de
              marca vive en `Button`/`ButtonLink` y componerla por fuera es el
              bug de diseno que marca la regla 2. `rounded-xl w-full` pisa el
              `rounded-full` de la primitiva via tailwind-merge; el resto
              (gradiente, hover, active:scale, transicion) lo pone ella. */}
          <ButtonLink
            href={`${sitio}/${lang}/book-a-meeting`}
            variant="brand"
            size="lg"
            onClick={cerrar}
            className="mt-2 w-full rounded-xl"
          >
            <Calendar className="h-4 w-4 shrink-0" aria-hidden />
            {textos.bookMeeting}
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
