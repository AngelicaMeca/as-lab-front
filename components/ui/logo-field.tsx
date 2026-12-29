'use client';

import { useEffect, useRef } from 'react';

/* ============================================================================
   LOGO FIELD — el isotipo de AUTOScraping como fondo de la zona app
   ----------------------------------------------------------------------------
   Reemplaza a `Heatwave` conservando su MISMO FORMATO: desenfoque, movimiento
   continuo e interactividad con el puntero.

   POR QUE CANVAS 2D Y NO UN SHADER. `Heatwave` es WebGL2 porque dibuja arcos
   procedurales. Aca la forma ya existe como imagen (`/logo.png`), asi que lo
   unico que hace falta es copiarla, moverla y teñirla: justo lo que un canvas
   2D hace bien. De paso desaparece el motivo del fallback a estrellas —no
   depender de WebGL2— y el fondo funciona en escritorio remoto, VMs y con la
   aceleracion por hardware apagada.

   EL TEÑIDO NO ES DECORATIVO, ES LO QUE LO HACE VISIBLE. El isotipo es azul
   marino y gris claro; el marino sobre el navy del dashboard es invisible.
   Cada copia se tiñe con un color de la rampa de la zona, con
   `source-in` sobre un canvas intermedio: eso conserva el alfa de la imagen y
   reemplaza su color. La silueta es la del logo; el color, el de la marca.

   LOS COLORES NO VIVEN ACA (regla 1 de CLAUDE.md: ningun hex fuera de
   `app/globals.css`). Llegan ya resueltos por prop, igual que en `Heatwave`:
   quien llama lee los tokens con `getComputedStyle`. Sin colores no dibuja,
   en vez de inventar una paleta.

   EL DESENFOQUE VA EN CSS, NO POR FRAME. Un `filter: blur()` sobre el canvas
   es UN pase de GPU sobre el resultado; desenfocar cada copia al dibujarla
   serian N pases por frame. Se declara en `.logo-field-canvas`.

   LOS TRES REQUISITOS QUE YA CUMPLIA EL FONDO ANTERIOR, y que no se pierden:
     1. `prefers-reduced-motion`: dibuja UN frame y corta el loop. Mismo
        aspecto, cero movimiento, y sin seguimiento del puntero.
     2. Pausa con `document.hidden` y con IntersectionObserver.
     3. Un solo montaje: vive en el shell, que no se remonta al navegar.

   El puntero se escucha en `window` y no en el contenedor, igual que
   `Heatwave`: el `pointer-events: none` del backdrop no le quita eventos a la
   UI, y aun asi el fondo reacciona.
   ========================================================================= */

/** Cuantas copias del isotipo flotan. Bajo a 5 al agrandarlas: con 7 de ese
   tamaño el fondo se llena y empieza a competir con la pantalla. */
const COPIAS = 5;
/** Velocidad de deriva, en fracciones de pantalla por segundo. */
const DERIVA = 0.012;
/** Cuanto se corre el campo con el puntero, en fraccion del viewport. */
const PARALAJE = 0.06;

type Copia = {
  x: number;
  y: number;
  escala: number;
  giro: number;
  vGiro: number;
  vx: number;
  vy: number;
  /** 0 = al fondo (se mueve poco con el mouse), 1 = al frente. */
  profundidad: number;
  tinte: number;
  alfa: number;
};

