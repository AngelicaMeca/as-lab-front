/**
 * Esqueleto del historial. Misma geometria que la tabla real: la barra de
 * filtros, ocho filas de 53px y la fila de paginacion. Ver el comentario del
 * esqueleto del resumen.
 */
export default function RunsLoading() {
  return (
    <div className="mx-auto w-full max-w-(--app-content) space-y-6 p-6 md:p-8" aria-hidden>
      <div className="space-y-2">
        <Bar className="h-9 w-72" />
        <Bar className="h-4 w-96" />
      </div>

      {/* Barra de filtros */}
      <div className="surface-card grid grid-cols-1 gap-4 p-5 shadow-sm md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] md:items-end">
        <div className="space-y-2">
          <Bar className="h-4 w-32" />
          <Bar className="h-10 rounded-xl" />
        </div>
        <div className="space-y-2">
          <Bar className="h-4 w-16" />
          <Bar className="h-10 rounded-xl" />
        </div>
        <Bar className="h-10 w-24 rounded-full" />
      </div>

      {/* Tabla */}
      <div className="overflow-hidden rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-raised)] shadow-sm">
        <div className="border-b border-[var(--surface-border)] bg-[var(--surface-sunken)] px-6 py-3.5">
          <Bar className="h-3 w-full max-w-3xl" />
        </div>
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-6 border-b border-[var(--surface-border)] px-6 py-4 last:border-0"
          >
            <Bar className="h-4 w-28" />
            <Bar className="h-4 w-40" />
            <Bar className="h-6 w-24 rounded-full" />
            <Bar className="ml-auto h-4 w-20" />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <Bar className="h-3 w-44" />
        <div className="flex gap-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <Bar key={i} className="h-8 w-8" />
          ))}
        </div>
      </div>
    </div>
  );
}

function Bar({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-[var(--surface-hover)] ${className ?? ''}`} />;
}
