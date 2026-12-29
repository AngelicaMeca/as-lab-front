'use client';

import * as React from 'react';
import { Geometry, Mesh, Program, Renderer, RenderTarget, Texture, Triangle } from 'ogl';

/* ============================================================================
   EL ISOTIPO DE AUTOSCRAPING, DEFORMADO POR ONDAS AL PASAR EL MOUSE
   ----------------------------------------------------------------------------
   Derivado de `RippleDistortion` de React Bits (reactbits.dev), que llego como
   ejemplo del efecto buscado. La maquinaria de ondas es de ahi: cada
   movimiento del puntero deja una onda, las ondas se acumulan en un buffer de
   desplazamiento y un shader muestrea la imagen corrida por ese campo.

   POR QUE SE REEMPLAZO LO ANTERIOR. Habia una malla en canvas 2D que
   deformaba el logo bajo el cursor. Era medible —6,9x mas cambio cerca del
   puntero que lejos— y aun asi no se notaba: el empuje era de 34px sobre un
   logo de 1000px, sin estela y sin nada que delatara que uno lo estaba
   tocando. Esto empuja una fraccion del TAMAÑO de la imagen, deja rastro
   mientras el mouse se mueve y corre en GPU, asi que puede ser mucho mas
   fuerte sin costar cuadros.

   CUATRO CAMBIOS SOBRE EL ORIGINAL, los cuatro porque esto es un FONDO y no
   una foto a pantalla completa:

   1. TRANSPARENTE. El original pinta sobre negro opaco (`alpha: false`,
      `clearColor(0,0,0,1)`); aca eso taparia el dashboard con un rectangulo
      negro. Va con alfa, el shader devuelve color premultiplicado y el fondo
      se limpia en transparente.

   2. LA TEXTURA ES UN CANVAS, NO UNA URL. El isotipo es azul marino y gris
      sobre transparente: tal cual, sobre el navy del dashboard, no se ve. Se
      recolorea por LUMINANCIA sobre la rampa de la zona antes de subirlo a
      la GPU (ver `recolorear`).

   3. ENTRA ENTERO, NO RECORTADO. El original hace `cover`, que llena el
      contenedor recortando lo que sobra. Un logo recortado no es un logo:
      aca es `contain`, centrado, ocupando `FIT` del lado que limita.

   4. SIN HEX. El original trae `tint` y `highlightColor` con valores hex por
      defecto. Los colores llegan ya resueltos por prop desde la zona app
      (regla 1 de CLAUDE.md). De paso se fueron `grayscale`, `tint`,
      `dispersion` y `glint`: sobre un dibujo calado de dos tonos no aportan
      y cada uno es codigo que mantener.
   ========================================================================= */

/** Cuantas ondas pueden convivir. Es el tope del buffer instanciado. */
const MAX_ONDAS = 100;
/** Resolucion del campo de desplazamiento, como fraccion de la pantalla. */
const CALIDAD = { low: 0.4, medium: 0.7, high: 1 } as const;
const ESCALA_INICIAL = 1.5;
const CONSTANTE_VIDA = Math.log(500);
/** Cuanto del lado que limita ocupa el logo. */
const FIT = 0.82;

const vsOnda = `
precision highp float;
attribute vec2 position;
attribute vec2 uv;
attribute vec2 iOffset;
attribute vec2 iScale;
attribute float iOpacity;
varying vec2 vUv;
varying float vOpacity;
void main() {
  vUv = uv;
  vOpacity = iOpacity;
  gl_Position = vec4(iOffset + position * iScale, 0.0, 1.0);
}
`;

/* Cada onda es un disco con anillos concentricos. Se suman en aditivo, asi
   que el campo final es la pila de todas las ondas vivas. */
const fsOnda = `
precision highp float;
varying vec2 vUv;
varying float vOpacity;
uniform float uRings;
const float PI = 3.141592653589793;
const float EDGE = 0.006737947;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  float brush = (exp(-r * 5.0) - EDGE) / (1.0 - EDGE);
  brush *= 0.55 + 0.45 * cos(sqrt(r) * PI * 2.0 * uRings);
  gl_FragColor = vec4(vec3(brush * vOpacity * vOpacity), 1.0);
}
`;

const vsPantalla = `
precision highp float;
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const fsComposicion = `
precision highp float;
varying vec2 vUv;

uniform sampler2D uTexture;
uniform sampler2D uDisplacement;
uniform vec2 uResolution;
uniform vec2 uTextureSize;
uniform float uStrength;
uniform float uSwirl;
uniform float uFit;

