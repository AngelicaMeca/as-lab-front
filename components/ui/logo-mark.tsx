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

   EL DESENFOQUE ES UN HALO, NO UNA GOMA DE BORRAR. Se dibuja dos veces: una
   pasada muy desenfocada que hace de resplandor y una nitida encima. Asi hay
   blur —lo pedido— sin perder el dibujo. El halo se corre al reves que el
   logo con el puntero, y esa separacion es lo que se lee como profundidad.

   BURBUJEA BAJO EL CURSOR (29/12/2026, segundo pedido). El logo nitido NO se
   dibuja de una sola pieza: va en una malla de mosaicos, y cada uno se
   desplaza por su cuenta segun un campo que tiene tres sumandos.

     · burbujeo de reposo — cada mosaico oscila con su propia fase, apenas
       unos pixeles. Sin esto el logo esta congelado cuando nadie lo toca.
     · el cursor — empuja hacia afuera y AGRANDA lo que tiene cerca, con
       caida suave. Eso es lo que se lee como una burbuja abultando por
       debajo del dibujo.
     · la onda del click — un anillo que se expande y deforma al pasar, como
       el `clickWave` que tenia el Heatwave.

   EL CAMPO TIENE QUE SER SUAVE, y no es un detalle de gusto: cada cuadradito
   del isotipo mide mas o menos lo que un mosaico, asi que si dos mosaicos
   vecinos se mueven muy distinto, el cuadrado que comparten se parte al
   medio y se ve el corte. Por eso el radio de influencia (230px) es mucho
   mayor que el mosaico (~40px): sobre un mosaico el campo casi no cambia.
   Y por eso cada mosaico se dibuja un 8% mas grande que su celda, para que
   el solape tape las costuras.

   EL ORIGINAL MIDE 389x194 Y SE DIBUJA A ~1000px DE ANCHO. Es el unico
   archivo que hay (`public/logo.png`), asi que a ese tamaño queda blando.
   No es un defecto a tapar: con la opacidad de fondo y el desenfoque de 1px
   se lee como suavidad buscada. Si algun dia aparece un SVG o un PNG grande,
   cambiar `src` alcanza.
   ========================================================================= */

/** Cuanto del ancho disponible ocupa el logo. */
const OCUPACION = 0.72;
/** Cuanto se corre el logo ENTERO siguiendo el puntero, en px.
 *
 *  CASI NADA, Y ES A PROPOSITO. Con 20px el corrimiento global TAPABA la
 *  burbuja: al mover el mouse se movia toda la pantalla y la deformacion
 *  local quedaba enterrada ahi adentro. Medido con un mapa de alfa por
 *  bloques: el bloque que mas cambiaba estaba a 340px del cursor. Lo que se
 *  pidio es que burbujee DONDE pasa el mouse, asi que el movimiento de
 *  conjunto se corre a un segundo plano. */
const PARALAJE = 6;
/** Cuanto se inclina siguiendo el puntero, en radianes (~0,7 grados). Baja
 *  por lo mismo que `PARALAJE`: girar el logo entero mueve cada pixel de la
 *  pantalla y se come la deformacion local. */
const INCLINACION = 0.012;
/** Suavizado del seguimiento: 0 inmovil, 1 pegado al puntero. */
const SUAVIZADO = 0.055;

/** La malla. 20x10 mantiene la proporcion 2:1 del isotipo.
 *
 *  Empezo en 26x13 (338 mosaicos) y bajo a 200: cada mosaico es un
 *  `drawImage` por frame. A 20x10 el mosaico mide ~52px en pantalla contra
 *  los ~45px de un cuadradito del isotipo, que sigue siendo del mismo orden,
 *  y el campo de deformacion es suave de todas formas. Mas densidad no se
 *  nota y se paga en cada cuadro. */
const COLUMNAS = 20;
const FILAS = 10;
/** Cada mosaico se dibuja un poco mas grande que su celda, para tapar las
 *  costuras cuando los vecinos se separan. */
const SOLAPE = 1.08;

/** Hasta donde llega la burbuja del cursor, en px. Muy por encima del tamaño
 *  de un mosaico: ver el comentario de arriba sobre por que. */
const RADIO = 260;
/** Cuanto empuja hacia afuera en el centro de la burbuja, en px. */
const EMPUJE = 34;
/** Cuanto agranda en el centro de la burbuja. 0.5 = la mitad mas grande. */
const ABULTADO = 0.5;
/** Amplitud del burbujeo de reposo, en px. */
const BURBUJEO = 3.4;

