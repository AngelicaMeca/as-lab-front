/**
 * Esqueleto del resumen.
 *
 * Hace falta de verdad: el layout de la zona app es `force-dynamic` y espera
 * la sesion y el saldo antes de que la pagina empiece, asi que sin esto entrar
 * al panel es mirar una pantalla en blanco hasta que la API conteste.
 *
 * La geometria es la MISMA que la de la pagina —dos tarjetas en grilla con la
 * altura real, cinco filas de corridas, la tarjeta del catalogo— para que al
 * llegar los datos nada salte de lugar. Un esqueleto con otra forma que el
 * contenido es un salto de layout con pasos extra.
 */
export default function OverviewLoading() {
  return (
    <div className="mx-auto w-full max-w-(--app-content) space-y-8 p-6 md:p-8" aria-hidden>
      <div className="space-y-2">
        <Bar className="h-9 w-48" />
        <Bar className="h-4 w-80" />
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Bar className="h-44 rounded-2xl" />
        <Bar className="h-44 rounded-2xl" />
      </div>

      <div className="space-y-3">
        <Bar className="h-6 w-40" />
        <div className="surface-card divide-y divide-[var(--surface-border)] shadow-sm">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-3 px-5 py-3.5">
              <div className="space-y-1.5">
                <Bar className="h-4 w-44" />
                <Bar className="h-3 w-28" />
              </div>
              <Bar className="h-6 w-24 rounded-full" />
            </div>
          ))}
        </div>
      </div>

      <Bar className="h-24 rounded-2xl" />
    </div>
  );
}

function Bar({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-[var(--surface-hover)] ${className ?? ''}`} />;
}
