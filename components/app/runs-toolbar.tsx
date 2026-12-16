import * as React from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import type { RunStatus } from '@/lib/contract/runs';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import type { Locale } from '@/lib/i18n/config';
import { Button, Input, Label, Select } from '@/components/ui/primitives';

/**
 * Filtros del historial.
 *
 * Es un `<form method="get">` y no un componente cliente con estado: los
 * filtros quedan en la URL, asi que una busqueda se puede compartir, marcar y
 * recargar, el boton atras del navegador funciona, y la pantalla sigue siendo
 * de servidor. Tambien funciona sin JavaScript.
 *
 * `page` NO viaja en el form: al cambiar un filtro hay que volver a la pagina
 * 1, porque el resultado filtrado puede tener menos paginas que la que estabas
 * mirando y quedarias en un listado vacio sin entender por que.
 *
 * El `<select>` de estado ofrece solo los estados que la API conectada sabe
 * filtrar sin perder filas: los decide `runHistoryFilterableStatuses()`.
 */
export function RunsToolbar({
  t,
  lang,
  q,
  status,
  statuses,
  hasFilters,
}: {
  t: Dictionary;
  lang: Locale;
  q: string;
  status: RunStatus | '';
  statuses: RunStatus[];
  hasFilters: boolean;
}) {
  return (
    <form
      method="get"
      className="surface-card grid grid-cols-1 gap-4 p-5 shadow-sm md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] md:items-end"
    >
      <div>
        <Label htmlFor="runs-q" className="mb-2">
          {t.runs.searchLabel}
        </Label>
        <div className="relative">
          <Input
            id="runs-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder={t.runs.searchPlaceholder}
            className="pr-10"
          />
          <Search
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden
          />
        </div>
      </div>

      <div>
        <Label htmlFor="runs-status" className="mb-2">
          {t.runs.statusLabel}
        </Label>
        <Select id="runs-status" name="status" defaultValue={status}>
          <option value="">{t.runs.statusAll}</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {t.runs.status[s]}
            </option>
          ))}
        </Select>
      </div>

      <div className="flex items-center gap-2">
        <Button type="submit" variant="brand" size="md">
          {t.runs.filter}
        </Button>
        {hasFilters && (
          <Link
            href={`/${lang}/app/runs`}
            className="rounded-full px-3 py-2 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-sunken)] hover:text-[var(--text-strong)]"
          >
            {t.runs.clearFilters}
          </Link>
        )}
      </div>
    </form>
  );
}
