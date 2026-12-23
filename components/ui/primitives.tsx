import * as React from 'react';
import { cn } from '@/lib/utils';

/* ============================================================================
   PRIMITIVAS
   ----------------------------------------------------------------------------
   Construidas SOLO sobre los tokens de app/globals.css. Ninguna escribe un hex.
   Por eso las mismas primitivas sirven en la zona publica (oscura, con marca)
   y en la zona app (clara, sobria): leen las variables de superficie que define
   el contenedor con data-zone.
   ========================================================================= */

type ButtonVariant = 'brand' | 'solid' | 'outline' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

const buttonBase =
  'inline-flex items-center justify-center gap-2 font-medium rounded-full ' +
  'transition-[background-color,border-color,opacity,transform] duration-200 ' +
  'disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap';

const buttonVariants: Record<ButtonVariant, string> = {
  // Accion principal. El gradiente de marca, igual que los CTA de la web.
  brand: 'brand-tile text-white hover:brightness-110 active:scale-[0.98]',
  solid: 'bg-[var(--text-strong)] text-[var(--surface)] hover:opacity-90',
  // Vidrio transparente, el "Secondary" de la referencia Clear Glass.
  outline: 'glass-clear glass-edge text-[var(--text-strong)]',
  ghost: 'text-[var(--text)] hover:bg-[var(--surface-sunken)]',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-5 text-sm',
  lg: 'h-12 px-7 text-base',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'solid', size = 'md', ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)}
      {...props}
    />
  ),
);
Button.displayName = 'Button';

/** Misma apariencia que Button pero para navegacion. Acepta cualquier <a>. */
export function ButtonLink({
  className,
  variant = 'solid',
  size = 'md',
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <a
      className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)}
      {...props}
    />
  );
}

export function Badge({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
        /* `--text` y no `--text-muted`. Medido: en la zona publica
           `--text-muted` es blanco al 58% de ALFA, no un gris opaco.
           Compuesto sobre la superficie de una card deja estas pastillas de
           12px en 4,03:1, abajo del 4,5 de WCAG 1.4.3. `--text`, que es el
           mismo blanco al 86%, las lleva a ~6:1 y siguen leyendose como
           secundarias, que es lo que un badge tiene que ser.

           El alfa es justamente lo que lo hacia invisible al ojo y a una
           medicion ingenua: un token que PARECE un color plano y en realidad
           depende de lo que tenga debajo. */
        'border border-[var(--surface-border)] text-[var(--text)]',
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn('block text-sm font-medium text-[var(--text-strong)]', className)}
      {...props}
    />
  );
}

/*
 * OJO con `focus:outline-none`: NO va aca, y sacarlo fue un arreglo, no un
 * descuido.
 *
 * `app/globals.css` define `:focus-visible { outline: 2px solid ... }` dentro
 * de `@layer base` y lo comenta como obligatorio (RNF-USA-02, WCAG 2.1 AA).
 * Pero `focus:outline-none` compila dentro de `@layer utilities`, que va
 * DESPUES de `base` en el orden de capas, y una capa posterior gana sin
 * importar la especificidad. O sea que mientras estuvo aca, el anillo de foco
 * global no se aplicaba a ningun Input, Textarea ni Select del producto: el
 * unico indicador de foco era el borde de 1px cambiando de color, que es color
 * como unico portador de un estado.
 *
 * El borde de acento se queda porque refuerza; el anillo es el que acarrea.
 */
const fieldBase =
  'w-full rounded-xl border border-[var(--surface-border)] bg-[var(--surface)] ' +
  'px-3 py-2 text-sm text-[var(--text-strong)] placeholder:text-[var(--text-muted)] ' +
  'transition-colors focus:border-[var(--accent)] ' +
  'disabled:opacity-50 disabled:cursor-not-allowed';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn(fieldBase, className)} {...props} />,
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(fieldBase, 'font-mono text-xs leading-relaxed', className)} {...props} />
));
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select ref={ref} className={cn(fieldBase, 'cursor-pointer', className)} {...props} />
  ),
);
Select.displayName = 'Select';

/**
 * Aviso. `tone` mapea a tokens de salud, nunca a colores de marca.
 *
 * Los tonos salen de variables y NO de opacidades fijas (`/10`, `/35`) porque
 * la calibracion depende de la superficie: un tinte al 10% se ve sobre blanco
 * y desaparece sobre navy, donde el aviso de error quedaba siendo la senal mas
 * debil de la pantalla. Cada zona define su version en globals.css.
 *
 * `CalloutIcon` existe por la misma razon: el icono es un grafico informativo
 * y WCAG 1.4.11 le pide 3:1. El rojo de estado puro no lo alcanza sobre navy,
 * asi que la zona publica usa una mezcla mas clara. Usalo en vez de pintar el
 * icono a mano con un token de salud.
 */
export function Callout({
  tone = 'info',
  children,
  className,
}: {
  tone?: 'info' | 'warning' | 'danger';
  children: React.ReactNode;
  className?: string;
}) {
  /* Sin borde, a pedido: el aviso se apoya solo en el tinte de fondo.
   *
   * Lo que sostiene RNF-USA-02 —que el color no sea el unico portador— no era
   * el borde sino el ICONO y el texto, que siguen intactos: un lector de
   * pantalla nunca vio ese borde, y quien no distingue el tinte igual lee
   * "Este scraper se puede ejecutar, pero nadie verifico...". El borde era
   * enfasis, no informacion.
   *
   * El tinte sube de 10% a 14% sobre claro y de 22% a 26% sobre oscuro (ver
   * globals.css): sin el borde que lo encuadraba, el fondo tiene que separar
   * el aviso del papel por si solo. */
  const tones = {
    info: 'bg-[var(--surface-sunken)] text-[var(--text)]',
    warning: 'bg-[var(--callout-warning-bg)] text-[var(--text-strong)]',
    danger: 'bg-[var(--callout-danger-bg)] text-[var(--text-strong)]',
  } as const;

  return (
    <div className={cn('flex gap-2.5 rounded-xl px-3.5 py-3 text-sm', tones[tone], className)}>
      {children}
    </div>
  );
}

/** El icono de un Callout, con el contraste calibrado por zona. */
export function CalloutIcon({
  tone,
  icon: Icon,
  className,
}: {
  tone: 'warning' | 'danger';
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  className?: string;
}) {
  const colors = {
    warning: 'text-[var(--callout-warning-icon)]',
    danger: 'text-[var(--callout-danger-icon)]',
  } as const;

  return <Icon aria-hidden className={cn('mt-0.5 h-4 w-4 shrink-0', colors[tone], className)} />;
}
