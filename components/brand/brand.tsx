import * as React from 'react';
import { cn } from '@/lib/utils';

/* ============================================================================
   FIRMAS VISUALES DE AUTOSCRAPING
   ----------------------------------------------------------------------------
   Las marcas reconocibles de autoscraping.com, encapsuladas. Un componente
   pide <BrandBar /> en vez de reescribir el gradiente de tres paradas a mano,
   que es exactamente como dos frontends del mismo producto terminan con dos
   violetas distintos.

   TODAS son para la ZONA PUBLICA. En la zona app (dashboard, admin) no se usan:
   ahi el hilo lo lleva el acento violeta y nada mas. Ver app/globals.css.
   ========================================================================= */

/** Barra de 3 paradas violeta → rosa → ambar. La firma mas reconocible. */
export function BrandBar({ className }: { className?: string }) {
  return <div aria-hidden className={cn('brand-bar h-1 w-full', className)} />;
}

/**
 * Azulejo de icono con gradiente violeta y glow.
 * En la web es w-14 h-14 rounded-2xl con shadow-purple-500/25.
 */
export function IconTile({
  children,
  className,
  size = 'md',
}: {
  children: React.ReactNode;
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div
      aria-hidden
      className={cn(
        'brand-tile flex shrink-0 items-center justify-center rounded-[var(--radius-tile)] text-white',
        size === 'md' ? 'h-14 w-14' : 'h-9 w-9',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Titulo con degradado recortado, como los headings de la web. */
export function GradientText({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <span className={cn('brand-clip-text', className)}>{children}</span>;
}

/**
 * Campo de orbes borrosos para dar profundidad al fondo oscuro.
 * Decorativo y nada mas: aria-hidden, pointer-events-none, y se apaga con
 * prefers-reduced-motion porque no aporta informacion.
 */
export function OrbField() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="brand-orb -left-24 top-[-6rem] h-80 w-80 bg-brand-violet/25" />
      <div className="brand-orb right-[-8rem] top-24 h-96 w-96 bg-brand-indigo/20" />
      <div className="brand-orb bottom-[-10rem] left-1/3 h-80 w-80 bg-brand-pink/20" />
    </div>
  );
}
