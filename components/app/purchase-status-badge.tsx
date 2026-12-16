import * as React from 'react';
import { AlertTriangle, Check, Clock, HelpCircle, Undo2 } from 'lucide-react';
import type { PurchaseStatus } from '@/lib/contract/billing';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import { cn } from '@/lib/utils';

/* ============================================================================
   BADGE DE ESTADO DE COMPRA
   ----------------------------------------------------------------------------
   La pildora del brief (seccion 10): `rounded-full px-2.5 py-1 text-xs
   font-semibold` con un punto de 6px antes del texto.

   Dos cosas distintas, por la misma razon que en el badge de corridas:

   · EL PUNTO ES UN ICONO. Un punto de color de 6px es color como unico
     portador (RNF-USA-02). Cada estado lleva su propio icono y su texto.
   · EL RELLENO Y LA LETRA NO SON EL MISMO COLOR. A 12px el verde de estado no
     llega a 4,5:1 sobre el relleno claro, asi que la letra usa su tinta.

   Es dinero: alguien tiene que poder barrer la columna y encontrar la que
   fallo sin distinguir un rojo de un ambar.
   ========================================================================= */

const STATUS_STYLES: Record<PurchaseStatus, string> = {
  paid: 'border-health-healthy/35 bg-health-healthy/10 text-health-healthy-ink',
  pending: 'border-health-degraded/35 bg-health-degraded/10 text-health-degraded-ink',
  failed: 'border-health-broken/35 bg-health-broken/10 text-health-broken-ink',
  refunded: 'border-[var(--app-violet-ink)]/40 bg-[var(--app-violet)]/10 text-[var(--app-violet-ink)]',
  unknown: 'border-health-unknown/35 bg-health-unknown/10 text-health-unknown-ink',
};

const STATUS_ICONS: Record<PurchaseStatus, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = {
  paid: Check,
  pending: Clock,
  failed: AlertTriangle,
  refunded: Undo2,
  unknown: HelpCircle,
};

export function PurchaseStatusBadge({
  status,
  t,
  className,
}: {
  status: PurchaseStatus;
  t: Dictionary;
  className?: string;
}) {
  const Icon = STATUS_ICONS[status];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold',
        STATUS_STYLES[status],
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
      {t.invoices.status[status]}
    </span>
  );
}
