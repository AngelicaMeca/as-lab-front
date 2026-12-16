import Link from 'next/link';
import { KeyRound, LogIn } from 'lucide-react';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';

/* ============================================================================
   "ESTA PANTALLA NECESITA UNA CUENTA"
   ----------------------------------------------------------------------------
   La zona app ya no exige sesion: el login todavia no entra en esta parte y no
   hay usuario de prueba. Pero cuatro pantallas (resumen, historial, facturas,
   suscripcion) leen datos que la v1 solo devuelve con un JWT de usuario.

   Antes esas pantallas redirigian al login. Ahora se renderizan y ponen esto.

   Por que una pieza propia y no el estado vacio de cada pantalla: "no hay
   facturas" y "no puedo saber si hay facturas" son cosas distintas, y la
   primera es una conclusion que el front no tiene derecho a sacar. Mismo
   criterio que el saldo sin informar, que no se pinta como un cero.
   ========================================================================= */

export function NeedsSession({ t, lang }: { t: Dictionary; lang: Locale }) {
  return (
    <section className="surface-card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--app-violet)]/10" aria-hidden>
        <KeyRound className="h-8 w-8 text-[var(--app-violet-ink)]" />
      </span>

      <h2 className="text-base font-semibold text-[var(--text-strong)]">{t.app.needsSession}</h2>
      <p className="max-w-lg text-sm leading-relaxed text-[var(--text-muted)]">{t.app.needsSessionHelp}</p>

      {/*
       * El enlace al login se ofrece igual: el login FUNCIONA (EP-6), lo que
       * no hay es un usuario de prueba. Quien tenga cuenta entra y ve los
       * datos reales; quien no, por lo menos sabe que la pantalla existe y
       * que no esta vacia.
       */}
      <Link
        href={`/${lang}/login`}
        className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-[var(--app-violet-ink)] underline"
      >
        <LogIn className="h-4 w-4" aria-hidden />
        {t.nav.login}
      </Link>
    </section>
  );
}
