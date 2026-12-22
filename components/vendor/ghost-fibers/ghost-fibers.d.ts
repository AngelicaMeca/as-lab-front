/* Tipos para el componente vendorizado `ghost-fibers.jsx`.
   El .jsx no se typechequea (`checkJs` esta apagado); este archivo le da
   tipos al sitio donde se importa, que es lo unico que nos importa.
   Solo declara las props que usamos; el original acepta varias mas. */

import type { ComponentPropsWithoutRef } from 'react';

export interface GhostFibersProps extends Omit<ComponentPropsWithoutRef<'div'>, 'color'> {
  glowColor?: string;
  lineColor?: string;
  secondaryColor?: string;
  gradient?: 'depth' | 'along' | 'across';
  layers?: number;
  waves?: number;
  twist?: number;
  threads?: number;
  volume?: number;
  spread?: number;
  scale?: number;
  rotation?: number;
  perspective?: number;
  density?: number;
  thickness?: number;
  fiberStyle?: 'dots' | 'dashes' | 'lines';
  tips?: number;
  foldGlow?: number;
  speed?: number;
  flow?: number;
  rollSpeed?: number;
  depthOfField?: number;
  focusDepth?: number;
  particles?: number;
  sparkle?: number;
  glow?: number;
  brightness?: number;
  vignette?: number;
  grain?: number;
  mouseInteraction?: boolean;
  hoverEffect?: 'focus' | 'part' | 'none';
  mouseStrength?: number;
  pulseOnClick?: boolean;
  intro?: boolean;
  lightMode?: boolean;
  paused?: boolean;
  dpr?: number;
  className?: string;
}

declare const GhostFibers: (props: GhostFibersProps) => JSX.Element;
export default GhostFibers;
