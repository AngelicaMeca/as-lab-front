'use client';

import * as React from 'react';

/* ============================================================================
   EL ISOTIPO DE AUTOSCRAPING COMO FONDO — UNO SOLO, GRANDE E INTERACTIVO
   ----------------------------------------------------------------------------
   Reemplaza a `LogoField`, que dibujaba cinco copias chicas teñidas de un
   color plano y desenfocadas. Eso estaba mal y se veia mal: el isotipo es una
   GRILLA EN PERSPECTIVA de celdas grises con tres nodos navy conectados entre
   si, y un teñido plano mas desenfoque borra justo lo que lo hace
   reconocible. Quedaban manchas violetas con forma de paralelogramo.

   Dos decisiones salen de ahi, y las dos van contra lo que hacia antes:

   1. UN SOLO LOGO, GRANDE Y CENTRADO. Cinco copias chicas compiten entre si y
      ninguna llega a leerse. Una sola, ocupando buena parte de la pantalla,
      se reconoce aunque este tenue.

   2. EL RECOLOREADO RESPETA LA ESTRUCTURA INTERNA. En vez de pintar toda la
      silueta de un color, cada pixel se mapea por LUMINANCIA sobre la rampa
      de la zona: las celdas grises caen en los violetas y los nodos navy
      —que son lo oscuro del original— salen en el tono mas brillante.

      Va invertido a proposito. Sobre un fondo oscuro, lo oscuro del logo
      desaparece; para conservar la jerarquia del original —los nodos mandan,
      las celdas acompañan— los nodos tienen que ser lo MAS claro. Teñir
      plano, que es lo que se hacia antes, aplasta esa jerarquia a nada.

   EL DESENFOQUE AHORA ES UN HALO, NO UNA GOMA DE BORRAR. Se dibuja dos veces:
   una pasada muy desenfocada que hace de resplandor y una nitida encima. Asi
   hay blur —lo pedido— sin perder el dibujo. Las dos pasadas se mueven en
   sentidos opuestos con el puntero, que es lo que da la sensacion de
   profundidad.

   EL ORIGINAL MIDE 389x194 Y SE DIBUJA A ~1000px DE ANCHO. Es el unico
   archivo que hay (`public/logo.png`), asi que a ese tamaño queda blando.
   No es un defecto a tapar: con la opacidad de fondo y el desenfoque de 1px
   se lee como suavidad buscada. Si algun dia aparece un SVG o un PNG grande,
   cambiar `src` alcanza.
   ========================================================================= */

/** Cuanto del ancho disponible ocupa el logo. */
const OCUPACION = 0.72;
/** Cuanto se corre el logo siguiendo el puntero, en px. */
const PARALAJE = 38;
/** Cuanto se inclina siguiendo el puntero, en radianes (~2,5 grados). */
const INCLINACION = 0.044;
/** Suavizado del seguimiento: 0 inmovil, 1 pegado al puntero. */
const SUAVIZADO = 0.055;

