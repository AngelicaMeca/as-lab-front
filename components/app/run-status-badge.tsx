import * as React from 'react';
import { AlertTriangle, Ban, Check, Clock, Loader2, X } from 'lucide-react';
import { runTone, type RunStatus, type RunTone } from '@/lib/contract/runs';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import { cn } from '@/lib/utils';

/* ============================================================================
   BADGE DE ESTADO DE CORRIDA
   ----------------------------------------------------------------------------
   Dos arreglos sobre el brief de diseno, los dos de fondo y no de estilo:

   1. EL TEXTO. El brief genera la etiqueta con
      `status.charAt(0).toUpperCase() + status.slice(1)`, que sobre
      FAILED_LAUNCH escribe "Failed_LAUNCH" en la pantalla de un cliente. Aca
      la etiqueta sale del diccionario, asi que ademas esta traducida.

   2. EL COLOR NO VIAJA SOLO. Cada tono lleva su propio ICONO, distinto de los
      demas, y el texto completo del estado (RNF-USA-02, regla 7 de CLAUDE.md).
      Importa en esta tabla mas que en cualquier otra pantalla: quien no
      distingue rojo de verde tiene que poder barrer una columna de ocho filas
      y encontrar la que fallo.

   Los colores salen de los tokens de SALUD y no de los de marca, con una sola
   excepcion: "en curso" usa el violeta, porque globals.css reserva el violeta
   de la zona app justamente para accion y estado, y porque pintar "corriendo"
   de ambar lo haria leer como un problema cuando es lo normal.
   ========================================================================= */

/*
 * Relleno y borde con el color de estado; la LETRA con su tinta.
 *
 * No son el mismo valor y no pueden serlo: como texto de 12px, el verde de
 * estado da 3,3:1 sobre blanco y 2,8:1 sobre esta misma pildora cuando la
 * fila esta bajo el mouse. Los cuatro colores de salud fallaban igual; el
 * unico que pasaba era `running`, justamente porque ya usaba una tinta.
 */
const TONE_STYLES: Record<RunTone, string> = {
  pending: 'border-health-unknown/35 bg-health-unknown/10 text-health-unknown-ink',
  // Crawlos pinta "Running" con el ambar, no con el violeta:
  // es el unico estado que usa el color de acento. Se respeta, con la letra
  // oscura en vez de blanca —blanco sobre ese ambar da 2,28:1.
  running: 'border-transparent bg-[var(--app-amber)] text-[var(--app-ink-on-amber)]',
  ok: 'border-health-healthy/35 bg-health-healthy/10 text-health-healthy-ink',
  partial: 'border-health-degraded/35 bg-health-degraded/10 text-health-degraded-ink',
  failed: 'border-health-broken/35 bg-health-broken/10 text-health-broken-ink',
  stopped: 'border-health-unknown/35 bg-health-unknown/10 text-health-unknown-ink',
};

const TONE_ICONS: Record<RunTone, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = {
  pending: Clock,
  running: Loader2,
  ok: Check,
  partial: AlertTriangle,
  failed: X,
  // Detenida a mano. Ban y no X: una corrida cancelada no es una que fallo, y
  // el brief las pintaba las dos con la misma X en dos rojos distintos, que es
  // pedirle al ojo que distinga dos rojos para saber de quien fue la culpa.
  stopped: Ban,
};

export function RunStatusBadge({ status, t, className }: { status: RunStatus; t: Dictionary; className?: string }) {
  const tone = runTone(status);
  const Icon = TONE_ICONS[tone];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold',
        TONE_STYLES[tone],
        className,
      )}
    >
      <Icon className={cn('h-3.5 w-3.5 shrink-0', tone === 'running' && 'animate-spin')} aria-hidden />
      {t.runs.status[status]}
    </span>
  );
}