function prefiereQuieto(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Una copia del isotipo con el alfa original y el color reemplazado.
 * `source-in` pinta solo donde la imagen ya tenia pixeles.
 */
function teñir(img: HTMLImageElement, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

export default function LogoField({
  colors,
  src = '/logo.png',
  opacity = 0.3,
  escalaMin = 0.18,
  escalaMax = 0.42,
}: {
  /** Colores YA resueltos. Sin esto no dibuja. */
  colors: string[];
  src?: string;
  /** Techo de contraste, no de gusto. Ver la nota de quien llama. */
  opacity?: number;
  escalaMin?: number;
  escalaMax?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const contRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const cont = contRef.current;
    if (!canvas || !cont || colors.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const quieto = prefiereQuieto();
    let raf = 0;
    let vivo = true;
    let visible = true;
    let ancho = 0;
    let alto = 0;
    let tintadas: HTMLCanvasElement[] = [];
    let copias: Copia[] = [];

    /* El puntero, normalizado a [-1, 1] desde el centro. `objetivo` es a donde
       va y `actual` lo persigue con un lerp: sin eso el campo salta con cada
       evento en vez de acompañar. */
    const objetivo = { x: 0, y: 0 };
    const actual = { x: 0, y: 0 };

    const medir = () => {
      const r = cont.getBoundingClientRect();
      /* El dpr se capa en 2: arriba de eso son cuatro veces mas pixeles para
         un fondo DESENFOCADO, donde nadie puede ver la diferencia. */
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ancho = Math.max(1, Math.round(r.width));
      alto = Math.max(1, Math.round(r.height));
      canvas.width = Math.round(ancho * dpr);
      canvas.height = Math.round(alto * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const sembrar = () => {
      copias = Array.from({ length: COPIAS }, (_, i) => {
        const profundidad = (i + 1) / COPIAS;
        const ang = Math.random() * Math.PI * 2;
        return {
          x: Math.random() * ancho,
          y: Math.random() * alto,
          escala: escalaMin + Math.random() * (escalaMax - escalaMin),
          giro: Math.random() * Math.PI * 2,
          // Giro lentisimo y con signo al azar: que no roten todas igual.
          vGiro: (Math.random() - 0.5) * 0.04,
          vx: Math.cos(ang) * DERIVA * (0.4 + profundidad),
          vy: Math.sin(ang) * DERIVA * (0.4 + profundidad),
          profundidad,
          tinte: i % Math.max(1, tintadas.length),
          // Las del fondo mas tenues: eso es lo que da sensacion de hondura.
          alfa: 0.35 + profundidad * 0.65,
        };
      });
    };

    const pintar = () => {
      ctx.clearRect(0, 0, ancho, alto);
      ctx.globalAlpha = 1;

      for (const c of copias) {
        const tela = tintadas[c.tinte];
        if (!tela || tela.width === 0) continue;

        // El paralaje: lo del frente se corre mas que lo del fondo.
        const dx = actual.x * PARALAJE * ancho * c.profundidad;
        const dy = actual.y * PARALAJE * alto * c.profundidad;

        const w = tela.width * c.escala;
        const h = tela.height * c.escala;

        ctx.save();
        ctx.globalAlpha = c.alfa;
        ctx.translate(c.x + dx, c.y + dy);
        ctx.rotate(c.giro);
        ctx.drawImage(tela, -w / 2, -h / 2, w, h);
        ctx.restore();
      }
    };

    let anterior = performance.now();

    const avanzar = (ahora: number) => {
      if (!vivo) return;
      const dt = Math.min((ahora - anterior) / 1000, 0.05);
      anterior = ahora;

      if (visible) {
        actual.x += (objetivo.x - actual.x) * Math.min(1, dt * 3);
        actual.y += (objetivo.y - actual.y) * Math.min(1, dt * 3);

        for (const c of copias) {
          /* SIN `* 60`. `DERIVA` esta en fracciones de pantalla por SEGUNDO,
             asi que la velocidad ya es `vx * ancho` px/s y `dt` la pasa a
             este frame. El `* 60` que habia aca mezclaba las dos unidades
             —por segundo y por frame— y daba ~1450 px/s: las copias cruzaban
             la pantalla en un segundo y el fondo quedaba vacio. Medido. */
          c.x += c.vx * ancho * dt;
          c.y += c.vy * alto * dt;
          c.giro += c.vGiro * dt;

          /* El margen es el tamaño REAL de esta copia, no el de la pantalla:
             asi sale por un borde y vuelve a entrar por el otro apenas deja
             de verse. Con `max(ancho, alto) * escala` el margen daba 2016px y
             una copia que salia tardaba minuto y medio en volver. */
          const tela = tintadas[c.tinte];
          const margen = tela ? (Math.max(tela.width, tela.height) * c.escala) / 2 : 0;
          if (c.x < -margen) c.x = ancho + margen;
          if (c.x > ancho + margen) c.x = -margen;
          if (c.y < -margen) c.y = alto + margen;
          if (c.y > alto + margen) c.y = -margen;
        }

        pintar();
      }

      raf = requestAnimationFrame(avanzar);
    };

    const alMover = (e: PointerEvent) => {
      objetivo.x = (e.clientX / window.innerWidth) * 2 - 1;
      objetivo.y = (e.clientY / window.innerHeight) * 2 - 1;
    };

    const alCambiarVisibilidad = () => {
      visible = !document.hidden;
      // Sin esto, volver de otra pestaña acumula el tiempo que estuvo oculta
      // en UN dt gigante y todas las copias dan un salto.
      anterior = performance.now();
    };

    const io = new IntersectionObserver(
      (entradas) => {
        visible = entradas.some((x) => x.isIntersecting) && !document.hidden;
        anterior = performance.now();
      },
      { threshold: 0 },
    );

    const img = new Image();
    img.decoding = 'async';

    img.onload = () => {
      if (!vivo) return;
      tintadas = colors.map((color) => teñir(img, color));
      medir();
      sembrar();
      pintar();

      if (quieto) return; // Un frame, sin loop y sin puntero.

      io.observe(cont);
      window.addEventListener('pointermove', alMover, { passive: true });
      document.addEventListener('visibilitychange', alCambiarVisibilidad);
      anterior = performance.now();
      raf = requestAnimationFrame(avanzar);
    };

    // Si la imagen no carga, no se dibuja nada. Es un fondo: su ausencia no
    // rompe ninguna pantalla, y un placeholder inventado seria peor.
    img.src = src;

    const alRedimensionar = () => {
      if (tintadas.length === 0) return;
      const antesAncho = ancho;
      const antesAlto = alto;
      medir();
      // Reubicar en proporcion en vez de volver a sembrar: resembrar hace que
      // el fondo entero parpadee a cada arrastre del borde de la ventana.
      if (antesAncho > 0 && antesAlto > 0) {
        for (const c of copias) {
          c.x = (c.x / antesAncho) * ancho;
          c.y = (c.y / antesAlto) * alto;
        }
      }
      pintar();
    };

    window.addEventListener('resize', alRedimensionar);

    return () => {
      vivo = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('resize', alRedimensionar);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      img.onload = null;
    };
  }, [colors, src, escalaMin, escalaMax]);

  return (
    <div ref={contRef} className="logo-field-container">
      <canvas ref={canvasRef} className="logo-field-canvas" style={{ opacity }} />
    </div>
  );
}
