'use client';

import { useEffect } from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

import { Button } from '@/components/ui/primitives';

/* ============================================================================
   LIMITE DE ERROR DE LA ZONA PUBLICA
   ----------------------------------------------------------------------------
   La red, no el arreglo. El arreglo del 500 de la landing esta en page.tsx,
   que agarra el catalogo caido y degrada SOLO la vidriera.

   QUE CUBRE ESTO Y QUE NO. Un `error.tsx` es un componente CLIENTE: entra
   cuando el error ocurre o se rehidrata en el navegador (una navegacion
   client-side, un throw en un efecto, un render de cliente). Para un throw en
   el render de servidor la respuesta sigue siendo 500 con el hueco donde va
   el contenido: por eso lo que de verdad arregla el bug original es el
   try/catch de page.tsx, y esto es la segunda linea.

   Va en el grupo `(site)` y no en la raiz a proposito: la zona app ya decide
   por pantalla que hacer con un fallo de API (ver app/[lang]/app/scrapers),
   y un limite global le robaria esa decision.

   HUECO CONOCIDO, para EP-7: un error en `(site)/layout.tsx` —que hace
   `await getSessionStatus()` sin try/catch— PASA DE LARGO este archivo: un
   limite no agarra a su propio layout. Falta un `app/[lang]/error.tsx` arriba.
   Un `global-error.tsx` NO sirve para eso: reemplaza el root layout y
   renderiza su propio html/body, con lo cual se queda sin la capa de tokens
   justo donde la regla de cero hex mas incomoda.

   Deliberadamente NO dice que fallo. `error.message` en produccion llega
   saneado por Next, pero igual es texto de una excepcion: no es copy, y en la
   puerta de entrada publica un stack a medio traducir se lee como un sitio
   roto. Lo que importa para quien entra es que puede reintentar.

   Sin diccionario: es un componente cliente y recibe solo `error` y `reset`,
   no el `lang` de la ruta. El texto es bilingue, corto y fijo, con el titulo
   en espanol y su traduccion al tamano del cuerpo: dos titulos del mismo peso
   se leen como tartamudeo, no como traduccion.
   ========================================================================= */

export default function SiteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // El `digest` es lo unico que permite cruzar esto con el log del server
    // en produccion, donde el mensaje viene saneado.
    console.error('[site] error no controlado', error.digest ?? error.message);
  }, [error]);

  return (
    /* `div` y no `main`: el layout de la zona publica ya envuelve a sus hijos
       en un `<main>`, y anidar otro deja dos landmarks, uno adentro del otro.
       Tampoco lleva padding superior: el del layout ya esta. */
    <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-6 text-center">
      {/* El token de aviso de la zona publica, NO una tinta de salud: las
          tintas de salud significan salud de un SCRAPER, y que se caiga el
          sitio no es eso. */}
      <AlertTriangle aria-hidden className="h-8 w-8 text-[var(--callout-warning-icon)]" />

      <h1 className="mt-4 text-2xl font-bold text-[var(--text-strong)]">
        Algo falló de nuestro lado.
      </h1>
      <p className="mt-1 text-base text-[var(--text-muted)]" lang="en">
        Something broke on our side.
      </p>

      <p className="mt-4 text-sm leading-relaxed text-[var(--text)]">
        No es culpa de lo que escribiste. Probá de nuevo; si sigue, volvé en un rato.
      </p>
      <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]" lang="en">
        It is not something you typed. Try again; if it persists, come back later.
      </p>

      {/* La primitiva, no `brand-tile` a mano: componer las clases de un boton
          de marca por fuera de `Button` es justo lo que la regla 2 llama bug
          de diseno. `variant="brand" size="lg"` da lo mismo que tenia esto
          escrito a mano, menos el suavizado del brillo: `buttonBase` no
          transiciona `filter`, asi que el `hover:brightness-110` salta de
          golpe. Salta igual en todos los botones de marca del producto, y
          arreglarlo es tocar la primitiva, no esta instancia. */}
      <Button type="button" variant="brand" size="lg" onClick={reset} className="mt-8">
        <RotateCw className="h-4 w-4" aria-hidden />
        Reintentar · Retry
      </Button>
    </div>
  );
}