const float TAU = 6.283185307179586;

/* contain, no cover: el logo entra entero y centrado. */
vec2 encajar(vec2 uv) {
  vec2 safe = max(uTextureSize, vec2(1.0));
  vec2 s = uResolution / safe;
  vec2 escalado = safe * min(s.x, s.y) * uFit;
  vec2 borde = (uResolution - escalado) * 0.5;
  return (uv * uResolution - borde) / escalado;
}

void main() {
  float amount = texture2D(uDisplacement, vUv).r;
  vec2 base = encajar(vUv);

  // La direccion del empuje gira a medida que la onda crece: eso es lo que
  // pliega el dibujo en vez de solo correrlo.
  float theta = amount * uSwirl * TAU;
  vec2 uv = base + vec2(sin(theta), cos(theta)) * amount * uStrength;

  // Fuera de la imagen no hay nada. Sin este corte, CLAMP_TO_EDGE estira el
  // pixel del borde en bandas hacia los costados.
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec4 c = texture2D(uTexture, uv);
  // Premultiplicado: el canvas compone con la pagina en ese espacio.
  gl_FragColor = vec4(c.rgb * c.a, c.a);
}
`;

/** Un color cualquiera (hex, rgb, oklch…) a 0-1. Lo resuelve el motor que lo
 *  va a pintar, en vez de parsear strings y errarle al formato. */
function aRgb(valor: string): [number, number, number] {
  const c = document.createElement('canvas');
  c.width = 1;
  c.height = 1;
  const g = c.getContext('2d');
  if (!g) return [1, 1, 1];
  g.fillStyle = valor;
  g.fillRect(0, 0, 1, 1);
  const d = g.getImageData(0, 0, 1, 1).data;
  return [d[0] / 255, d[1] / 255, d[2] / 255];
}

/**
 * El isotipo recoloreado por LUMINANCIA sobre la rampa, conservando el alfa.
 *
 * Va invertido a proposito: sobre fondo oscuro lo oscuro del logo desaparece,
 * asi que los nodos navy —lo oscuro del original— salen en el tono mas
 * brillante y las celdas grises en los apagados. Asi se conserva la jerarquia
 * del dibujo. Teñir todo de un color plano, que es lo que se hacia antes, la
 * aplasta a nada.
 */
function recolorear(
  img: HTMLImageElement,
  colors: string[],
  blur: number,
): HTMLCanvasElement | null {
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
  const rampa = colors.map((c) => aRgb(c).map((v) => v * 255) as [number, number, number]);
  const ultimo = rampa.length - 1;

  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    const lum = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) / 255;
    const t = Math.min(1, Math.max(0, 1 - lum));
    const pos = t * ultimo;
    const a = Math.min(ultimo, Math.floor(pos));
    const b = Math.min(ultimo, a + 1);
    const f = pos - a;
    px[i] = rampa[a][0] + (rampa[b][0] - rampa[a][0]) * f;
    px[i + 1] = rampa[a][1] + (rampa[b][1] - rampa[a][1]) * f;
    px[i + 2] = rampa[a][2] + (rampa[b][2] - rampa[a][2]) * f;
  }

  g.putImageData(datos, 0, 0);
  if (blur <= 0) return tela;

  /* EL DESENFOQUE SE HORNEA EN LA TEXTURA, UNA SOLA VEZ.
     ---------------------------------------------------------------------
     Hubo un `filter: blur(1px)` en CSS sobre el canvas y se saco: medido en
     el navegador costaba 21 fps —de 39 a 60 al quitarlo— porque un filtro
     CSS sobre este elemento es un desenfoque de PANTALLA COMPLETA que el
     compositor rehace en cada cuadro. Aca se desenfoca el mapa de bits antes
     de subirlo a la GPU: se paga una vez al cargar y despues es gratis.

     Y queda mejor, no solo mas barato: el shader deforma una imagen que YA
     viene suave, asi que los pliegues de las ondas salen blandos en vez de
     arrastrar bordes duros.

     A DOBLE RESOLUCION. El original mide 389x194 y se dibuja a ~1180px de
     ancho; desenfocar en el espacio chico y recien despues agrandar tres
     veces cuantiza el degrade y deja escalones. Al doble hay con que.

     CON MARGEN. Un desenfoque se derrama mas alla del borde, y sin margen
     el logo sale cortado en recto justo donde empieza a difuminarse. */
  const esc = 2;
  const margen = Math.ceil(blur * 3);
  const suave = document.createElement('canvas');
  suave.width = Math.round(w * esc + margen * 2);
  suave.height = Math.round(h * esc + margen * 2);
  const gs = suave.getContext('2d');
  if (!gs) return tela;
  // Sin `filter` no hay desenfoque posible aca; se devuelve el nitido, que
  // es peor que lo pedido pero mucho mejor que nada.
  if (typeof gs.filter !== 'string') return tela;
  gs.filter = `blur(${blur}px)`;
  gs.drawImage(tela, margen, margen, w * esc, h * esc);
  return suave;
}

export default function LogoRipple({
  colors,
  src = '/logo.png',
  opacity = 0.3,
  /** Cuanto se desenfoca el logo, en pixeles de la textura a doble
   *  resolucion. NO son pixeles de pantalla: la textura se agranda ~1,5x al
   *  dibujarse, asi que el valor efectivo es alrededor de la mitad mas. Se
   *  define asi a proposito, porque el desenfoque escala CON el logo: si la
   *  ventana cambia de tamaño la suavidad se mantiene en proporcion, que es
   *  lo que uno espera, en vez de endurecerse en pantallas grandes. */
  blur = 4,
  /** Diametro de cada onda, en px. */
  brushSize = 300,
  /** Cuanto se corre la imagen, como fraccion de su tamaño.
   *
   *  MUCHO MAS BAJO QUE EL 0.2 DEL ORIGINAL, y la razon es el dibujo. Aquel
   *  numero esta pensado para una FOTO: una textura continua se puede correr
   *  un 20% y sigue leyendose como la misma foto, solo que ondulada. El
   *  isotipo es line art calado —cuadraditos sueltos sobre transparente—, y
   *  a 0.1 se DESGARRA: los cuadrados se estiran en chorreaduras y el nodo
   *  queda como una mancha con bordes dentados. Visto en pantalla. */
  strength = 0.055,
  /** Vueltas que da la direccion del empuje mientras la onda crece. Baja por
   *  lo mismo: girar mucho el empuje pliega el dibujo sobre si mismo. */
  swirl = 0.75,
  /** Anillos concentricos dentro de cada onda. */
  rings = 3,
  /** Cuantas veces su tamaño crece una onda antes de morir. */
  spread = 5,
  /** Cuanto vive una onda, en segundos. */
  fade = 2.2,
  /** Cuanto tiene que viajar el puntero entre onda y onda, en px. */
  spacing = 18,
  /** Cuanto mas grande nace una onda de click. */
  clickStrength = 2.4,
  /** Resolucion del campo de desplazamiento. 'low' alcanza: el campo son
   *  manchones suaves, no detalle, y a 0.4 de lado ocupa un 16% de los
   *  pixeles. Es el mismo valor por defecto que trae el original. */
  quality = 'low' as keyof typeof CALIDAD,
  /** Se llama si no hay WebGL: quien monta decide que poner en su lugar. */
  onFail,
}: {
  colors: string[];
  src?: string;
  opacity?: number;
  blur?: number;
  brushSize?: number;
  strength?: number;
  swirl?: number;
  rings?: number;
  spread?: number;
  fade?: number;
  spacing?: number;
  clickStrength?: number;
  quality?: keyof typeof CALIDAD;
  onFail?: () => void;
}) {
  const montRef = React.useRef<HTMLDivElement | null>(null);
  // Los ajustes se leen por referencia dentro del bucle, asi cambiarlos no
  // obliga a tirar el contexto WebGL y volver a crearlo.
  const cfgRef = React.useRef({ brushSize, spread, fade, spacing, clickStrength });
  cfgRef.current = { brushSize, spread, fade, spacing, clickStrength };

  React.useEffect(() => {
    const mont = montRef.current;
    if (!mont || colors.length === 0) return;

    const quietito =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: Renderer;
    try {
      renderer = new Renderer({
        alpha: true,
        antialias: false,
        dpr: Math.min(window.devicePixelRatio || 1, 2),
      });
    } catch {
      onFail?.();
      return;
    }

    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 0);
    const canvas = gl.canvas as HTMLCanvasElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    mont.appendChild(canvas);

    const textura = new Texture(gl, {
      generateMipmaps: false,
      minFilter: gl.LINEAR,
      magFilter: gl.LINEAR,
      wrapS: gl.CLAMP_TO_EDGE,
      wrapT: gl.CLAMP_TO_EDGE,
    });

    const offsets = new Float32Array(MAX_ONDAS * 2);
    const escalas = new Float32Array(MAX_ONDAS * 2);
    const opacidades = new Float32Array(MAX_ONDAS);
    const ondas = Array.from({ length: MAX_ONDAS }, () => ({
      x: 0,
      y: 0,
      escala: ESCALA_INICIAL,
      destino: ESCALA_INICIAL,
      tamaño: 1,
      opacidad: 0,
    }));
    let cursor = 0;

    const geometria = new Geometry(gl, {
      position: { size: 2, data: new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]) },
      uv: { size: 2, data: new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]) },
      iOffset: { instanced: 1, size: 2, data: offsets },
      iScale: { instanced: 1, size: 2, data: escalas },
      iOpacity: { instanced: 1, size: 1, data: opacidades },
    });

    const programaOnda = new Program(gl, {
      vertex: vsOnda,
      fragment: fsOnda,
      uniforms: { uRings: { value: rings } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      cullFace: false,
    });
    // Aditivo: las ondas se suman entre si en el campo.
    programaOnda.setBlendFunc(gl.ONE, gl.ONE);
    const mallaOnda = new Mesh(gl, { geometry: geometria, program: programaOnda, frustumCulled: false });

    const campo = new RenderTarget(gl, {
      width: 2,
      height: 2,
      depth: false,
      minFilter: gl.LINEAR,
      magFilter: gl.LINEAR,
      wrapS: gl.CLAMP_TO_EDGE,
      wrapT: gl.CLAMP_TO_EDGE,
    });

    const uniformes = {
      uTexture: { value: textura },
      uDisplacement: { value: campo.texture },
      uResolution: { value: [1, 1] },
      uTextureSize: { value: [1, 1] },
      uStrength: { value: strength },
      uSwirl: { value: swirl },
      uFit: { value: FIT },
    };

    const programaComposicion = new Program(gl, {
      vertex: vsPantalla,
      fragment: fsComposicion,
      uniforms: uniformes,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    // El shader devuelve premultiplicado, asi que el origen va con ONE.
    programaComposicion.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const mallaComposicion = new Mesh(gl, {
      geometry: new Triangle(gl),
      program: programaComposicion,
    });

    let tirado = false;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (tirado) return;
      const teñido = recolorear(img, colors, blur);
      if (!teñido) return;
      textura.image = teñido;
      uniformes.uTextureSize.value = [teñido.width, teñido.height];
      // Con movimiento reducido no hay bucle, asi que el unico frame se pinta
      // cuando la textura esta lista; antes no habria nada que mostrar.
      if (quietito) dibujar();
    };
    img.src = src;

    let ancho = 1;
    let alto = 1;
    let redimensionar = false;

    const medir = () => {
      ancho = Math.max(1, mont.clientWidth);
      alto = Math.max(1, mont.clientHeight);
      renderer.setSize(ancho, alto);
      uniformes.uResolution.value = [ancho, alto];
      const k = CALIDAD[quality] ?? CALIDAD.medium;
      campo.setSize(Math.max(2, Math.round(ancho * k)), Math.max(2, Math.round(alto * k)));
    };

    const ro = new ResizeObserver(() => {
      redimensionar = true;
    });
    ro.observe(mont);
    medir();

    const arrancar = () => {
      if (quietito || raf) return;
      antes = 0;
      raf = requestAnimationFrame(bucle);
    };
    const frenar = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const nuevaOnda = (x: number, y: number, fuerza: number) => {
      const cfg = cfgRef.current;
      const o = ondas[cursor];
      cursor = (cursor + 1) % MAX_ONDAS;
      o.x = x;
      o.y = y;
      o.escala = ESCALA_INICIAL * fuerza;
      o.destino = ESCALA_INICIAL * Math.max(1, cfg.spread) * fuerza;
      o.tamaño = Math.max(1, cfg.brushSize);
      o.opacidad = 1;
      if (dormido) {
        dormido = false;
        arrancar();
      }
    };

    /** Pasa un punto de la ventana a coordenadas del contenedor, con la Y
     *  dada vuelta porque el campo se dibuja en espacio de clip. */
    const punto = (cx: number, cy: number): [number, number] | null => {
      const r = mont.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return null;
      if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null;
      return [cx - r.left, r.height - (cy - r.top)];
    };

    let prevX = 0;
    let prevY = 0;

    const alMover = (e: PointerEvent) => {
      if (quietito) return;
      const p = punto(e.clientX, e.clientY);
      if (!p) return;
      const paso = Math.max(1, cfgRef.current.spacing);
      // Una onda cada `spacing` px de recorrido: asi el rastro es parejo
      // vaya el mouse rapido o lento, en vez de depender de los eventos.
      if (Math.abs(p[0] - prevX) > paso || Math.abs(p[1] - prevY) > paso) {
        nuevaOnda(p[0], p[1], 1);
        prevX = p[0];
        prevY = p[1];
      }
    };

    const alApretar = (e: PointerEvent) => {
      if (quietito) return;
      const p = punto(e.clientX, e.clientY);
      if (!p) return;
      nuevaOnda(p[0], p[1], Math.max(1, cfgRef.current.clickStrength));
    };

    window.addEventListener('pointermove', alMover, { passive: true });
    window.addEventListener('pointerdown', alApretar, { passive: true });

    const dibujar = () => {
      renderer.render({ scene: mallaOnda, target: campo, clear: true });
      renderer.render({ scene: mallaComposicion });
    };

    let raf = 0;
    let antes = 0;
    let visible = true;
    /* EN REPOSO NO SE DIBUJA NADA. Un fondo que solo reacciona al puntero no
       tiene nada que animar mientras nadie lo toca, y el ultimo cuadro queda
       en pantalla igual porque el compositor lo conserva. Sin esto el bucle
       repinta el mismo logo sesenta veces por segundo para siempre, que en
       una pantalla de datos es gasto puro. Se despierta solo al nacer una
       onda. */
    let dormido = false;

    const bucle = (ahora: number) => {
      if (redimensionar) {
        redimensionar = false;
        medir();
      }
      raf = requestAnimationFrame(bucle);
      const dt = antes ? Math.min(0.05, (ahora - antes) / 1000) : 0;
      antes = ahora;
      const cfg = cfgRef.current;

      const crece = 1 - Math.exp(-dt * 1.09);
      const decae = Math.exp((-dt * CONSTANTE_VIDA) / Math.max(0.15, cfg.fade));

      let vivas = 0;
      for (let i = 0; i < MAX_ONDAS; i += 1) {
        const o = ondas[i];
        if (o.opacidad <= 0) {
          opacidades[i] = 0;
          continue;
        }
        o.opacidad *= decae;
        o.escala += (o.destino - o.escala) * crece;
        if (o.opacidad < 0.002) {
          o.opacidad = 0;
          opacidades[i] = 0;
          continue;
        }
        const medio = (o.escala * o.tamaño) / 2;
        offsets[i * 2] = (o.x / ancho) * 2 - 1;
        offsets[i * 2 + 1] = (o.y / alto) * 2 - 1;
        escalas[i * 2] = (medio / ancho) * 2;
        escalas[i * 2 + 1] = (medio / alto) * 2;
        opacidades[i] = o.opacidad;
        vivas += 1;
      }

      geometria.attributes.iOffset.needsUpdate = true;
      geometria.attributes.iScale.needsUpdate = true;
      geometria.attributes.iOpacity.needsUpdate = true;
      dibujar();

      // Este cuadro ya se dibujo sin ondas: el logo quedo quieto y limpio,
      // asi que no hace falta uno mas hasta que algo lo toque.
      if (vivas === 0) {
        frenar();
        dormido = true;
      }
    };

    /* Pausas: un bucle WebGL detras de otra pestaña o fuera de vista gasta
       bateria para nadie. */
    const alCambiarVisibilidad = () => {
      visible = !document.hidden;
      // Si estaba dormido se queda dormido: volver a la pestaña no es tocar
      // el fondo, y el ultimo cuadro sigue ahi.
      if (visible && !dormido) arrancar();
      else if (!visible) frenar();
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !dormido) arrancar();
      else if (!visible) frenar();
    });
    io.observe(mont);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);

    if (!quietito) arrancar();

    return () => {
      tirado = true;
      frenar();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerdown', alApretar);
      if (canvas.parentNode === mont) mont.removeChild(canvas);
      // Sin esto el navegador acumula contextos y a los ~16 empieza a tirar
      // los viejos, que es como se pierde un fondo al navegar.
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    };
    // Solo lo que obliga a recrear el contexto. El resto entra por `cfgRef`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors, src, quality, blur]);

  return <div ref={montRef} className="logo-ripple" style={{ opacity }} />;
}
