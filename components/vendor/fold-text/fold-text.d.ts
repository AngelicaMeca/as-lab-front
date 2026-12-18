import type { CSSProperties } from 'react';

/* Tipos para el FoldText vendorizado. Igual que `ghost-fibers.d.ts`: el .jsx
   es de terceros y se reemplaza entero, asi que los tipos van al lado en vez
   de dentro. `delay` es el cambio 2 del encabezado del .jsx. */

export interface FoldTextProps {
  text?: string;
  splitBy?: 'char' | 'word' | 'line';
  hinge?: 'top' | 'bottom' | 'left' | 'right';
  foldStyle?: 'paper' | 'blinds' | 'flip';
  duration?: number;
  stagger?: number;
  staggerFrom?: 'start' | 'center' | 'end' | 'edges' | 'random';
  foldAngle?: number;
  ease?: string;
  perspective?: number;
  creaseShading?: number;
  trigger?: 'mount' | 'hover' | 'scroll' | 'loop';
  loopDelay?: number;
  hoverRefold?: boolean;
  refoldRadius?: number;
  refoldAngle?: number;
  fontSize?: string | number;
  fontWeight?: string | number;
  color?: string;
  delay?: number;
  className?: string;
  style?: CSSProperties;
}

declare function FoldText(props: FoldTextProps): React.ReactElement;
export default FoldText;
