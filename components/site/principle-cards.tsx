'use client';

import * as React from 'react';
import FlipCard from '@/components/vendor/flip-card/flip-card';
import { GlassGlyph, type GlassGlyphName } from '@/components/site/glass-glyph';

/* ============================================================================
   LAS TRES CARDS DE PRINCIPIOS — doc §1.2, landing RF-WEB-01
   ----------------------------------------------------------------------------
   Antes eran icono + h2 + p sueltos sobre el fondo, sin superficie: la seccion
   que lleva el argumento de la pagina era la mas pobre de la pagina, con las
   cards de scrapers de abajo en vidrio.

   Ahora giran. Adelante: el icono de vidrio, el titulo y un gancho corto.
   Atras: el cuerpo completo del principio.

   ES CLIENTE, y por eso SOLO RECIBE STRINGS. No el diccionario entero y
   ninguna funcion: nada de eso cruza la frontera servidor/cliente, y el build
   no lo detecta —sale en runtime, con HTTP 200 en la mano—.

   EL VIDRIO NO SE DEFINE ACA. Las dos caras llevan `surface-card`, que es la
   unica receta de vidrio del repo (ver app/globals.css). Lo que esta seccion
   ajusta es un TOKEN sobre el dorso, no un segundo box-shadow.

   ── POR QUE EL BOTON VA ADENTRO Y NO ES LA CARD ────────────────────────────
   La primera version dejaba que FlipCard pusiera `role="button"` en la raiz,
   que es lo que hace de fabrica. Se veia bien y funcionaba con teclado, pero
   rompia la seccion para quien usa lector de pantalla: ARIA define `button`
   como "Children Presentational", o sea que BORRA a sus descendientes del
   arbol de accesibilidad. Los tres `h2` desaparecian del esquema de
   encabezados y el cuerpo de cada principio —el argumento de la landing— no
   se anunciaba nunca, girada o no. Era peor que el `h2` + `p` que habia
   antes: una regresion, y exactamente el anti-objetivo del diseño.

   Ahora la raiz es un contenedor comun (`rootAsButton={false}`) y el control
   es un `<button>` de verdad abajo a la derecha, con `aria-expanded` y
   `aria-controls`: el patron de divulgacion de siempre. El texto de las dos
   caras vuelve a existir.

   La card SIGUE girando con un clic en cualquier parte, para quien usa mouse.
   El boton corta la propagacion del puntero para que ese clic no cuente dos
   veces: una por el boton y otra por el gesto de la card.
   ========================================================================= */

export type Principle = {
  title: string;
  /** La linea corta de la cara de adelante. */
  hook: string;
  /** El cuerpo largo, que vive en el dorso. */
  body: string;
};

/* Mismo patron que el `principleIcons` que habia en la pagina: el glifo se
   asigna por POSICION, porque el diccionario lleva copy y no nombres de
   iconos. El orden es el de `t.landing.principles`. */
const GLYPHS = ['shield', 'bolt', 'brackets'] as const satisfies readonly GlassGlyphName[];

/* El indicio de giro. Dibujado aca y no importado de lucide: la iconografia de
   lucide es justamente lo que esta seccion saco. */
function FlipMark() {
  return (
    <svg
      aria-hidden
      className="h-3.5 w-3.5"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12.8 8a4.8 4.8 0 1 1-1.4-3.4" />
      <path d="M11.6 1.9v2.9h-2.9" />
    </svg>
  );
}

/**
 * El control de giro. Lleva TEXTO y no solo la flecha: una flecha de 14px
 * sola deja la affordance a cargo de un dibujo (RNF-USA-02, el color —y la
 * forma— nunca es el unico portador).
 *
 * `stopPropagation` en los eventos de puntero es lo que evita el doble giro:
 * sin eso, el mismo clic lo cuenta el boton Y el gesto de la card, y la card
 * vuelve a la cara de la que salio.
 */
const FlipButton = React.forwardRef<
  HTMLButtonElement,
  { label: string; expanded: boolean; controls: string; onToggle: () => void }
>(function FlipButton({ label, expanded, controls, onToggle }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={expanded}
      aria-controls={controls}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className="mt-auto flex items-center gap-1.5 self-end rounded-full pt-4 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
    >
      {label}
      <FlipMark />
    </button>
  );
});

