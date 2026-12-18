import * as React from 'react';
import { cn } from '@/lib/utils';

/* ============================================================================
   GLASS GLYPH — el icono 3D de vidrio de la zona publica
   ----------------------------------------------------------------------------
   Reemplaza al `IconTile` + icono de lucide en las cards de principios de la
   landing. La diferencia no es el dibujo: es el MATERIAL.

   `IconTile` es `.brand-tile`, o sea vidrio con RELLENO VIOLETA de marca. Eso
   lo vuelve un azulejo de color con un glifo encima. Aca el cuerpo es vidrio
   transparente: `.glass-edge` pone el bisel, el espesor y la dispersion
   rosa/azul del canto, y el relleno translucido lo pone la clase propia. El
   glifo flota adentro, y cuando la card se inclina se atrasa respecto del
   cuerpo: ese desfase es lo que lo hace leer como un objeto y no como una
   calcomania.

   SIN `.glass-clear`, que es lo primero que uno pondria. Esa clase trae
   `backdrop-filter`, y aca no puede desenfocar nada: el prisma vive adentro
   de la cara de la card, que YA tiene `backdrop-filter` y por eso es un
   Backdrop Root. Un `backdrop-filter` anidado solo ve lo que se pinta dentro
   de ese root, o sea el relleno plano de la propia card. Desenfocar un
   relleno plano devuelve el relleno plano: cero resultado visual, y tres
   capas compuestas mas que se vuelven a rasterizar en cada frame mientras el
   glifo se mueve, en la unica pagina que tiene que indexar y convertir.
   De paso se va el `:hover` de `.glass-clear`, que encendia un elemento
   decorativo justo donde el diseño pide que se ATRASE, no que se prenda.

   El parallax es CSS puro y NO toca el componente vendorizado: FlipCard ya
   publica la posicion del cursor como `--fc-gx` / `--fc-gy` en su rotor para
   su propio brillo, y el glifo las lee de ahi. Ver `.glass-glyph__mark` en
   app/globals.css.

   `aria-hidden` a proposito: el significado lo lleva el titulo de la card. Un
   icono que repite el titulo es ruido para quien usa lector de pantalla.
   ========================================================================= */

export type GlassGlyphName = 'shield' | 'bolt' | 'brackets';

/* Trazo fino a proposito: el peso visual lo tiene que llevar el vidrio, no la
   linea. Un stroke grueso convierte el prisma en un marco. */
const MARKS: Record<GlassGlyphName, React.ReactNode> = {
  /* Catalogo honesto: escudo con tilde. */
  shield: (
    <>
      <path d="M12 3.2 19.5 6v5.2c0 4.3-3 7.3-7.5 8.6-4.5-1.3-7.5-4.3-7.5-8.6V6z" />
      <path d="m8.9 11.8 2.3 2.3 4.1-4.4" />
    </>
  ),
  /* Corridas a demanda: rayo. */
  bolt: (
    <>
      <path d="M13.6 2.8 5.9 13.4h4.8l-.9 7.8 7.7-10.9h-4.8z" />
    </>
  ),
  /* API y agentes: llaves de codigo con una barra al medio. */
  brackets: (
    <>
      <path d="M9.2 5.4 4.6 12l4.6 6.6" />
      <path d="M14.8 5.4 19.4 12l-4.6 6.6" />
      <path d="M13.1 4.6 10.9 19.4" />
    </>
  ),
};

export function GlassGlyph({
  name,
  className,
}: {
  name: GlassGlyphName;
  className?: string;
}): React.ReactElement {
  return (
    <span aria-hidden className={cn('glass-glyph', className)}>
      <span className="glass-glyph__body glass-edge" />
      <svg
        className="glass-glyph__mark"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {MARKS[name]}
      </svg>
    </span>
  );
}
