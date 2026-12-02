import type { Dictionary } from '@/lib/i18n/dictionaries/es';

/* ============================================================================
   EJEMPLO DE OUTPUT EN TABLA
   ----------------------------------------------------------------------------
   Doc §12.3, literal: "Ejemplo de output visible en tabla, no en JSON crudo".

   Es una de las decisiones de UX mas importantes del catalogo. Un comprador
   que ve `{"name":"...","price":4850}` tiene que traducirlo mentalmente; uno
   que ve una tabla entiende en un segundo si esos son los datos que necesita.
   ========================================================================= */

function renderCell(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Si' : 'No';
  if (typeof value === 'number') return new Intl.NumberFormat('es-AR').format(value);
  return String(value);
}

export function OutputTable({
  columns,
  rows,
  t,
}: {
  columns: { key: string; label: string }[];
  rows: Record<string, unknown>[];
  t: Dictionary;
}) {
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--surface-border)] px-4 py-6 text-center text-sm text-[var(--text-muted)]">
        {t.detail.outputExampleEmpty}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--surface-border)]">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">{t.detail.outputExample}</caption>
        <thead>
          <tr className="bg-[var(--surface-sunken)]">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className="whitespace-nowrap px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-t border-[var(--surface-border)]">
              {columns.map((c) => (
                <td key={c.key} className="px-3.5 py-2.5 text-[var(--text)]">
                  {renderCell(row[c.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
