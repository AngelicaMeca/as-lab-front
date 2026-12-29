'use client';

import { useEffect, useRef, useState } from 'react';
import LogoField from '@/components/ui/logo-field';

/* ============================================================================
   Fondo decorativo de la zona app.
   ----------------------------------------------------------------------------
   Desde el 29/12/2026 el fondo es el ISOTIPO de AUTOScraping flotando
   (`LogoField`), a pedido. Antes era `Heatwave`, un shader WebGL2 de arcos de
   calor, y antes de eso el campo de estrellas de Crawlos.

   Se conserva el MISMO FORMATO que tenia el Heatwave —desenfoque, movimiento
   continuo e interactividad con el puntero—; lo que cambia es la forma.

   Las estrellas no se borran: quedan como FALLBACK EXCLUYENTE. Se ve una cosa
   o la otra, nunca las dos — superponerlas seria no haber reemplazado nada.

   DESAPARECIO UNA CAUSA DE FALLBACK. El Heatwave necesitaba WebGL2 y se caia
   a estrellas sin el (escritorio remoto, VMs, aceleracion por hardware
   apagada, Lockdown Mode de Safari). `LogoField` es canvas 2D, que esta en
   todos lados, asi que ese chequeo se fue. Queda el otro:

     - los tokens de la rampa no resuelven (CSS que no cargo, tema a medio
       definir). Antes que dibujar con una paleta inventada, fondo conocido.

   LA PALETA NO VIVE ACA. Sale de `--app-heatwave-1..3`, declaradas en
   `app/globals.css` sobre `[data-zone='app']` (regla 1 de CLAUDE.md). Este
   componente solo las traduce: se pinta con `fillStyle` de un canvas 2D, que
   no entiende `var(--token)`, asi que hay que pasarle el valor ya computado.

   SE USA LA RAMPA DESDE LA 1, no desde la 0. `--app-heatwave-0` es
   `--color-brand-navy-soft`, y un isotipo teñido de navy sobre el navy del
   dashboard no se ve. Con el shader esa parada era el borde frio de un
   degrade y tenia sentido; teñendo una silueta, no. Se leen del propio contenedor, que esta DENTRO de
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

/** Los tres tonos de la rampa que SE VEN sobre el fondo de la zona app. */
const RAMP_TOKENS = ['--app-heatwave-1', '--app-heatwave-2', '--app-heatwave-3'] as const;

type Mode = 'pending' | 'logo' | 'stars';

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

    if (resolved.length === RAMP_TOKENS.length) {
      setColors(resolved);
      setMode('logo');
      return;
    }
    setMode('stars');
  }, []);

  // El div sigue montado en los tres estados: es de donde se leen los tokens.
  return (
    <div ref={probeRef} className="app-backdrop" aria-hidden>
      {mode === 'logo' && (
        <LogoField
          colors={colors}
          /* TECHO DE CONTRASTE, NO DE GUSTO — y hay que decir que NO esta
             medido como lo estaba el del Heatwave.

             Aquel traia su numero con la cuenta hecha: con el nucleo rosa a
             `opacity` 0.45 el texto --text-muted quedaba en 4,56:1, al borde
             de WCAG 1.4.3, y 0.32 lo dejaba en ~5,4:1. Esa medicion era de un
             campo CONTINUO que cubria toda la pantalla.

             Esto es otra cosa: siluetas sueltas y desenfocadas que tapan una
             fraccion del area, asi que el peor caso es mas chico pero esta
             mas concentrado. Se arranca por debajo de aquel techo —0.26
             contra 0.38— justamente porque no se midio. Si alguien lo sube,
             que vuelva a medir el contraste del texto apagado sobre una copia
             del isotipo, no sobre el fondo pelado. */
          opacity={0.26}
          /* El isotipo es apaisado (389x194). Estas escalas lo dejan entre
             ~230 y ~545px de ancho.

             GRANDES A PROPOSITO, y el numero salio de mirar la pantalla. El
             primer intento fue 0.18-0.42 (~70-163px) y con el desenfoque
             encima no se reconocia el logo: eran manchas violetas, o sea el
             Heatwave anterior con mas pasos. Si el pedido es que el fondo SEA
             el isotipo, tiene que leerse como el isotipo. */
          escalaMin={0.6}
          escalaMax={1.4}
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
