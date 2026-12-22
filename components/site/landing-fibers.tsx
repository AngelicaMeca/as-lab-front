'use client';

import { useEffect, useState } from 'react';
import GhostFibers from '@/components/vendor/ghost-fibers/ghost-fibers';

/* ============================================================================
   FONDO DE LA LANDING — GhostFibers
   ----------------------------------------------------------------------------
   Envoltorio de un componente de terceros (ver components/vendor/ghost-fibers).
   Existe por dos razones concretas:

   1. COLOR. La regla 1 del proyecto prohibe hex fuera de app/globals.css, y
      GhostFibers recibe los colores como props. En vez de escribir el violeta
      a mano aca, se LEEN los tokens de marca del documento en tiempo de
      ejecucion. Asi el fondo sigue a la paleta: si cambia
      `--color-brand-violet`, cambia el fondo, sin tocar este archivo.

      Por eso no se dibuja nada hasta tener los colores: montar con el violeta
      por defecto del componente y corregirlo despues seria un parpadeo de un
      color que no es nuestro.

   2. FRONTERA. La landing es un componente de servidor. Esto es `'use client'`
      porque GhostFibers usa WebGL, `useEffect` y el DOM.

   Posicionamiento: `fixed`, decidido a proposito y distinto del
   `.public-field`, que es `absolute`. GhostFibers es una escena 3D, no un
   degradado: estirada sobre todo el documento (~4000px) la camara queda con
   una relacion de aspecto absurda, las cintas se aplastan y el lienzo choca
   contra el tope interno de 2400px del componente. Con `fixed` el lienzo mide
   siempre el viewport, que es para lo que esta pensado.

   Lo que eso cuesta: el vidrio de las cards desenfoca un fondo que no scrollea
   con ellas. El `.public-field` sigue siendo `absolute` y si scrollea, asi que
   el material no se lee del todo como calcomania, pero no es gratis.

   Movimiento: el componente respeta `prefers-reduced-motion` por su cuenta
   (congela la animacion y saltea la entrada). No hace falta envolverlo.
   ========================================================================= */

type Paleta = { glow: string; line: string; secondary: string };

export function LandingFibers() {
  const [paleta, setPaleta] = useState<Paleta | null>(null);

  useEffect(() => {
    const cs = getComputedStyle(document.documentElement);
    const leer = (nombre: string) => cs.getPropertyValue(nombre).trim();

    /* Barrido INDIGO -> ROSA con destellos AMBAR, y no el violeta sobre
       violeta de antes: tres tonos distintos del mismo paleta de marca, que
       es lo que hace que el fondo se distinga. El indigo es el azul que usa
       el sitio oficial en su hero; el ambar no se usaba en ningun lado. */
    const glow = leer('--color-brand-indigo');
    // Sin tokens no hay fondo: antes que inventar un color, no se dibuja.
    if (!glow) return;

    setPaleta({
      glow,
      // `lineColor` pinta pliegues, destellos y puntas: en ambar saltan.
      line: leer('--color-brand-amber') || glow,
      secondary: leer('--color-brand-pink') || glow,
    });
  }, []);

  if (!paleta) return null;

  return (
    <div className="public-fibers" aria-hidden>
      <GhostFibers
        glowColor={paleta.glow}
        lineColor={paleta.line}
        secondaryColor={paleta.secondary}
        layers={3}
        threads={72}
        depthOfField={0.85}
        hoverEffect="focus"
        intro
        mouseInteraction
        /* ── Que se NOTE, sin subir el brillo ───────────────────────────────
           El problema del fondo anterior no era que fuera oscuro: era que no
           tenia forma. Puntos finos, un solo tono y las esquinas apagadas dan
           niebla, no cintas. Estos valores suben la ESTRUCTURA, que es lo que
           el ojo ve, en vez del brillo, que es lo que la medicion castiga:

             lines    cintas continuas en vez de puntos sueltos
             tips     corta las fibras y les enciende la punta, como fibra optica
             along    el degradado barre indigo -> rosa a lo largo de la cinta
             foldGlow marca el filo donde la cinta se da vuelta
             vignette bajo, para que el efecto llegue a las esquinas */
        fiberStyle="lines"
        gradient="along"
        tips={0.45}
        twist={1.5}
        thickness={1.4}
        spread={1.25}
        scale={1.15}
        foldGlow={1.6}
        vignette={0.12}
        /* ── Estos cuatro valores NO son gusto: son un techo medido ─────────
           Con los de fabrica (brightness 1, glow 0.8, particles y sparkle
           0.5) la landing daba OCHO fallas de contraste WCAG 1.4.3: barridos
           de fibra a luminancia 0,277 pasando por debajo del texto, con
           "Corridas a demanda" en 3,21:1.

           Hoy va al MAXIMO (brillo 1) y pasa igual. Dos cosas lo permiten:
           la estructura de abajo (lineas, puntas, pliegues) se ve sin pedir
           luminancia, y la unica falla que quedaba a brillo pleno no era del
           fondo sino del color del link "Ver el catalogo", que media 4,43:1
           incluso sobre fondo casi negro. Arreglado ese token, el techo subio
           de 0,55 a 1.

           Buscado con buscar-techo.js, de arriba hacia abajo. Apagar el
           efecto de mas tambien es un error, solo que uno que ninguna
           medicion te marca.

           Si se tocan, hay que volver a correr medir-animado.js: una sola
           captura no sirve, el fondo se mueve y el peor frame no es el
           primero. El velo (--public-veil en globals.css) es la otra mitad
           del mismo calculo. */
        brightness={1}
        glow={0.8}
        particles={0.5}
        sparkle={0.55}
      />
    </div>
  );
}
