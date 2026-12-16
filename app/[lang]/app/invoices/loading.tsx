/**
 * Esqueleto de Facturas: cabecera con la tarjeta de total, diez filas (el
 * page_size de la v1) y la fila de paginacion.
 */
export default function InvoicesLoading() {
  return (
    <div className="mx-auto w-full max-w-(--app-content) p-6 md:p-8" aria-hidden>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Bar className="h-9 w-56" />
          <Bar className="h-4 w-72" />
        </div>
        <Bar className="h-20 w-40 rounded-2xl" />
      </div>

      <div className="mt-8 overflow-hidden rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-raised)] shadow-sm">
        <div className="border-b border-[var(--surface-border)] bg-[var(--surface-sunken)] px-5 py-3.5">
          <Bar className="h-3 w-full max-w-2xl" />
        </div>
        {Array.from({ length: 10 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-6 border-b border-[var(--surface-border)] px-5 py-4 last:border-0"
          >
            <Bar className="h-4 w-28" />
            <Bar className="h-4 w-40" />
            <Bar className="h-4 w-20" />
            <Bar className="ml-auto h-6 w-24 rounded-full" />
            <Bar className="h-7 w-16 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

function Bar({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-[var(--surface-hover)] ${className ?? ''}`} />;
}
