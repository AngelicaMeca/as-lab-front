/**
 * Esqueleto de la grilla de sitios. Misma geometria que la real: cabecera,
 * panel de filtros de cuatro columnas y el primer lote de 12 tarjetas.
 */
export default function AppScrapersLoading() {
  return (
    <div className="mx-auto w-full max-w-(--app-content) space-y-6 p-6 md:p-8" aria-hidden>
      <div className="space-y-2">
        <Bar className="h-9 w-80" />
        <Bar className="h-4 w-full max-w-md" />
        <Bar className="h-4 w-56" />
      </div>

      <div className="surface-card grid grid-cols-1 gap-4 p-5 md:grid-cols-4">
        <div className="space-y-2 md:col-span-2">
          <Bar className="h-4 w-24" />
          <Bar className="h-10 rounded-xl" />
        </div>
        <div className="space-y-2">
          <Bar className="h-4 w-20" />
          <Bar className="h-10 rounded-xl" />
        </div>
        <div className="space-y-2">
          <Bar className="h-4 w-24" />
          <Bar className="h-10 rounded-xl" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="surface-card space-y-4 p-5">
            <div className="flex gap-3">
              <Bar className="h-14 w-14 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Bar className="h-5 w-40" />
                <Bar className="h-3 w-28" />
                <Bar className="h-3 w-20" />
              </div>
            </div>
            <Bar className="h-[3.75rem]" />
            <div className="flex items-center justify-between border-t border-[var(--surface-border)] pt-3">
              <Bar className="h-4 w-24" />
              <Bar className="h-4 w-28" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Bar({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-[var(--surface-hover)] ${className ?? ''}`} />;
}
