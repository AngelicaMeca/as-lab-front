import 'server-only';

import { cookies } from 'next/headers';

import { apiMode } from '@/lib/api/server';
import { demoUiRequested } from '@/lib/demo';

/* ============================================================================
   SESION — LA COOKIE Y COMO SE LEE
   ----------------------------------------------------------------------------
   Doc §12.1: "el token nunca llega al navegador". Aca eso se cumple de dos
   maneras a la vez, y las dos hacen falta:

     1. `import 'server-only'` — si un componente cliente importa este modulo,
        el build falla. No es una convencion que haya que recordar.
     2. `httpOnly` — el JS de la pagina no puede leer la cookie ni con un XSS.
        Sin esto, el punto 1 solo protege al codigo que escribimos nosotros.

   Por que la cookie guarda el JWT y no un id de sesion opaco (§5): el backend
   ya sabe invalidar tokens por `token_version`, asi que un store de sesiones
   propio seria infraestructura nueva para un problema que no tenemos.
   ========================================================================= */

export const SESSION_COOKIE = 'as_lab_session';

export type Session = {
  /** El `sub` del JWT. Para MOSTRAR, nunca para autorizar. Ver abajo. */
  email: string;
  /** El JWT tal cual. Va como Bearer a la API, que es quien verifica. */
  token: string;
  /** El `exp` del JWT, en milisegundos. */
  expiresAt: number;
};

/** Payload del JWT que emite `auth_service.create_access_token` de la v1. */
type JwtPayload = {
  sub?: unknown;
  exp?: unknown;
  /** La pone `makeDemoToken`. Un JWT del backend no la trae. */
  demo?: unknown;
};

/**
 * Decodifica el payload de un JWT **sin verificar la firma**.
 *
 * ── LA REGLA QUE HACE QUE ESTO SEA SEGURO, Y NO UN AGUJERO ─────────────────
 *
 * AS Lab no tiene la `SECRET_KEY` del backend ni deberia tenerla: no es el
 * emisor del token. Por eso no puede verificar nada. Lo que lo sostiene es
 * como se usa el resultado:
 *
 *   · El payload decodificado se usa SOLO PARA MOSTRAR (el email en el
 *     encabezado, y cuando vence la sesion para no mandar un token muerto).
 *   · NUNCA PARA AUTORIZAR. No hay una sola rama del front que decida
 *     "este usuario puede X" leyendo este payload.
 *   · Toda accion real manda `token` al backend, que si verifica la firma,
 *     el `token_version` y los scopes.
 *
 * Quien pudiera plantar una cookie falsa lograria que la pantalla diga otro
 * email. Nada mas: el backend le contesta 401 a la primera accion.
 *
 * Si algun dia alguien quiere usar esto para decidir un permiso, el camino
 * correcto es preguntarle al backend, no verificar la firma aca.
 */
function decodePayload(token: string): JwtPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const json = Buffer.from(parts[1], 'base64url').toString('utf8');
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as JwtPayload;
  } catch {
    // Cookie corrupta o manipulada: no hay sesion. No es un error que valga
    // la pena reportar, y el token NO se loguea.
    return null;
  }
}

/**
 * `true` si el modo demo esta REALMENTE activo.
 *
 * `demoUiRequested()` sola no alcanza: mira `AS_LAB_DEMO_UI`, que la gente
 * deja encendida en su `.env.local` despues de probar. El modo demo tiene
 * tres guardas (ver lib/demo.ts) y la tercera es que no haya backend: con
 * uno configurado manda el backend, que es lo mismo que decide `apiMode()`
 * en los dos puntos de `lib/api/server.ts` que emiten y leen el saldo demo.
 *
 * Se consulta `apiMode()` en vez de releer el entorno aca para no tener dos
 * fuentes de verdad sobre cual es el modo.
 */
function demoSessionActive(): boolean {
  return demoUiRequested() && apiMode() === 'fixtures';
}

/**
 * `true` si el token es uno de los que fabrica `makeDemoToken`: viene con
 * `alg: 'none'`, la firma literal `demo` y `demo: true` en el payload.
 *
 * Se miran las tres marcas y alcanza con una: el header por si algun dia el
 * payload cambia, y el payload por si cambia el header.
 */
function isDemoToken(token: string, payload: JwtPayload): boolean {
  if (payload.demo === true) return true;

  const [rawHeader, , signature] = token.split('.');
  if (signature === 'demo') return true;

  try {
    const header: unknown = JSON.parse(Buffer.from(rawHeader, 'base64url').toString('utf8'));
    return !!header && typeof header === 'object' && (header as { alg?: unknown }).alg === 'none';
  } catch {
    return false;
  }
}