function PrincipleCard({
  principle,
  glyph,
  flipHint,
}: {
  principle: Principle;
  glyph: GlassGlyphName;
  flipHint: string;
}) {
  /* Controlada, porque ahora hay DOS cosas que la giran: el boton y el gesto
     de puntero de la card. Con el estado adentro del componente vendorizado,
     el boton no podria saber en que cara esta para informar `aria-expanded`. */
  const [flipped, setFlipped] = React.useState(false);
  const bodyId = React.useId();

  /* EL FOCO VIAJA CON LA CARA. Al girar, la cara que se va queda `inert`, asi
     que el boton que acaba de apretarse sale del arbol y el foco se cae al
     <body>: quien navega con teclado pierde el lugar justo al activar el
     control. Esto lo manda al boton de la cara que entro.

     Solo cuando el giro salio del boton. Si giro por el gesto de puntero,
     mover el foco seria robarselo a quien no lo pidio. */
  const frontBtn = React.useRef<HTMLButtonElement>(null);
  const backBtn = React.useRef<HTMLButtonElement>(null);
  const moverFoco = React.useRef(false);

  React.useEffect(() => {
    if (!moverFoco.current) return;
    moverFoco.current = false;
    (flipped ? backBtn : frontBtn).current?.focus();
  }, [flipped]);

  const girarCon = (destino: boolean) => () => {
    moverFoco.current = true;
    setFlipped(destino);
  };

  /* `overflow-y-auto` en la cara no es decoracion: el alto es fijo y la cara
     recorta. Con el texto por defecto sobra lugar, asi que no aparece ninguna
     barra; aparece solo si alguien aplica espaciado de texto (WCAG 1.4.12) o
     agranda la letra, y entonces el contenido se alcanza en vez de perderse.
     Lo primero que se recortaba era el boton de girar, que es justo lo que no
     puede faltar. */
  const face = 'surface-card flex h-full w-full flex-col overflow-y-auto p-6';

  return (
    <FlipCard
      axis="y"
      width="100%"
      height="var(--principle-card-h)"
      radius="var(--card-glass-radius, 1.25rem)"
      className="principle-card"
      /* La sombra de apoyo va en VIOLETA de marca, no en el negro neutro que
         trae el componente. No es gusto: las dos capas EXTERNAS de la receta
         de `.surface-card` —el resplandor violeta y la sombra de contacto—
         las recorta `.flip-card__face { overflow: hidden }`, que hace falta
         para que el radio sobreviva en 3D. Sin esto la fila de principios
         perdia el halo violeta que la fila de scrapers de abajo si tiene y lo
         cambiaba por gris: el material rimaba, el contorno no. */
      shadowColor="var(--color-brand-violet)"
      shadowOpacity={0.35}
      rootAsButton={false}
      flipped={flipped}
      onFlipChange={setFlipped}
      tiltMax={12}
      hoverScale={1.03}
      stiffness={170}
      damping={20}
      glareOpacity={0.22}
      front={
        <div className={face}>
          <GlassGlyph name={glyph} />
          <h2 className="mt-5 text-lg font-semibold text-[var(--text-strong)]">
            {principle.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{principle.hook}</p>
          <FlipButton
            ref={frontBtn}
            label={flipHint}
            expanded={flipped}
            controls={bodyId}
            onToggle={girarCon(true)}
          />
        </div>
      }
      back={
        /* El titulo NO se repite en el dorso: dos h2 con el mismo texto por
           card ensucian el esquema de encabezados. Quien llego hasta aca lo
           hizo desde la cara de adelante, que lo tiene. */
        <div className={face}>
          {/* Centrado vertical, y no arriba como el frente: medido, el cuerpo
              ocupa 47-69px de los 192px utiles, asi que pegado arriba dejaba
              hasta 113px de nada debajo. Quien giro la card pago un gesto y
              recibia una card medio vacia. */}
          <div className="flex flex-1 items-center">
            <p id={bodyId} className="text-sm leading-relaxed text-[var(--text)]">
              {principle.body}
            </p>
          </div>
          <FlipButton
            ref={backBtn}
            label={flipHint}
            expanded={flipped}
            controls={bodyId}
            onToggle={girarCon(false)}
          />
        </div>
      }
    />
  );
}

export function PrincipleCards({
  principles,
  flipHint,
}: {
  principles: Principle[];
  flipHint: string;
}): React.ReactElement {
  return (
    /* `gap-4` y no `gap-8`: es el mismo gap que la grilla de scrapers
       destacados de abajo (page.tsx), y las dos viven en el mismo
       `max-w-7xl`. Con gap-8 las columnas median 389px contra 400px y
       las dos filas de cards quedaban desalineadas 11px en una pagina
       donde se leen como una sola cuadricula. De paso ensancha la
       columna en la banda `md`, que es el peor caso de alto. */
    <div className="grid gap-4 md:grid-cols-3">
      {principles.map((p, i) => (
        <PrincipleCard
          key={p.title}
          principle={p}
          glyph={GLYPHS[i] ?? 'shield'}
          flipHint={flipHint}
        />
      ))}
    </div>
  );
}
