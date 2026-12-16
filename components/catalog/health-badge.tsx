import { AlertTriangle, CircleCheck, CircleHelp, CircleX } from 'lucide-react';
import type { Health, HealthSource } from '@/lib/contract/scrapers';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import { Callout } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

/* ============================================================================
   SALUD DEL SCRAPER
   ----------------------------------------------------------------------------
   Doc §11.6 y principio 2 ("catalogo honesto"): la salud es informacion de
   primera clase, no un detalle. Va en la tarjeta, en el detalle y decide si el
   scraper se puede ejecutar.

   El color NO es el unico portador: cada estado trae su icono y su texto. Un
   usuario con daltonismo tiene que poder distinguir verificado de roto
   (RNF-USA-02, WCAG 2.1 AA).
   ========================================================================= */

/*
 * El color va al relleno y al borde; la LETRA usa la tinta del token.
 *
 * El icono y el texto ya hacian que el color no fuera el unico portador, pero
 * no alcanzaba: el rojo de estado como texto da 3,7:1 sobre navy y el gris
 * 3,6:1, los dos abajo del 4,5:1 que pide WCAG 1.4.3 para texto chico. La
 * tinta la define cada zona en globals.css, asi que este componente no sabe
 * si esta sobre navy o sobre blanco.
 */
const config = {
  healthy: { icon: CircleCheck, className: 'border-health-healthy/35 bg-health-healthy/10 text-health-healthy-ink' },
  degraded: { icon: AlertTriangle, className: 'border-health-degraded/35 bg-health-degraded/10 text-health-degraded-ink' },
  broken: { icon: CircleX, className: 'border-health-broken/35 bg-health-broken/10 text-health-broken-ink' },
  unknown: { icon: CircleHelp, className: 'border-health-unknown/35 bg-health-unknown/10 text-health-unknown-ink' },
} as const satisfies Record<Health, { icon: typeof CircleCheck; className: string }>;

export function HealthBadge({
  health,
  t,
  className,
}: {
  health: Health;
  t: Dictionary;
  className?: string;
}) {
  const { icon: Icon, className: tone } = config[health];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        tone,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {t.health[health]}
    </span>
  );
}

/**
 * Doc RF-CAT-02: el 🟡 se publica pero "con aviso visible". Esta es la unica
 * implementacion de ese aviso, para que diga lo mismo en todas las pantallas.
 */
export function HealthWarning({
  health,
  healthSource,
  t,
}: {
  health: Health;
  /** Ver healthSourceSchema: cambia el aviso, no el dato. */
  healthSource: HealthSource;
  t: Dictionary;
}) {
  if (health === 'healthy') return null;

  // Cuando la API no reporta salud, "no paso el chequeo" seria falso: no hay
  // chequeo. Y decir "no se puede ejecutar" seria falso tambien, porque el
  // backend si lo ejecuta. El aviso tiene que decir exactamente eso.
  if (healthSource === 'unreported') {
    return (
      <Callout tone="warning">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>{t.health.unreportedWarning}</span>
      </Callout>
    );
  }

  const tone = health === 'degraded' ? 'warning' : 'danger';
  const message =
    health === 'degraded'
      ? t.health.degradedWarning
      : health === 'broken'
        ? t.health.brokenWarning
        : t.health.unknownWarning;

  return (
    <Callout tone={tone}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </Callout>
  );
}