/** La onda del click: velocidad px/s, ancho del anillo y cuanto empuja. */
const ONDA_VEL = 540;
const ONDA_ANCHO = 90;
const ONDA_EMPUJE = 26;
const ONDA_VIDA = 1.6;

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
    let halo: HTMLCanvasElement | null = null;
    /** Que mosaicos tienen tinta. Ver `mapearTinta`. */
    let conTinta: boolean[] = [];

    /* El puntero: `destino` es donde apunta, `actual` lo persigue con inercia.
       Sin la inercia el logo salta con cada evento de mouse. */
    const destino = { x: 0, y: 0 };
    const actual = { x: 0, y: 0 };

    /* El cursor en pixeles del canvas, que es lo que necesita la burbuja.
       `dentro` apaga la deformacion cuando el puntero se fue de la ventana:
       si no, la burbuja queda clavada donde salio. */
    const cursor = { x: 0, y: 0, dentro: false };
    /** Ondas de click vivas. Cada una es centro, momento de nacimiento. */
    const ondas: { x: number; y: number; t0: number }[] = [];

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

    /**
     * EL HALO SE DESENFOCA UNA SOLA VEZ, no en cada frame.
     *
     * Antes el resplandor salia de un `ctx.filter = 'blur(34px)'` aplicado al
     * dibujar: un desenfoque grande sobre una imagen de ~1000px, sesenta
     * veces por segundo. Medido en el navegador, el fondo iba a 36 fps.
     * Desenfocar de antemano y despues solo copiar el resultado deja el
     * trabajo por frame en una sola llamada barata.
     *
     * El lienzo lleva margen: un desenfoque de 34px se derrama bastante mas
     * alla del borde, y sin margen el halo sale cortado en recto.
     */
    const construirHalo = () => {
      if (!teñido) return;
      const { w, h } = caja(teñido, 1);
      const margen = 120;

      /* A LA MITAD DE RESOLUCION, Y DESPUES SE AGRANDA AL DIBUJAR. Una
         imagen desenfocada 34px no tiene ni un detalle que se pierda al
         bajarle la resolucion, y a la mitad de lado ocupa la cuarta parte de
         los pixeles: la cuarta parte del trabajo al construirlo y al
         copiarlo cada frame. El desenfoque tambien va a la mitad (17px),
         porque se aplica en el espacio reducido. */
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round((w + margen * 2) / 2));
      c.height = Math.max(1, Math.round((h + margen * 2) / 2));
      const g = c.getContext('2d');
      if (!g) return;
      if (typeof g.filter === 'string') g.filter = 'blur(17px)';
      g.drawImage(teñido, margen / 2, margen / 2, w / 2, h / 2);
      halo = c;
    };

    /**
     * QUE MOSAICOS VALE LA PENA DIBUJAR.
     *
     * El isotipo es una grilla en perspectiva metida en un rectangulo: las
     * cuatro esquinas y buena parte del borde son transparentes, y ademas
     * entre celda y celda no hay nada. Un `drawImage` de una region
     * totalmente transparente cuesta igual que uno con dibujo y no pinta
     * nada, asi que se calcula una vez cuales tienen tinta y el bucle saltea
     * el resto.
     *
     * No cambia como se ve: lo que se saltea no se veia.
     */
    const mapearTinta = (tela: HTMLCanvasElement) => {
      const g = tela.getContext('2d', { willReadFrequently: true });
      if (!g) return;
      const px = g.getImageData(0, 0, tela.width, tela.height).data;
      const anchoFuente = tela.width / COLUMNAS;
      const altoFuente = tela.height / FILAS;
      conTinta = new Array(COLUMNAS * FILAS).fill(false);

      for (let j = 0; j < FILAS; j += 1) {
        for (let i = 0; i < COLUMNAS; i += 1) {
          const x0 = Math.floor(i * anchoFuente);
          const x1 = Math.min(tela.width, Math.ceil((i + 1) * anchoFuente));
          const y0 = Math.floor(j * altoFuente);
          const y1 = Math.min(tela.height, Math.ceil((j + 1) * altoFuente));
          let hay = false;
          for (let y = y0; y < y1 && !hay; y += 1) {
            for (let x = x0; x < x1; x += 1) {
              if (px[(y * tela.width + x) * 4 + 3] > 8) {
                hay = true;
                break;
              }
            }
          }
          conTinta[j * COLUMNAS + i] = hay;
        }
      }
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
      /* El suavizado hace de desenfoque chico, gratis: el isotipo se estira
         de 389px a ~1000 y sin esto el borde sale escalonado. Reemplaza al
         `filter: blur(1px)` de CSS, que costaba 21 fps (ver globals.css).
         Se vuelve a poner despues de cada `setTransform`, que lo resetea en
         algunos navegadores. */
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      // El halo depende del tamaño en pantalla, asi que se rehace al cambiar.
      construirHalo();
    };

    /** La caja del logo en pantalla: entra por ancho, pero no puede pasarse
     *  de alto o se saldria por arriba y por abajo en una ventana baja. */
    const caja = (tela: HTMLCanvasElement, escala: number) => {
      const base = Math.min((ancho * OCUPACION) / tela.width, (alto * 0.78) / tela.height);
      const w = tela.width * base * escala;
      const h = tela.height * base * escala;
      return { w, h };
    };

    /**
     * El logo nitido, en malla. Cada mosaico se mueve por su cuenta segun el
     * campo de deformacion; el conjunto se lee como el dibujo burbujeando.
     */
    const estamparMalla = (
      tela: HTMLCanvasElement,
      dx: number,
      dy: number,
      giro: number,
      escala: number,
      t: number,
    ) => {
      const { w, h } = caja(tela, escala);
      const anchoCelda = w / COLUMNAS;
      const altoCelda = h / FILAS;
      const anchoFuente = tela.width / COLUMNAS;
      const altoFuente = tela.height / FILAS;

      ctx.save();
      ctx.translate(ancho / 2 + dx, alto / 2 + dy);
      ctx.rotate(giro);

      for (let j = 0; j < FILAS; j += 1) {
        for (let i = 0; i < COLUMNAS; i += 1) {
          if (!conTinta[j * COLUMNAS + i]) continue;

          // Centro del mosaico, primero en coordenadas del logo y despues en
          // las del canvas: el campo del cursor vive en las del canvas.
          const cx = -w / 2 + (i + 0.5) * anchoCelda;
          const cy = -h / 2 + (j + 0.5) * altoCelda;
          const px = ancho / 2 + dx + cx;
          const py = alto / 2 + dy + cy;

          let despX = 0;
          let despY = 0;
          let crece = 1;

          // (1) Burbujeo de reposo. La fase sale de la posicion, asi que los
          // vecinos no van sincronizados y el conjunto respira desparejo.
          if (!quietito) {
            const fase = i * 1.7 + j * 2.9;
            despX += Math.sin(t * 1.5 + fase) * BURBUJEO;
            despY += Math.cos(t * 1.2 + fase * 0.7) * BURBUJEO;
          }

          // (2) La burbuja del cursor: empuja hacia afuera y agranda. La
          // caida es gaussiana, que es suave en todo el recorrido; una caida
          // lineal deja un borde duro justo donde termina el radio.
          if (cursor.dentro) {
            const vx = px - cursor.x;
            const vy = py - cursor.y;
            const dist = Math.hypot(vx, vy);
            const f = Math.exp(-((dist / RADIO) ** 2));
            if (f > 0.004) {
              const n = dist || 1;
              despX += (vx / n) * EMPUJE * f;
              despY += (vy / n) * EMPUJE * f;
              crece += ABULTADO * f;
            }
          }

          // (3) Las ondas de click, que empujan al pasar el anillo.
          for (const onda of ondas) {
            const edad = t - onda.t0;
            const radio = edad * ONDA_VEL;
            const vx = px - onda.x;
            const vy = py - onda.y;
            const dist = Math.hypot(vx, vy);
            const d = (dist - radio) / ONDA_ANCHO;
            const f = Math.exp(-(d * d)) * Math.max(0, 1 - edad / ONDA_VIDA);
            if (f > 0.004) {
              const n = dist || 1;
              despX += (vx / n) * ONDA_EMPUJE * f;
              despY += (vy / n) * ONDA_EMPUJE * f;
            }
          }

          const dw = anchoCelda * SOLAPE * crece;
          const dh = altoCelda * SOLAPE * crece;
          ctx.drawImage(
            tela,
            i * anchoFuente,
            j * altoFuente,
            anchoFuente,
            altoFuente,
            cx + despX - dw / 2,
            cy + despY - dh / 2,
            dw,
            dh,
          );
        }
      }
      ctx.restore();
    };

    const pintar = (ms: number) => {
      if (!teñido) return;
      ctx.clearRect(0, 0, ancho, alto);

      const t = ms / 1000;
      // Deriva propia: dos senos de periodos distintos para que no se note
      // el ciclo.
      const flotaX = quietito ? 0 : Math.sin(t / 5.5) * 11;
      const flotaY = quietito ? 0 : Math.cos(t / 8.5) * 9;
      const respiro = quietito ? 1 : 1 + Math.sin(t / 7) * 0.012;

      actual.x += (destino.x - actual.x) * SUAVIZADO;
      actual.y += (destino.y - actual.y) * SUAVIZADO;

      const dx = flotaX + actual.x * PARALAJE;
      const dy = flotaY + actual.y * PARALAJE;
      const giro = actual.x * INCLINACION;

      // Las ondas que ya se apagaron se van, o la lista crece sin techo y
      // cada frame recorre basura.
      for (let k = ondas.length - 1; k >= 0; k -= 1) {
        if (t - ondas[k].t0 > ONDA_VIDA) ondas.splice(k, 1);
      }

      /* PASADA 1, EL HALO. Ya viene desenfocado de `construirHalo`: aca solo
         se copia. De una pieza y no en malla, porque esta tan desenfocado
         que la deformacion no se notaria.

         Si el navegador no tiene `ctx.filter`, `construirHalo` igual deja un
         lienzo, solo que sin desenfocar; se dibuja igual y el fondo queda sin
         resplandor pero con logo. Preferible eso a quedarse sin fondo. */
      if (halo) {
        // El `* 2` recupera el tamaño real: el halo se guarda a la mitad.
        const ew = halo.width * 2 * respiro * 1.06;
        const eh = halo.height * 2 * respiro * 1.06;
        ctx.save();
        ctx.globalAlpha = 0.85;
        // Al reves que el logo: esa separacion es lo que se lee como
        // profundidad cuando uno mueve el mouse.
        ctx.translate(ancho / 2 - dx * 0.35, alto / 2 - dy * 0.35);
        ctx.rotate(giro * 0.4);
        ctx.drawImage(halo, -ew / 2, -eh / 2, ew, eh);
        ctx.restore();
      }

      // PASADA 2, EL LOGO, deformado.
      estamparMalla(teñido, dx, dy, giro, respiro, t);

      if (!quietito && visible) raf = requestAnimationFrame(pintar);
    };

    const alMover = (e: PointerEvent) => {
      // Normalizado a -1..1 desde el centro de la ventana: esto mueve el
      // logo ENTERO.
      destino.x = (e.clientX / window.innerWidth) * 2 - 1;
      destino.y = (e.clientY / window.innerHeight) * 2 - 1;

      /* Y en pixeles del canvas, que es lo que necesita la burbuja.
         `getBoundingClientRect` aca y no cacheado: el fondo vive dentro del
         shell, que scrollea, asi que una caja guardada queda vieja y la
         burbuja aparece corrida de donde esta el mouse. Es una lectura de
         layout por evento de puntero, que es barato al lado de los ~340
         `drawImage` que ya hace cada frame. */
      const r = cont.getBoundingClientRect();
      cursor.x = e.clientX - r.left;
      cursor.y = e.clientY - r.top;
      cursor.dentro = true;
    };

    // Si el puntero se va, la burbuja se va con el. Sin esto queda clavada
    // en el ultimo lugar donde estuvo, abultando algo que nadie esta tocando.
    const alSalir = () => {
      cursor.dentro = false;
    };

    const alApretar = (e: PointerEvent) => {
      const r = cont.getBoundingClientRect();
      ondas.push({
        x: e.clientX - r.left,
        y: e.clientY - r.top,
        // El mismo reloj que usa `pintar`, o la onda nace en el futuro o en
        // el pasado y arranca a mitad de camino.
        t0: performance.now() / 1000,
      });
      // Techo: con clicks repetidos la lista crece y cada mosaico tendria
      // que recorrerla entera. Cuatro ondas simultaneas ya no se distinguen.
      if (ondas.length > 4) ondas.shift();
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
      mapearTinta(teñido);
      medir(); // construye el halo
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
    if (!quietito) {
      window.addEventListener('pointermove', alMover, { passive: true });
      window.addEventListener('pointerdown', alApretar, { passive: true });
      // `pointerout` con `relatedTarget` nulo = el puntero dejo la ventana.
      document.addEventListener('pointerleave', alSalir);
      window.addEventListener('blur', alSalir);
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('resize', alRedimensionar);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerdown', alApretar);
      document.removeEventListener('pointerleave', alSalir);
      window.removeEventListener('blur', alSalir);
    };
  }, [colors, src]);

  return (
    <div ref={contRef} className="logo-mark-container" style={{ opacity }}>
      <canvas ref={canvasRef} className="logo-mark-canvas" />
    </div>
  );
}
