'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ScraperCard } from '@/components/catalog/scraper-card';
import { TiltCard } from '@/components/ui/tilt-card';
import { Button } from '@/components/ui/primitives';
import { isRunnable, type ScraperSummary } from '@/lib/contract/scrapers';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import type { Locale } from '@/lib/i18n/config';

/* ============================================================================
   LA BIBLIOTECA ENTERA, EN LA ZONA PUBLICA
   ----------------------------------------------------------------------------
   Pedido del 29/12/2026: el catalogo completo accesible desde la landing, sin
   iniciar sesion, con scroll infinito.

   TRES COSAS QUE SE DECIDIERON ACA Y CONVIENE SABER:

   1. EL ORDEN NO ES EL DE LA API. Los ejecutables van primero y los caidos al
      final. No es maquillaje: la vidriera no puede abrir con lo roto, y
      `isRunnable()` (RF-CAT-02) es la unica autoridad sobre que es ejecutable
      —no se compara `health` a mano—. Dentro de cada grupo se respeta el
      orden que vino de la API.

      Lo que NO se hace es esconder los caidos. El pedido dice "la biblioteca
      completa" y media biblioteca no es la biblioteca. Van, marcados: la
      tarjeta ya sabe decir "fuera de servicio" y bloquear el boton.

   2. EL SCROLL INFINITO TIENE BOTON. Un centinela que se auto-dispara es
      invisible para el teclado y para un lector de pantalla, y ademas deja el
      pie de pagina inalcanzable: cada vez que llegas abajo, aparece mas. El
      boton "Ver mas" es la misma accion con un control de verdad, y es lo que
      hace que esto cumpla RNF-USA-02 en vez de romperlo.

      `aria-live="polite"` en el contador: sin eso, cargar 12 tarjetas mas es
      un cambio mudo para quien no ve la pantalla.

   3. NO HAY FETCH. Las tarjetas llegan todas del servidor y esto solo revela
      de a tandas. Son 47 scrapers; paginar contra la API para mostrar 47
      filas es complejidad sin beneficio, y ademas haria que Google viera una
      pagina vacia (RF-WEB-02, que es la mitad de por que esta pagina existe).
      Si algun dia la biblioteca pide paginacion real, el corte va aca.
   ========================================================================= */

const TANDA = 12;

export function ScraperFeed({
  scrapers,
  t,
  lang,
  publico = true,
}: {
  scrapers: ScraperSummary[];
  t: Dictionary;
  lang: Locale;
  publico?: boolean;
}) {
  const [mostrados, setMostrados] = useState(TANDA);
  const centinela = useRef<HTMLDivElement>(null);

  /* Ejecutables primero. `isRunnable` es la autoridad (regla dura 2): aca no
     se mira `health` directamente. */
  const ordenados = [...scrapers].sort((a, b) => {
    const ra = isRunnable(a) ? 0 : 1;
    const rb = isRunnable(b) ? 0 : 1;
    return ra - rb;
  });

  const visibles = ordenados.slice(0, mostrados);
  const faltan = ordenados.length - visibles.length;

  const masTandas = useCallback(() => {
    setMostrados((n) => Math.min(n + TANDA, ordenados.length));
  }, [ordenados.length]);

  /* El centinela: cuando entra en pantalla, revela la tanda siguiente. Se
     desconecta solo cuando ya no falta nada. `rootMargin` adelanta la carga
     para que no se vea el salto. */
  useEffect(() => {
    if (faltan <= 0) return;
    const nodo = centinela.current;
    if (!nodo) return;

    const obs = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) masTandas();
      },
      { rootMargin: '400px 0px' },
    );
    obs.observe(nodo);
    return () => obs.disconnect();
  }, [faltan, masTandas]);

  if (ordenados.length === 0) return null;

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibles.map((s) => (
          <TiltCard key={s.slug}>
            <ScraperCard scraper={s} t={t} lang={lang} publico={publico} />
          </TiltCard>
        ))}
      </div>

      {/* El contador va siempre, falte o no: es lo que convierte "hay mas
          abajo" en un dato en vez de una sorpresa. */}
      <p
        aria-live="polite"
        className="mt-6 text-center text-sm text-[var(--text-muted)]"
      >
        {visibles.length} / {ordenados.length}
      </p>

      {faltan > 0 && (
        <>
          <div className="mt-4 flex justify-center">
            <Button type="button" variant="outline" size="lg" onClick={masTandas}>
              {t.companies.loadMore}
            </Button>
          </div>
          {/* El centinela va DESPUES del boton: asi el scroll lo cruza recien
              cuando el boton ya paso, y el foco del teclado nunca salta por
              encima de un control. */}
          <div ref={centinela} aria-hidden className="h-px" />
        </>
      )}
    </div>
  );
}