export default function LogoMark({
  colors,
  src = '/logo.png',
  opacity = 0.3,
}: {
  /** La rampa YA RESUELTA, del tono mas apagado al mas brillante. Nunca
   *  tokens: un canvas no entiende `var()` (regla 1 de CLAUDE.md). */
  colors: string[];
  src?: string;
  opacity?: number;
}) {
  const contRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    const cont = contRef.current;
    const canvas = canvasRef.current;
    if (!cont || !canvas || colors.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const quietito =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let ancho = 0;
    let alto = 0;
    let raf = 0;
    let visible = true;
    let teñido: HTMLCanvasElement | null = null;

    /* El puntero: `destino` es donde apunta, `actual` lo persigue con inercia.
       Sin la inercia el logo salta con cada evento de mouse. */
    const destino = { x: 0, y: 0 };
    const actual = { x: 0, y: 0 };

    /** Un color cualquiera (hex, rgb, oklch…) a tres numeros 0-255.
     *  Lo resuelve el mismo motor que lo va a pintar, en vez de parsear
     *  strings a mano y equivocarse con el formato que venga. */
    const aRgb = (valor: string): [number, number, number] => {
      const c = document.createElement('canvas');
      c.width = 1;
      c.height = 1;
      const g = c.getContext('2d');
      if (!g) return [255, 255, 255];
      g.fillStyle = valor;
      g.fillRect(0, 0, 1, 1);
      const d = g.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2]];
    };

    /**
     * Recolorea el isotipo UNA VEZ: cada pixel segun su luminancia, sobre la
     * rampa. Se guarda el resultado y los frames solo lo copian.
     */
    const recolorear = (img: HTMLImageElement): HTMLCanvasElement | null => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (!w || !h) return null;

      const tela = document.createElement('canvas');
      tela.width = w;
      tela.height = h;
      const g = tela.getContext('2d', { willReadFrequently: true });
      if (!g) return null;
      g.drawImage(img, 0, 0);

      const datos = g.getImageData(0, 0, w, h);
      const px = datos.data;
      const rampa = colors.map(aRgb);
      const ultimo = rampa.length - 1;

      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] === 0) continue;

        // Luminancia perceptual, y se invierte: lo oscuro del original
        // (los nodos) es lo que tiene que brillar sobre el fondo oscuro.
        const lum = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) / 255;
        const t = Math.min(1, Math.max(0, 1 - lum));

        // Posicion sobre la rampa, interpolando entre las dos paradas vecinas.
        const pos = t * ultimo;
        const a = Math.min(ultimo, Math.floor(pos));
        const b = Math.min(ultimo, a + 1);
        const f = pos - a;

        px[i] = rampa[a][0] + (rampa[b][0] - rampa[a][0]) * f;
        px[i + 1] = rampa[a][1] + (rampa[b][1] - rampa[a][1]) * f;
        px[i + 2] = rampa[a][2] + (rampa[b][2] - rampa[a][2]) * f;
      }

      g.putImageData(datos, 0, 0);
      return tela;
    };

    const medir = () => {
      const r = cont.getBoundingClientRect();
      ancho = Math.max(1, Math.round(r.width));
      alto = Math.max(1, Math.round(r.height));
      // dpr al tope de 2: mas no se nota en un fondo y cuadruplica el pintado.
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(ancho * dpr);
      canvas.height = Math.round(alto * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    /** Dibuja el logo una vez, con una transformacion dada. */
    const estampar = (
      tela: HTMLCanvasElement,
      dx: number,
      dy: number,
      giro: number,
      escala: number,
      alfa: number,
    ) => {
      // Entra por ancho, pero no puede pasarse de alto: en una ventana baja
      // y ancha el logo se saldria por arriba y por abajo.
      const base = Math.min((ancho * OCUPACION) / tela.width, (alto * 0.78) / tela.height);
      const w = tela.width * base * escala;
      const h = tela.height * base * escala;

      ctx.save();
      ctx.globalAlpha = alfa;
      ctx.translate(ancho / 2 + dx, alto / 2 + dy);
      ctx.rotate(giro);
      ctx.drawImage(tela, -w / 2, -h / 2, w, h);
      ctx.restore();
    };

    const pintar = (ms: number) => {
      if (!teñido) return;
      ctx.clearRect(0, 0, ancho, alto);

      // Deriva propia: dos senos de periodos distintos para que no se note
      // el ciclo. Sin esto el logo esta quieto si nadie mueve el mouse.
      const t = ms / 1000;
      const flotaX = quietito ? 0 : Math.sin(t / 5.5) * 11;
      const flotaY = quietito ? 0 : Math.cos(t / 8.5) * 9;
      const respiro = quietito ? 1 : 1 + Math.sin(t / 7) * 0.012;

      actual.x += (destino.x - actual.x) * SUAVIZADO;
      actual.y += (destino.y - actual.y) * SUAVIZADO;

      const dx = flotaX + actual.x * PARALAJE;
      const dy = flotaY + actual.y * PARALAJE;
      const giro = actual.x * INCLINACION;

      /* PASADA 1, EL HALO. `ctx.filter` no existe en todos lados; si falta,
         se saltea y queda solo el logo nitido. Preferible un fondo sin
         resplandor a uno sin logo. */
      const tieneFiltro = typeof ctx.filter === 'string';
      if (tieneFiltro) {
        ctx.filter = 'blur(34px)';
        // El halo se corre AL REVES que el logo: esa separacion es lo que se
        // lee como profundidad cuando uno mueve el mouse.
        estampar(teñido, -dx * 0.35, -dy * 0.35, giro * 0.4, respiro * 1.06, 0.85);
        ctx.filter = 'none';
      }

      // PASADA 2, EL LOGO.
      estampar(teñido, dx, dy, giro, respiro, 1);

      if (!quietito && visible) raf = requestAnimationFrame(pintar);
    };

    const alMover = (e: PointerEvent) => {
      // Normalizado a -1..1 desde el centro de la ventana.
      destino.x = (e.clientX / window.innerWidth) * 2 - 1;
      destino.y = (e.clientY / window.innerHeight) * 2 - 1;
    };

    const arrancar = () => {
      if (raf) cancelAnimationFrame(raf);
      if (quietito) {
        // Movimiento reducido: un frame y nada mas. Ni bucle ni puntero.
        pintar(0);
        return;
      }
      raf = requestAnimationFrame(pintar);
    };

    const alRedimensionar = () => {
      medir();
      if (teñido) arrancar();
    };

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      teñido = recolorear(img);
      if (!teñido) return;
      medir();
      arrancar();
    };
    img.src = src;

    /* Pausas. Un canvas que sigue pintando detras de otra pestaña o fuera de
       vista gasta bateria para nadie. */
    const alCambiarVisibilidad = () => {
      visible = !document.hidden;
      if (visible) arrancar();
      else if (raf) cancelAnimationFrame(raf);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) arrancar();
      else if (raf) cancelAnimationFrame(raf);
    });
    io.observe(cont);

    window.addEventListener('resize', alRedimensionar);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    // En `window` y no en el contenedor: el fondo tiene `pointer-events: none`
    // y esta debajo de todo, asi que nunca recibiria el evento por si mismo.
    if (!quietito) window.addEventListener('pointermove', alMover, { passive: true });

    return () => {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('resize', alRedimensionar);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      window.removeEventListener('pointermove', alMover);
    };
  }, [colors, src]);

  return (
    <div ref={contRef} className="logo-mark-container" style={{ opacity }}>
      <canvas ref={canvasRef} className="logo-mark-canvas" />
    </div>
  );
}
