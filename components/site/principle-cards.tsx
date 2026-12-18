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
   no lo detecta —sale en runtime, con HTTP 200 en la mano—. Si algun dia esta
   firma necesita mas texto, se agregan props de string, no `t`.

   EL VIDRIO NO SE DEFINE ACA. Las dos caras llevan `surface-card`, que es la
   unica receta de vidrio del repo (ver app/globals.css). Lo que esta seccion
   ajusta es un TOKEN sobre el dorso, no un segundo box-shadow.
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
   lucide es justamente lo que esta seccion saco.

   Va con TEXTO al lado, no solo. Una flecha sola deja la affordance a cargo de
   un dibujo de 14px; `flipHint` la dice con palabras (RNF-USA-02: el color
   —y la forma— nunca es el unico portador). */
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

function Hint({ label }: { label: string }) {
  return (
    <span className="mt-auto flex items-center justify-end gap-1.5 pt-4 text-xs font-medium text-[var(--text-muted)]">
      {label}
      <FlipMark />
    </span>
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
    <div className="grid gap-8 md:grid-cols-3">
      {principles.map((p, i) => (
        <FlipCard
          key={p.title}
          axis="y"
          width="100%"
          height="var(--principle-card-h)"
          radius="var(--card-glass-radius, 1.25rem)"
          className="principle-card"
          /* El nombre accesible lleva el titulo Y que la card gira: sin lo
             segundo, un `role="button"` que anuncia solo un titulo no dice
             que hacer con el. La cara actual la lleva `aria-pressed`. */
          ariaLabel={`${p.title} — ${flipHint}`}
          tiltMax={12}
          hoverScale={1.03}
          stiffness={170}
          damping={20}
          glareOpacity={0.22}
          front={
            <div className="surface-card flex h-full w-full flex-col p-6">
              <GlassGlyph name={GLYPHS[i] ?? 'shield'} />
              <h2 className="mt-5 text-lg font-semibold text-[var(--text-strong)]">{p.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">{p.hook}</p>
              <Hint label={flipHint} />
            </div>
          }
          back={
            /* El titulo NO se repite en el dorso: dos h2 con el mismo texto
               por card ensucian el esquema de encabezados de la pagina. Para
               quien usa lector de pantalla el contexto lo da el `aria-label`
               de la card, que no cambia al girar. */
            <div className="surface-card flex h-full w-full flex-col p-6">
              <p className="text-sm leading-relaxed text-[var(--text)]">{p.body}</p>
              <Hint label={flipHint} />
            </div>
          }
        />
      ))}
    </div>
  );
}
