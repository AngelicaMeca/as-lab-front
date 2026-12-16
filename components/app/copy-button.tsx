'use client';

import * as React from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Boton de copiar al portapapeles.
 *
 * Es el unico trozo de cliente de la tabla del historial: asi la tabla entera
 * sigue siendo un componente de servidor y no viaja al navegador.
 *
 * `aria-live` en el aviso de copiado, no solo el cambio de icono: el icono es
 * aria-hidden, asi que sin esto un lector de pantalla no se enteraria nunca de
 * que la accion funciono. Es confirmacion de una accion, que es justamente
 * para lo que existe `role="status"`.
 */
export function CopyButton({
  value,
  label,
  copiedLabel,
  className,
}: {
  value: string;
  label: string;
  copiedLabel: string;
  className?: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // Si el componente se desmonta antes de los 2 s (cambio de pagina en la
  // tabla), el timeout seguiria vivo y escribiria estado en un componente que
  // ya no existe.
  React.useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Sin permiso de portapapeles (o sin HTTPS) no hay nada que hacer, y
      // menos un alert: el ID sigue visible y se puede seleccionar a mano.
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        aria-label={label}
        title={label}
        className={cn(
          'rounded p-1 text-[var(--text-muted)] transition-colors',
          'hover:bg-[var(--surface-sunken)] hover:text-[var(--text-strong)]',
          className,
        )}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-health-healthy" aria-hidden />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden />
        )}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? copiedLabel : ''}
      </span>
    </>
  );
}
