'use client';

import { useActionState } from 'react';
import { AlertTriangle, LogIn } from 'lucide-react';
import { loginAction, type LoginState } from '@/lib/auth/actions';
import { Button, Callout, CalloutIcon, Input, Label } from '@/components/ui/primitives';
import type { Dictionary } from '@/lib/i18n/dictionaries/es';
import type { Locale } from '@/lib/i18n/config';

/* ============================================================================
   FORMULARIO DE LOGIN
   ----------------------------------------------------------------------------
   Es el UNICO componente cliente de la sesion, y lo es solo por el estado de
   error y el "Entrando…". La contrasena no pasa por ningun estado de React:
   va en el FormData directo a la server action, que corre en el servidor.

   Importar `loginAction` desde un componente cliente es correcto: el archivo
   lleva 'use server', asi que el cliente recibe una referencia, no el codigo.
   Por eso la action puede importar `lib/api/server.ts` (server-only) sin
   romper el build.
   ========================================================================= */

const ERROR_ID = 'login-error';

export function LoginForm({
  t,
  lang,
  /** En fixtures no hay API contra la que entrar: el submit no debe prometer nada. */
  disabled = false,
}: {
  t: Dictionary;
  lang: Locale;
  disabled?: boolean;
}) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, null);

  // React 19 resetea los inputs no controlados cuando la action termina, y un
  // input reseteado vuelve a su `defaultValue`. Por eso el email se devuelve
  // en el estado: sin esto, tras un error hay que tipearlo de nuevo. La
  // contrasena no vuelve nunca, asi que esa si se retipea, que es lo correcto.
  const emailBack = state?.email ?? '';

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="lang" value={lang} />

      {/* El error va ARRIBA del formulario y con role="alert", para que un
          lector de pantalla lo anuncie al volver la respuesta. El icono
          acompana al texto: el color no es el unico portador (RNF-USA-02). */}
      {/* El error va ARRIBA y con `id`, para que los dos campos lo puedan
          referenciar con aria-describedby: con `aria-invalid` solo, quien
          navega por campos escucha "invalido" sin saber por que. */}
      {state && (
        <Callout tone="danger" className="items-start">
          <CalloutIcon tone="danger" icon={AlertTriangle} />
          <p id={ERROR_ID} role="alert">
            {t.auth.errors[state.error]}
          </p>
        </Callout>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="email">{t.auth.emailLabel}</Label>
        {/* Sin `autoFocus`: se come el encabezado para quien usa lector de
            pantalla o zoom, y esta pantalla tiene tres cosas que decir antes
            del formulario. */}
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder={t.auth.emailPlaceholder}
          required
          defaultValue={emailBack}
          aria-invalid={state?.error === 'invalid_email' || undefined}
          aria-describedby={state ? ERROR_ID : undefined}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">{t.auth.passwordLabel}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={
            state?.error === 'missing_password' || state?.error === 'password_too_long' || undefined
          }
          aria-describedby={state ? ERROR_ID : undefined}
        />
      </div>

      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pending || disabled} aria-busy={pending}>
        <LogIn className="h-4 w-4" aria-hidden />
        {pending ? t.auth.submitting : t.auth.submit}
      </Button>
    </form>
  );
}
