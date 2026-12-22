'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, ChevronDown, Database, Layers, Share2, UsersRound } from 'lucide-react';

/* ============================================================================
   DESPLEGABLES "SOLUCIONES" Y "RECURSOS" DEL SITIO OFICIAL
   ----------------------------------------------------------------------------
   Los items y sus textos son los de autoscraping.com, en los dos idiomas. No
   estaban en el DOM —el panel se monta recien al abrirlo— ni se pudieron
   sacar automatizando el navegador en cuatro intentos; salieron de leer el
   diccionario dentro de su bundle de JavaScript el 17/12/2026.

   Es una COPIA: si el sitio agrega un item, aca no se entera nadie.

   Por que un componente cliente: el navbar es de servidor, y un desplegable
   necesita estado. Recibe SOLO cadenas, nunca componentes de icono: una
   funcion no cruza la frontera servidor/cliente, y los iconos se resuelven
   aca adentro.

   Accesibilidad, que es la razon de no hacerlo con `group-hover` en CSS:
   un menu que solo abre con hover no existe para el teclado. Este abre con
   clic o Enter, cierra con Escape devolviendo el foco al boton, cierra al
   tocar afuera, y declara `aria-expanded`. El hover es un extra para mouse,
   no el unico camino.
   ========================================================================= */

type Item = {
  titulo: string;
  desc: string;
  href: string;
  icono: 'factory' | 'users' | 'blog' | 'social';
};

/* Iconos y familia de color, copiados del navbar de referencia
   (D:\autoscraping-front-nuevo/components/navbar.tsx): Data Factory lleva
   Database en frio, Data Squad UsersRound en calido, Blog BookOpen en frio y
   Social Media Share2 en calido. Yo habia puesto Factory, Users e Instagram
   a ojo; estos son los que usa el sitio. */
const ICONOS = {
  factory: { Icono: Database, tono: 'menu-tile-cool' },
  users: { Icono: UsersRound, tono: 'menu-tile-warm' },
  blog: { Icono: BookOpen, tono: 'menu-tile-cool' },
  social: { Icono: Share2, tono: 'menu-tile-warm' },
} as const;

function Menu({
  etiqueta,
  Icono,
  encabezado,
  items,
}: {
  etiqueta: string;
  Icono: typeof Layers;
  encabezado?: string;
  items: Item[];
}) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  /* Si se abrio por hover o por clic. Sin esto hay un defecto real: el hover
     abre, el clic alterna, y entonces hacer clic en un menu recien abierto
     LO CIERRA. Medido: `aria-expanded` quedaba en false despues de un clic.
     Con la marca, el clic sobre un menu abierto por hover lo deja fijo. */
  const porHover = useRef(false);

  useEffect(() => {
    if (!abierto) return;

    const alTocarAfuera = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) {
        setAbierto(false);
        porHover.current = false;
      }
    };
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAbierto(false);
      porHover.current = false;
      // Devolver el foco: si no, Escape lo deja en un panel que ya no
      // existe y el teclado queda en la nada.
      boton.current?.focus();
    };

    document.addEventListener('mousedown', alTocarAfuera);
    document.addEventListener('keydown', alTeclear);
    return () => {
      document.removeEventListener('mousedown', alTocarAfuera);
      document.removeEventListener('keydown', alTeclear);
    };
  }, [abierto]);

  return (
    <div
      ref={caja}
      className="relative hidden lg:block"
      onMouseEnter={() => {
        porHover.current = true;
        setAbierto(true);
      }}
      onMouseLeave={() => {
        // Un menu fijado con clic no se cierra al sacar el mouse: para eso
        // estan Escape y el clic afuera.
        if (!porHover.current) return;
        porHover.current = false;
        setAbierto(false);
      }}
    >
      <button
        ref={boton}
        type="button"
        aria-expanded={abierto}
        aria-haspopup="true"
        onClick={() => {
          /* Forma funcional obligatoria. Leyendo `abierto` del cierre se
             medía `aria-expanded: false` justo despues de abrir: el
             `mouseenter` y el `click` llegan en el mismo tick, React todavia
             no re-renderizo, y el handler alternaba desde el valor viejo.
             La marca se saca ANTES para no mutar un ref dentro del
             actualizador, que React puede invocar dos veces. */
          const fijar = porHover.current;
          porHover.current = false;
          setAbierto((v) => (v && fijar ? true : !v));
        }}
        className="inline-flex items-center gap-1.5 text-sm text-white transition-colors hover:text-white/75"
      >
        <Icono className="h-4 w-4 shrink-0" aria-hidden />
        {etiqueta}
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform ${abierto ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>

      {abierto && (
        /* `pt-3` en el envoltorio y no `mt-3`: el espacio tiene que ser parte
           del area que escucha el hover, o el menu se cierra al mover el
           mouse del boton al panel. */
        <div className="absolute left-1/2 top-full z-50 w-80 -translate-x-1/2 pt-3">
          <div className="rounded-2xl border border-white/15 bg-[var(--surface-sunken)] p-2 shadow-2xl">
            {encabezado && (
              <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {encabezado}
              </p>
            )}
            <ul>
              {items.map((it) => {
                const { Icono: IconoItem, tono } = ICONOS[it.icono];
                return (
                  <li key={it.href}>
                    <a
                      href={it.href}
                      className="group flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-white/10"
                    >
                      <span
                        className={`${tono} flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105`}
                      >
                        <IconoItem className="h-4 w-4 text-white" aria-hidden />
                      </span>
                      <span className="min-w-0">
                        {/* La flechita que se enciende y avanza al pasar por
                            encima, igual que en el navbar de referencia. */}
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
        </div>
      )}
    </div>
  );
}

export function SiteMenus({
  sitio,
  lang,
  textos,
}: {
  sitio: string;
  lang: string;
  textos: {
    solutions: string;
    resources: string;
    featuredSolutions: string;
    dataFactoryDesc: string;
    dataSquadDesc: string;
    blog: string;
    blogDesc: string;
    social: string;
    socialDesc: string;
  };
}) {
  return (
    <>
      <Menu
        etiqueta={textos.solutions}
        Icono={Layers}
        encabezado={textos.featuredSolutions}
        items={[
          {
            titulo: 'Data Factory',
            desc: textos.dataFactoryDesc,
            href: `${sitio}/${lang}/data-factory`,
            icono: 'factory',
          },
          {
            titulo: 'Data Squad',
            desc: textos.dataSquadDesc,
            href: `${sitio}/${lang}/data-squad`,
            icono: 'users',
          },
        ]}
      />

      <Menu
        etiqueta={textos.resources}
        Icono={BookOpen}
        items={[
          { titulo: textos.blog, desc: textos.blogDesc, href: `${sitio}/${lang}/blog`, icono: 'blog' },
          {
            titulo: textos.social,
            desc: textos.socialDesc,
            // En el sitio es un ancla de su home, no una pagina aparte.
            href: `${sitio}/${lang}#social-media`,
            icono: 'social',
          },
        ]}
      />
    </>
  );
}
