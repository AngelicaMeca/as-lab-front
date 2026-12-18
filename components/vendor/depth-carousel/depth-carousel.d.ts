import type { CSSProperties, ReactElement, ReactNode } from 'react';

/* Tipos para el DepthCarousel vendorizado. Igual que `fold-text.d.ts` y
   `ghost-fibers.d.ts`: el .jsx es de terceros y se reemplaza entero, asi que
   los tipos van al lado en vez de dentro.

   `content` no esta en el componente original: es el cambio 3 del encabezado
   del .jsx, el que deja poner texto donde el original solo aceptaba fotos. */

export interface DepthCarouselItem {
  image?: string;
  alt?: string;
  content?: ReactNode;
}

export interface DepthCarouselLabels {
  group?: string;
  slide?: string;
  prev?: string;
  next?: string;
  list?: string;
  /** Prefijo; el componente le agrega el numero: `${goTo} 3`. */
  goTo?: string;
}

export interface DepthCarouselProps {
  items?: Array<string | DepthCarouselItem>;
  cardWidth?: number;
  cardHeight?: number;
  radius?: number;
  tint?: string;
  depth?: number;
  spread?: number;
  tilt?: number;
  tiltDirection?: 'left' | 'right';
  perspective?: number;
  visibleCards?: number;
  falloff?: number;
  blur?: number;
  duration?: number;
  ease?: string;
  autoplay?: boolean;
  autoplayDelay?: number;
  loop?: boolean;
  showControls?: boolean;
  showIndicators?: boolean;
  labels?: DepthCarouselLabels;
  onChange?: (index: number, item: DepthCarouselItem) => void;
  className?: string;
  style?: CSSProperties;
}

declare function DepthCarousel(props: DepthCarouselProps): ReactElement;
export default DepthCarousel;
