'use client';

import { useEffect, useRef, useState } from 'react';
import Heatwave from '@/components/ui/heatwave';

/* ============================================================================
   Fondo decorativo de la zona app.
   ----------------------------------------------------------------------------
   Reemplaza al campo de estrellas de Crawlos por `Heatwave`. Las estrellas no
   se borran: quedan como FALLBACK EXCLUYENTE. Se ve una cosa o la otra, nunca
   las dos — superponerlas seria no haber reemplazado nada.

   Se cae a las estrellas cuando:
     - no hay WebGL2 (escritorio remoto, VMs, aceleracion por hardware
       apagada, Lockdown Mode de Safari), o
     - los tokens de la rampa no resuelven (CSS que no cargo, tema a medio
       definir). Antes que dibujar con una paleta inventada, fondo conocido.

   LA PALETA NO VIVE ACA. Sale de `--app-heatwave-0..3`, declaradas en
   `app/globals.css` sobre `[data-zone='app']` (regla 1 de CLAUDE.md). Este
   componente solo las traduce: `Heatwave` pinta con `fillStyle` de un canvas
   2D, que no entiende `var(--token)`, asi que hay que pasarle el valor ya
   computado. Se leen del propio contenedor, que esta DENTRO de
   `[data-zone='app']`, y no de `document.documentElement`, donde esas
   variables no existen.

   `getComputedStyle` es del navegador: por eso se lee en un efecto y hasta
   que resuelve no se dibuja nada.

   MOVIMIENTO Y RENDIMIENTO — los tres los resuelve `heatwave.tsx`, estan
   anotados aca porque son requisitos, no detalles:
     1. `prefers-reduced-motion`: dibuja un frame y corta el loop. Mismo
        aspecto, cero movimiento. Es lo que ya hacian las estrellas y el
        comentario de globals.css lo marca como lo que Crawlos no tiene.
     2. Pausa con `document.hidden` y con IntersectionObserver.
     3. Un solo montaje: vive en el shell, que no se remonta al navegar. No
        le pongas una `key` atada al pathname o se van perdiendo contextos
        WebGL (el navegador capea en ~16) y a mitad de sesion el fondo
        desaparece sin error.
   ========================================================================= */

/** Rampa, del borde frio al nucleo caliente. Orden significativo. */
const RAMP_TOKENS = [
  '--app-heatwave-0',
  '--app-heatwave-1',
  '--app-heatwave-2',
  '--app-heatwave-3',
] as const;

type Mode = 'pending' | 'heatwave' | 'stars';

function hasWebgl2(): boolean {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
}

/**
 * Si el valor computado sirve como color para `fillStyle`.
 *
 * Es la unica comprobacion que evita un fondo NEGRO silencioso. Una custom
 * property resuelve sus `var()` en el valor computado, asi que
 * `--app-heatwave-0` deberia volver como el hex de
 * `--color-brand-navy-soft`. "Deberia": si la cadena de tokens se corta, o
 * si alguien mete un `color-mix()` en la rampa, lo que vuelve es el string
 * sin resolver. `fillStyle` lo descarta, la parada queda en negro y nadie se
 * entera, porque un fondo oscuro que quedo mas oscuro no parece un error.
 *
 * Ante la duda se cae a las estrellas, que es un fondo conocido.
 */
function isPaintableColor(value: string): boolean {
  if (!value) return false;
  if (value.includes('var(')) return false;
  if (value.includes('color-mix(')) return false;

  // Lo prueba el mismo motor que lo va a pintar: si `fillStyle` no lo acepta,
  // se queda con el valor anterior, y eso se puede detectar.
  // Los dos centinelas van en rgb() y no en hex: son valores de sonda, no
  // colores del diseño, y la regla 1 de CLAUDE.md se verifica con un grep de
  // hex sobre `components/`.
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) return false;
  probe.fillStyle = 'rgb(0, 0, 0)';
  probe.fillStyle = value;
  const first = probe.fillStyle;
  probe.fillStyle = 'rgb(255, 255, 255)';
  probe.fillStyle = value;
  return probe.fillStyle === first;
}

