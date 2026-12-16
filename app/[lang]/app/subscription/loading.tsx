/** Esqueleto de Suscripcion: las dos tarjetas de arriba y los packs. */
export default function SubscriptionLoading() {
  return (
    <div className="mx-auto w-full max-w-(--app-content) space-y-8 p-6 md:p-8" aria-hidden>
      <div className="space-y-2">
        <Bar className="h-9 w-72" />
        <Bar className="h-4 w-96" />
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Bar className="h-44 rounded-2xl" />
        <Bar className="h-44 rounded-2xl" />
      </div>

      <div className="space-y-4">
        <Bar className="h-6 w-48" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Bar key={i} className="h-60 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

function Bar({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-[var(--surface-hover)] ${className ?? ''}`} />;
}
