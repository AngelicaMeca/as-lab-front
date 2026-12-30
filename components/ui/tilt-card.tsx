'use client';

/* ============================================================================
   TiltCard — inclinacion 3D y brillo que sigue al puntero
   ----------------------------------------------------------------------------
   Envuelve una card que YA existe y no le cambia nada: ni el tamaño, ni el
   relleno, ni el material. Solo la inclina hacia el puntero, la levanta un
   poco y le pasa un reflejo por encima.

   De donde sale: es la parte de tilt y brillo del FlipCard de React Bits que
   estuvo vendorizado en este repo (ver el historial de la rama
   feat/RF-WEB-01-landing-flipcards-vidrio). Los springs son los mismos
   numeros, asi que el movimiento se siente igual. Lo que NO esta, a
   proposito: el giro, las dos caras, el arrastre y la captura de puntero.

   Tres consecuencias de esa poda, que son la razon de que sea un componente
   propio y no el vendorizado con el giro apagado:

     1. SIN ALTO FIJO. El FlipCard necesita uno porque tiene que apilar dos
        caras; estas cards miden lo que mide su contenido y se estiran con su
        fila de la grilla.
     2. SIN `overflow: hidden`. Las caras del FlipCard lo necesitan para que
        el radio sobreviva en 3D, y eso recorta las dos sombras EXTERNAS de
        `.surface-card`: el resplandor violeta y la sombra de contacto. Aca el
        vidrio queda entero.
     3. SIN captura de puntero. Estas cards tienen un enlace y un boton
        "Probar" adentro. Capturar el puntero en la raiz le saca los eventos
        al control que esta abajo.

   Mouse solamente. En tactil no hay puntero que seguir, y el gesto de
   inclinar competiria con el scroll. Con `prefers-reduced-motion` no se
   mueve nada: ni inclinacion, ni levantada, ni brillo.
   ========================================================================= */

import * as React from 'react';
import { type MotionStyle, motion, useMotionTemplate, useReducedMotion, useSpring } from 'motion/react';
import { cn } from '@/lib/utils';

const TILT_SPRING = { stiffness: 240, damping: 24, mass: 0.6 };
const LIFT_SPRING = { stiffness: 320, damping: 26 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function TiltCard({
  children,
  className,
  stretch = true,
  tiltMax = 7,
  hoverScale = 1.02,
  glareOpacity = 0.18,
  perspective = 1100,
}: {
  children: React.ReactNode;
  className?: string;
  /**
   * Si la card tiene que llenar el alto de su fila. `true` por defecto, que es
   * lo que necesita la grilla de scrapers para que las tres queden parejas.
   *
   * `false` cuando el envoltorio NO es una tarjeta de una grilla —el
   * formulario del login, por ejemplo—: ahi el 100% se mide contra el alto de
   * toda la columna y la card se desborda. Ver `.tilt-card--natural`.
   */
  stretch?: boolean;
  tiltMax?: number;
  hoverScale?: number;
  glareOpacity?: number;
  perspective?: number;
}) {
  const reduce = useReducedMotion();

  const tiltX = useSpring(0, TILT_SPRING);
  const tiltY = useSpring(0, TILT_SPRING);
  const lift = useSpring(1, LIFT_SPRING);
  const sheen = useSpring(0, LIFT_SPRING);
  const gx = useSpring(50, TILT_SPRING);
  const gy = useSpring(50, TILT_SPRING);

  const transform = useMotionTemplate`perspective(${perspective}px) scale(${lift}) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`;
  const gxPct = useMotionTemplate`${gx}%`;
  const gyPct = useMotionTemplate`${gy}%`;

  const rest = React.useCallback(() => {
    tiltX.set(0);
    tiltY.set(0);
    sheen.set(0);
    lift.set(1);
  }, [tiltX, tiltY, sheen, lift]);

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType === 'touch') return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = clamp((e.clientX - r.left) / r.width, 0, 1);
    const py = clamp((e.clientY - r.top) / r.height, 0, 1);
    tiltX.set((0.5 - py) * 2 * tiltMax);
    tiltY.set((px - 0.5) * 2 * tiltMax);
    gx.set(px * 100);
    gy.set(py * 100);
    sheen.set(1);
    lift.set(hoverScale);
  };

  return (
    <motion.div
      className={cn('tilt-card', !stretch && 'tilt-card--natural', className)}
      /* El `style` y el brillo de abajo van SIEMPRE, tambien con
         `prefers-reduced-motion`. No es un descuido: `useReducedMotion()`
         devuelve `false` en el servidor siempre, asi que montarlos segun
         `reduce` deja al servidor pintando una cosa y al cliente otra, y eso
         es un desajuste de hidratacion para justo las personas que pidieron
         que nada se mueva.

         `reduce` no apaga el arbol: apaga lo que se ESCRIBE en el. El guard
         esta en `onPointerMove`, que sale antes de tocar un solo valor, asi
         que los springs se quedan en reposo: el transform queda en la
         identidad y `--tc-sheen` en 0, o sea el brillo invisible. Mismo
         marcado, cero movimiento. */
      style={
        { transform, '--tc-gx': gxPct, '--tc-gy': gyPct, '--tc-sheen': sheen } as MotionStyle
      }
      onPointerMove={onPointerMove}
      onPointerLeave={rest}
      onPointerCancel={rest}
    >
      {children}
      <span
        className="tilt-card__glare"
        aria-hidden="true"
        style={{ '--tc-glare': glareOpacity } as React.CSSProperties}
      />
    </motion.div>
  );
}
