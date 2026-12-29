'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { ScraperFeed } from '@/components/site/scraper-feed';
import type { ScraperSummary } from '@/lib/contract/scrapers';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import type { Locale } from '@/lib/i18n/config';

/* ============================================================================
   BUSCADOR DEL CATALOGO PUBLICO
   ----------------------------------------------------------------------------
   Reinstalado el 29/12/2026. Es el filtrado del viejo `CatalogBrowser`, que se
   habia borrado con la decision del 16/12 de tener un solo catalogo.

   Reusa los textos que ya estaban en `t.catalog` del diccionario: sobrevivieron
   al borrado del componente, asi que no hay que inventar copy nuevo ni dejar
   claves huerfanas.

   El filtrado es en el cliente, sobre las tarjetas que ya mando el servidor.
   Mismo motivo que en `ScraperFeed`: son ~47 filas y pedirle a la API que
   busque dejaria la pagina vacia para Google, que es la mitad de por que esta
   pagina volvio a existir (RF-WEB-02).
   ========================================================================= */

export function PublicCatalog({
  scrapers,
  t,
  lang,
}: {
  scrapers: ScraperSummary[];
  t: Dictionary;
  lang: Locale;
}) {
  const [consulta, setConsulta] = useState('');
  const [categoria, setCategoria] = useState<string>('');

  /* Las categorias salen de los datos, no de una lista fija: si manana la API
     publica una industria nueva, aparece sola. */
  const categorias = useMemo(
    () => [...new Set(scrapers.map((s) => s.category).filter(Boolean))].sort(),
    [scrapers],
  );

  const filtrados = useMemo(() => {
    const q = consulta.trim().toLowerCase();
    return scrapers.filter((s) => {
      if (categoria && s.category !== categoria) return false;
      if (!q) return true;
      /* Los cuatro ejes que pidio Angelica el 29/12/2026, iguales en los tres
         buscadores del producto: dominio, nombre del scraper, categoria y
         palabra clave (el resumen). `company` va de yapa porque el nombre
         comercial no siempre es el dominio ("Mercado Libre" vs
         "mercadolibre.com.ar") y quien busca usa el que tiene a mano.

         Un solo `includes` sobre los campos unidos, y no cinco encadenados:
         es la misma forma que usa `getScrapers` del lado del servidor
         (lib/api/server.ts) y que la grilla de sitios, asi que los tres
         buscadores se leen igual y se cambian en un solo lugar cada uno. */
      return [s.name, s.company, s.domain, s.category, s.summary]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [scrapers, consulta, categoria]);

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          {/* El icono es decorativo: quien rotula el campo es el `label`, que
              va oculto pero presente (no `placeholder`, que desaparece al
              escribir y deja al campo sin nombre). */}
          <label htmlFor="buscar-scraper" className="sr-only">
            {t.catalog.searchPlaceholder}
          </label>
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            id="buscar-scraper"
            type="search"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            placeholder={t.catalog.searchPlaceholder}
            className="h-11 w-full rounded-full border border-[var(--surface-border)] bg-[var(--surface-sunken)] pl-10 pr-4 text-sm text-[var(--text-strong)] placeholder:text-[var(--text-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-violet-ink)]"
          />
        </div>

        <div>
          <label htmlFor="filtrar-categoria" className="sr-only">
            {t.catalog.filters.category}
          </label>
          <select
            id="filtrar-categoria"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            className="h-11 w-full rounded-full border border-[var(--surface-border)] bg-[var(--surface-sunken)] px-4 text-sm text-[var(--text-strong)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-violet-ink)] sm:w-56"
          >
            <option value="">{t.catalog.filters.all}</option>
            {categorias.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtrados.length === 0 ? (
        <div className="mt-10 text-center">
          <p className="text-base font-semibold text-[var(--text-strong)]">
            {t.catalog.empty.title}
          </p>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{t.catalog.empty.body}</p>
        </div>
      ) : (
        <div className="mt-8">
          {/* `key` fuerza a `ScraperFeed` a volver a montar cuando cambia el
              filtro. Sin esto, el "mostrados" de la tanda anterior sobrevive y
              una busqueda que devuelve 3 resultados los muestra con el
              contador de la busqueda anterior. */}
          <ScraperFeed
            key={`${consulta}|${categoria}`}
            scrapers={filtrados}
            t={t}
            lang={lang}
          />
        </div>
      )}
    </div>
  );
}
