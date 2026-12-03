'use client';

import { useActionState } from 'react';
import { AlertTriangle, LogIn } from 'lucide-react';
import { loginAction, type LoginState } from '@/lib/auth/actions';
import { Button, Callout, Input, Label } from '@/components/ui/primitives';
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

export function LoginForm({ t, lang }: { t: Dictionary; lang: Locale }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, null);

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="lang" value={lang} />

      {/* El error va ARRIBA del formulario y con role="alert", para que un
          lector de pantalla lo anuncie al volver la respuesta. El icono
          acompana al texto: el color no es el unico portador (RNF-USA-02). */}
      {state && (
        <Callout tone="danger" className="items-start">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-health-broken" aria-hidden />
          <div role="alert">
            <p>{t.auth.errors[state.error]}</p>
            {state.detail && <p className="mt-1 text-xs text-[var(--text-muted)]">{state.detail}</p>}
          </div>
        </Callout>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="email">{t.auth.emailLabel}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder={t.auth.emailPlaceholder}
          required
          autoFocus
          aria-invalid={state?.error === 'invalid_email' || undefined}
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
          aria-invalid={state?.error === 'missing_password' || undefined}
        />
      </div>

      <Button type="submit" variant="brand" size="lg" className="w-full" disabled={pending}>
        <LogIn className="h-4 w-4" aria-hidden />
        {pending ? t.auth.submitting : t.auth.submit}
      </Button>
    </form>
  );
}
