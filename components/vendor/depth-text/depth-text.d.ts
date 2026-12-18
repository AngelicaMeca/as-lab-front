import type { CSSProperties } from 'react';

/* Tipos para el DepthText vendorizado. Igual que `fold-text.d.ts` y
   `ghost-fibers.d.ts`: el .jsx es de terceros y se reemplaza entero, asi que
   los tipos van al lado en vez de dentro. */

export interface DepthTextProps {
  text?: string;
  layers?: number;
  depth?: number;
  faceColor?: string;
  depthColor?: string;
  gradientDepth?: boolean;
  tilt?: number;
  pointerTracking?: boolean;
  smoothing?: number;
  perspective?: number;
  autoOrbit?: boolean;
  orbitSpeed?: number;
  hoverPush?: number;
  float?: boolean;
  fontSize?: string | number;
  fontWeight?: number | string;
  shadow?: boolean;
  outline?: boolean;
  intro?: boolean;
  className?: string;
  style?: CSSProperties;
}

declare function DepthText(props: DepthTextProps): React.ReactElement;
export default DepthText;