/** Lo que se puede saber de un JWT sin verificarlo. `null` si no sirve. */
export function readToken(token: string): Session | null {
  const payload = decodePayload(token);
  if (!payload) return null;

  // Un token sin firma SOLO vale mientras el modo demo este encendido.
  //
  // Sin esto, la cookie que deja una sesion demo sobrevive a volver al
  // backend real:
  // el front la sigue leyendo como sesion activa, le pide el saldo al backend
  // real, el backend contesta 401 y cada pantalla de la zona app registra
  // "la API rechazo la sesion". La cookie es por host, asi que apagar el modo
  // o cerrar sesion en una pestana no limpia las demas.
  //
  // Es ademas la guarda que faltaba: `decodePayload` no verifica la firma, y
  // `alg: 'none'` es justo el token que cualquiera puede fabricar. Fuera del
  // modo demo no se acepta ninguno.
  if (isDemoToken(token, payload) && !demoSessionActive()) return null;

  const { sub, exp } = payload;
  if (typeof sub !== 'string' || !sub) return null;
  if (typeof exp !== 'number' || !Number.isFinite(exp)) return null;

  const expiresAt = exp * 1000;
  if (expiresAt <= Date.now()) return null;

  return { email: sub, token, expiresAt };
}

/**
 * La sesion de quien esta pidiendo esta pagina, o `null`.
 *
 * Un token vencido se trata como "sin sesion": mandarlo al backend solo
 * conseguiria un 401 y un mensaje confuso.
 */
export async function getSession(): Promise<Session | null> {
  const status = await getSessionStatus();
  return status.state === 'active' ? status.session : null;
}

/**
 * Lo mismo, pero distinguiendo "nunca entro" de "entro y se le vencio".
 *
 * Hace falta porque `getSession()` devuelve `null` en los dos casos, y para la
 * persona NO son lo mismo: a quien se le vencio la sesion, el navbar le volvia
 * a decir "Entrar" sin ninguna explicacion y aterrizaba en el login sin saber
 * que la habian echado. Una pantalla que cambia sola y no dice por que se
 * siente como un error del sitio.
 *
 * `expired` se detecta porque la cookie TODAVIA esta pero el `exp` ya paso.
 * Cuanto dura la sesion lo decide `ACCESS_TOKEN_EXPIRES_IN` del backend, que
 * es una de las preguntas abiertas del diseno: mas razon para avisar en vez de
 * asumir que nadie se va a topar con esto.
 */
export type SessionStatus =
  | { state: 'none' }
  | { state: 'expired' }
  | { state: 'active'; session: Session };

export async function getSessionStatus(): Promise<SessionStatus> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return { state: 'none' };

  const session = readToken(raw);
  if (session) return { state: 'active', session };

  // Hay cookie pero `readToken` la rechazo. Si el unico motivo es que vencio,
  // es `expired`; si esta corrupta o manipulada, es como no tener nada.
  return hasExpiredPayload(raw) ? { state: 'expired' } : { state: 'none' };
}

/** `true` solo si el token se puede leer y su `exp` ya paso. */
function hasExpiredPayload(token: string): boolean {
  const payload = decodePayload(token);
  if (!payload) return false;

  // Un token demo descartado no es una sesion vencida: nunca fue una sesion.
  // Sin esta linea el riel diria "se te vencio la sesion" a quien solo tiene
  // la cookie que dejo el modo demo, que es mas confuso que no decir nada.
  if (isDemoToken(token, payload) && !demoSessionActive()) return false;

  const exp = payload.exp;
  return typeof exp === 'number' && Number.isFinite(exp) && exp * 1000 <= Date.now();
}

/**
 * Opciones de la cookie. Un solo lugar, para que `set` y `delete` no se
 * desincronicen: si difieren en `path`, borrar no borra nada.
 */
function cookieOptions() {
  return {
    httpOnly: true,
    // En dev se sirve por http://localhost y una cookie Secure no viajaria.
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  };
}

/**
 * Guarda la sesion. Solo se puede llamar desde una server action o un route
 * handler: Next no deja escribir cookies al renderizar.
 *
 * El `maxAge` sale del `exp` del propio token y no de una constante nuestra:
 * `ACCESS_TOKEN_EXPIRES_IN` lo decide el backend y nadie nos avisa si cambia
 * (es una de las preguntas abiertas del diseno). Asi la cookie y el token
 * vencen juntos, siempre.
 */
export async function setSessionCookie(token: string): Promise<Session | null> {
  const session = readToken(token);
  if (!session) return null;

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    ...cookieOptions(),
    // `Math.max(1, ...)`: con un token de menos de un segundo de vida el floor
    // daria 0, el navegador descartaria la cookie y la action redirigiria como
    // si todo hubiera ido bien. Un login sin sesion y sin error.
    maxAge: Math.max(1, Math.floor((session.expiresAt - Date.now()) / 1000)),
  });

  return session;
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete({ name: SESSION_COOKIE, ...cookieOptions() });
}
