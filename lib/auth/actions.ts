'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { loginWithPassword } from '@/lib/api/server';
import { AsLabApiError } from '@/lib/contract/errors';
import { defaultLocale, isLocale, type Locale } from '@/lib/i18n/config';
import { clearSessionCookie, setSessionCookie } from './session';

/* ============================================================================
   SERVER ACTIONS DE SESION
   ----------------------------------------------------------------------------
   Por que actions y no un route handler + fetch desde el cliente (§5): el
   error vuelve tipado a `useActionState`, Next ya le pone proteccion de origen
   a las actions, y la contrasena nunca pasa por codigo de cliente nuestro.

   Nada de lo que entra aca se loguea: ni la contrasena, ni el token, ni el
   cuerpo de la respuesta de la API.
   ========================================================================= */

/** Las claves de error que la pantalla sabe traducir. Nunca texto crudo. */
export type LoginErrorCode =
  | 'invalid_email'
  | 'missing_password'
  | 'invalid_credentials'
  | 'no_api'
  | 'unreachable'
  | 'unexpected';

export type LoginState = { error: LoginErrorCode; detail?: string } | null;

/**
 * Validacion de entrada.
 *
 * ── POR QUE NO HAY MINIMO DE LARGO EN LA CONTRASENA ────────────────────────
 *
 * El diseno decia "contrasena de 8 a 64, que es lo que pide el backend". El
 * backend NO pide eso para entrar: el unico `min_length=8` esta en
 * `auth_router.update_password`, o sea en CAMBIAR la contrasena. `POST
 * /api/auth/` no valida largo ninguno.
 *
 * Si el front exigiera 8, una cuenta vieja con una contrasena de 6 no podria
 * ni intentar el login, y el mensaje de error hablaria de una regla que el
 * sistema no tiene. Una regla de creacion de contrasenas no se aplica al
 * momento de usarla.
 *
 * El maximo de 128 no es una politica: es un limite de transporte, para no
 * mandarle un blob a la API si alguien pega medio archivo en el campo.
 */
const loginInput = z.object({
  email: z.string().trim().min(1).email(),
  password: z.string().min(1).max(128),
});

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const rawLang = formData.get('lang');
  // El idioma decide a donde se redirige: viene de un campo oculto, asi que se
  // valida como cualquier otra entrada. Un valor raro cae al idioma por defecto
  // en vez de armar una URL con lo que mando el cliente.
  const lang: Locale = typeof rawLang === 'string' && isLocale(rawLang) ? rawLang : defaultLocale;

  const parsed = loginInput.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    // Error de formato: no se toca la API. Y se distingue cual de los dos
    // campos falta, porque "revisa los campos" no le dice nada a nadie.
    const onEmail = parsed.error.issues.some((i) => i.path[0] === 'email');
    return { error: onEmail ? 'invalid_email' : 'missing_password' };
  }

  let token: string;
  try {
    token = await loginWithPassword(parsed.data.email, parsed.data.password);
  } catch (err) {
    if (err instanceof AsLabApiError) {
      if (err.code === 'INVALID_CREDENTIALS') return { error: 'invalid_credentials' };
      if (err.code === 'NOT_IMPLEMENTED') return { error: 'no_api' };
      if (err.code === 'BACKEND_UNREACHABLE' || err.status === 503) {
        return { error: 'unreachable', detail: err.message };
      }
      return { error: 'unexpected', detail: err.message };
    }
    // Sin `err` en el log: el stack de un fallo de fetch puede traer la URL
    // con credenciales. Lo que se necesita saber es que fallo el login.
    console.error('[auth] el login fallo con un error no tipado');
    return { error: 'unexpected' };
  }

  const session = await setSessionCookie(token);
  if (!session) {
    // 200 con un token que no se puede leer: no se arma una sesion a medias.
    return { error: 'unexpected' };
  }

  // `redirect` tira una excepcion de control de Next: va FUERA del try, o el
  // catch de arriba la trataria como un fallo del login.
  redirect(`/${lang}/scrapers`);
}

/**
 * Cerrar sesion.
 *
 * Es una action (POST), no un link GET, y eso importa: con un GET cualquier
 * `<img>` o prefetch de un tercero te cerraria la sesion sin que la toques.
 */
export async function logoutAction(formData: FormData): Promise<void> {
  const rawLang = formData.get('lang');
  const lang: Locale = typeof rawLang === 'string' && isLocale(rawLang) ? rawLang : defaultLocale;

  await clearSessionCookie();
  redirect(`/${lang}/scrapers`);
}
