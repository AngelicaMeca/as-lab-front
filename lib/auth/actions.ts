'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { loginWithPassword } from '@/lib/api/server';
import { AsLabApiError, ERR } from '@/lib/contract/errors';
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
  | 'password_too_long'
  | 'invalid_credentials'
  | 'no_api'
  | 'unreachable'
  | 'unexpected';

/**
 * Lo que vuelve al formulario tras un error.
 *
 * ── NO HAY CAMPO `detail`, Y ESO ES EL ARREGLO ─────────────────────────────
 *
 * Antes viajaba `err.message`, que para un backend inalcanzable es
 * "No se pudo contactar la API en http://127.0.0.1:8001. Verifica que el tunel
 * SSH siga abierto". O sea: la URL interna de la API y una pista de la
 * topologia, en el HTML de una pagina publica, para cualquiera que abra el
 * login mientras el backend este caido. Y en castellano fijo, asi que en
 * /en/login salia mezclado con el ingles.
 *
 * El motivo completo va al log del servidor (ver `logUnreachable` en
 * backend.ts). El navegador recibe un codigo, y el texto lo pone el
 * diccionario en el idioma correcto.
 *
 * `email` vuelve para poder re-rellenar el campo: React 19 resetea los inputs
 * no controlados cuando la action termina, asi que sin esto quien se equivoca
 * la contrasena tiene que volver a tipear el email — justo lo contrario de lo
 * que el mensaje de `invalid_credentials` le pide hacer. La contrasena NO
 * vuelve nunca.
 */
export type LoginState = { error: LoginErrorCode; email?: string } | null;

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
const PASSWORD_MAX = 128;

const loginInput = z.object({
  email: z.string().trim().min(1).email(),
  password: z.string().min(1).max(PASSWORD_MAX),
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

  // El email se devuelve en TODOS los errores, incluso en los de formato.
  const email = typeof formData.get('email') === 'string' ? (formData.get('email') as string) : undefined;

  if (!parsed.success) {
    // Error de formato: no se toca la API. Y se distingue cada caso, porque
    // "revisa los campos" no le dice nada a nadie.
    //
    // El caso "demasiado larga" existe aparte y no cae en `missing_password`:
    // decirle "falta la contrasena" a alguien que escribio 200 caracteres es
    // un mensaje falso sobre una entrada legitima (RNF-USA-03).
    const onEmail = parsed.error.issues.some((i) => i.path[0] === 'email');
    if (onEmail) return { error: 'invalid_email', email };

    const tooLong = parsed.error.issues.some((i) => i.path[0] === 'password' && i.code === 'too_big');
    return { error: tooLong ? 'password_too_long' : 'missing_password', email };
  }

  let token: string;
  try {
    token = await loginWithPassword(parsed.data.email, parsed.data.password);
  } catch (err) {
    if (err instanceof AsLabApiError) {
      if (err.code === ERR.INVALID_CREDENTIALS) return { error: 'invalid_credentials', email };
      if (err.code === ERR.NOT_IMPLEMENTED) return { error: 'no_api', email };
      if (err.code === ERR.BACKEND_UNREACHABLE || err.status === 503) {
        return { error: 'unreachable', email };
      }
      // El motivo va al log, no a la pantalla: `err.message` puede traer la URL
      // interna de la API.
      console.error(`[auth] el login fallo (${err.code}, status ${err.status})`);
      return { error: 'unexpected', email };
    }
    // Sin `err` en el log: el stack de un fallo de fetch puede traer la URL
    // con credenciales. Lo que se necesita saber es que fallo el login.
    console.error('[auth] el login fallo con un error no tipado');
    return { error: 'unexpected', email };
  }

  const session = await setSessionCookie(token);
  if (!session) {
    // 200 con un token que no se puede leer: no se arma una sesion a medias.
    console.error('[auth] la API devolvio 200 con un token que no se pudo decodificar');
    return { error: 'unexpected', email };
  }

  // `redirect` tira una excepcion de control de Next: va FUERA del try, o el
  // catch de arriba la trataria como un fallo del login.
  //
  // Va a la ZONA APP, no al catalogo publico. Quien acaba de iniciar sesion
  // quiere su panel: sus scrapers, su saldo, sus corridas. Mandarlo a
  // `/${lang}/scrapers` lo dejaba en la pagina publica, con el chrome del
  // sitio y el footer de autoscraping.com, sin ninguna senal de haber
  // entrado mas que el email en el header.
  redirect(`/${lang}/app/scrapers`);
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

  // A la HOME publica, no a `/${lang}/scrapers`: esa URL ahora redirige a
  // `/${lang}/app/scrapers`, asi que cerrar sesion te devolveria al panel del
  // que acabas de salir. La home es la unica pagina que sigue siendo
  // enteramente publica.
  redirect(`/${lang}`);
}
