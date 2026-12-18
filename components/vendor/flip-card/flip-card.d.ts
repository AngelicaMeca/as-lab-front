/* Tipos para el componente vendorizado `flip-card.jsx`.
   El .jsx no se typechequea (`checkJs` esta apagado); este archivo le da
   tipos al sitio donde se importa, que es lo unico que nos importa.
   Solo declara las props que usamos; el original acepta varias mas. */

import type { ReactNode } from 'react';

export interface FlipCardProps {
  front?: ReactNode;
  back?: ReactNode;
  /** Controlado: `true` muestra el dorso. Omitirlo deja que la card se maneje sola. */
  flipped?: boolean;
  defaultFlipped?: boolean;
  onFlipChange?: (flipped: boolean) => void;
  axis?: 'y' | 'x';
  flipOnClick?: boolean;
  draggable?: boolean;
  dragDistance?: number;
  tilt?: boolean;
  tiltMax?: number;
  glare?: boolean;
  glareOpacity?: number;
  hoverScale?: number;
  perspective?: number;
  stiffness?: number;
  damping?: number;
  /* Cambio 3 del vendorizado: un numero es px, un string pasa tal cual.
     Asi la card entra en una grilla ('100%') y su alto sale de un token
     ('var(--principle-card-h)') en vez de estar clavado en 400px. */
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  background?: string;
  color?: string;
  shadow?: boolean;
  shadowColor?: string;
  shadowOpacity?: number;
  disabled?: boolean;
  /** Nombre accesible. La cara la lleva `aria-pressed`. Solo con `rootAsButton`. */
  ariaLabel?: string;
  /* Cambio 5 del vendorizado: `false` saca `role="button"` y su semantica de
     la raiz, porque un `role="button"` vuelve PRESENTACIONALES a sus hijos y
     borra el texto de las caras del arbol de accesibilidad. Quien lo apague
     tiene que poner un boton real adentro de las caras. */
  rootAsButton?: boolean;
  className?: string;
}

declare const FlipCard: (props: FlipCardProps) => JSX.Element;
export default FlipCard;