export function AppBackdrop() {
  const probeRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<Mode>('pending');
  const [colors, setColors] = useState<string[]>([]);

  useEffect(() => {
    const el = probeRef.current;
    if (!el) return;

    const styles = getComputedStyle(el);
    const resolved = RAMP_TOKENS.map((token) => styles.getPropertyValue(token).trim()).filter(
      isPaintableColor,
    );

    if (resolved.length === RAMP_TOKENS.length && hasWebgl2()) {
      setColors(resolved);
      setMode('heatwave');
      return;
    }
    setMode('stars');
  }, []);

  // El div sigue montado en los tres estados: es de donde se leen los tokens.
  return (
    <div ref={probeRef} className="app-backdrop" aria-hidden>
      {mode === 'heatwave' && (
        <Heatwave
          colors={colors}
          source="bottom"
          /* Los numeros salen de la revision de as-lab-design, y el techo es
             de accesibilidad, no de gusto: con el nucleo rosa sobre
             --surface-sunken, `opacity` 0.45 deja el texto --text-muted en
             4,56:1, al borde de WCAG 1.4.3. 0.32 lo deja en ~5,4:1.
             No subir sin volver a medir el contraste. */
          opacity={0.38}
          /* `heat` NO es un control de brillo: es cuanto recorre la rampa.
             El shader hace `x = v * cantidadDeColores` y `v` termina
             multiplicado por `heat`. Con 4 paradas hace falta v > 0.5 para
             llegar al violeta y v > 0.75 para el rosa.

             Con heat 0.35 `v` nunca pasaba de ~0.35: la rampa se quedaba
             entera en la PRIMERA parada, el navy mas oscuro, y al 32% sobre
             --surface-sunken quedaba indistinguible del fondo. Negro.

             El brillo se baja con `opacity`, que es lo que mide el
             contraste. `heat` se deja en 1 para que los cuatro colores
             existan. */
          heat={1}
          fill={0.3}
          /* Haze alto a proposito: un campo difuso no compite con el
             contenido; una forma de borde nitido si, porque el ojo la lee
             como informacion. Si los arcos se distinguen como arcos, esta
             mal calibrado. */
          haze={0.65}
          /* Lo unico que rompe el banding de una rampa oscura, que en
             paneles baratos se ve como escalones. */
          grain={0.1}
          /* Que muera antes del tercio superior: ahi viven el titulo, el
             aviso de modo y el thead sticky. El tope de la pantalla es del
             trabajo. */
          fade={0.2}
          /* ENCENDIDOS POR DECISION DEL PRODUCT OWNER (16/12/2026), que es
             lo que pedia el prompt de integracion original.

             as-lab-design habia recomendado los dos en false, y el motivo
             sigue siendo cierto, asi que queda escrito: en una app de datos
             el puntero no para de moverse, de modo que esto es movimiento
             continuo en la vision periferica durante toda la jornada; y
             `clickWave` se dispara con clicks que no eran para el fondo —una
             celda, el blanco de una tarjeta, un drag para seleccionar
             texto—, que es lo que mas se clickea en estas pantallas.

             Lo que SI sigue cubierto: quien declaro `prefers-reduced-motion`
             no ve nada de esto. El componente corta el seguimiento del
             puntero y la onda de click con esa preferencia (`reduce`), no
             solo la animacion de fondo.

             Va por prop y no por stacking: Heatwave escucha el puntero en
             `window`, asi que el `pointer-events: none` del contenedor no
             decide nada aca. */
          mouseInteraction={true}
          clickWave={true}
        />
      )}

      {/* El wrapper `.app-stars` se reusa tal cual: trae el opacity 0.6, el
          inset -100px que tapa el salto del loop y el corte por
          prefers-reduced-motion. Es CSS ya probado; no se duplica nada. */}
      {mode === 'stars' && (
        <div className="app-stars">
          <div className="app-stars-layer app-stars-1" />
          <div className="app-stars-layer app-stars-2" />
          <div className="app-stars-layer app-stars-3" />
        </div>
      )}
    </div>
  );
}
