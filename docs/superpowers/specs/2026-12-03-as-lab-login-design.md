# Login de AS Lab y entrada desde autoscraping.com

Diseño · 2026-12-03 · EP-6 / T-7.2 · estado: **propuesto**

Toca dos repos:

- `D:\autoscraping-front-nuevo` — el sitio público (Next 13, Tailwind 3, Netlify)
- `D:\as-lab-front` — AS Lab (Next 16, Tailwind 4)

---

## 1. Para qué, y por qué ahora

Hoy AS Lab es de solo lectura: muestra el catálogo real del servidor, genera el
formulario del `input_schema`, valida y calcula el techo de costo, y después se
detiene. `createRun` devuelve **401 `AUTH_REQUIRED`** a propósito, porque lanzar
una corrida gasta créditos de una cuenta y AS Lab no sabe de quién es la cuenta.

El backend, en cambio, ya tiene todo lo necesario. Verificado el 2026-12-03
contra el servidor por el túnel SSH:

| Endpoint | Qué da |
|---|---|
| `POST /api/auth/` | JWT Bearer. Form-encoded: `email`, `password`. Probado: rechaza credenciales falsas con 400 |
| `GET /api/v1/usuario/user_credits_and_subscription` | créditos disponibles, suscripción activa, planes |
| `POST /api/v1/crawler/run` | lanza la corrida. Pide scope `client` |
| `GET /api/v1/crawler/get_user_crawler_executions` | historial |
| `GET /api/v1/crawler/download_records/{execution_id}` | resultados |
| `POST /api/auth/recuperar_password`, `/update_password` | recuperación de contraseña |

**La sesión es la única pieza que falta.** No es un formulario más: es lo que
convierte un catálogo que se mira en un lab que se usa.

Del lado del sitio público falta la puerta: el navbar no tiene por dónde entrar.

## 2. Objetivos

1. Un botón **Iniciar sesión** en el navbar de autoscraping.com, desktop y mobile,
   que lleva a AS Lab.
2. Una pantalla de login en AS Lab (es/en) contra `POST /api/auth/` real.
3. Sesión que el navegador no puede leer, que sobrevive al refresh y se puede
   cerrar.
4. Con sesión abierta, AS Lab muestra **quién sos y cuántos créditos tenés de
   verdad**, y el techo de costo deja de decir "calculado por el front".

## 3. No objetivos

Quedan fuera **a propósito**, y cada uno con su ID para que no parezcan olvidos:

| Fuera de alcance | Por qué |
|---|---|
| Lanzar corridas | **T-7.2**, la tarea siguiente. Este diseño deja la sesión lista para que `createRun` solo tenga que mandar el Bearer |
| Historial y panel de cliente | **T-7.3** |
| **Crear cuenta** | Decidido hoy con el PO: opción 1. Ver §4 |
| Recuperar contraseña (pantalla) | La API existe; la UI espera a que haya cuentas de verdad usándose |
| Panel de admin | **T-7.4** |
| Precio del crédito en USD | **Q2**, decide Francisco. Se sigue mostrando en créditos |

## 4. Restricciones, y la que duele

**`user.activo` nace en `False`, y verificar el email no lo cambia.**
`user_service.create_user` crea el usuario inactivo y manda un mail de
verificación; `auth_router.verify_email` sella `email_verified_at`, marca el
token como usado y crea un lead en Asana, pero **nunca pone `activo = True`**.
Y `auth_service.generate_token` rechaza el login con `if not user.activo`.

O sea: **quien se registra solo y verifica su mail sigue sin poder entrar**
hasta que una persona le activa la cuenta a mano y le da el scope `client`. Esa
es la **Q9** (activación automática o manual, dueño Francisco) y la respuesta de
hoy del backend es: manual.

Por eso la decisión del PO fue **solo login, sin "crear cuenta"**: una pantalla
de registro produciría usuarios que no pueden entrar, y soporte. Que el registro
funcione de punta a punta es un pedido al backend (que `verify_email` active la
cuenta y otorgue el scope `client`), no trabajo de este front.

**Consecuencia directa en la UI, y no es cosmética:** el backend devuelve el
mismo 400 con el mismo texto (`"Error al iniciar sesion"`) para contraseña
equivocada y para cuenta sin activar. El front **no puede distinguirlos**, así
que el mensaje de error tiene que cubrir los dos casos sin mentir en ninguno
(RNF-USA-03). Ver §6.4.

Otras restricciones:

- **El token nunca llega al navegador** (doc §12.1). No es una convención: en
  AS Lab `lib/api/server.ts` lleva `import 'server-only'` y un componente
  cliente que lo importe **rompe el build**.
- **Al servidor se llega por túnel SSH**, una sola conexión TCP multiplexada. Ya
  hay concurrencia acotada (`MAX_IN_FLIGHT = 5`) y un reintento.
- **Los dos repos tienen stacks distintos** (Next 13/Tailwind 3 vs Next
  16/Tailwind 4). No se comparte código entre ellos, solo un link.
- **AS Lab todavía no tiene URL.** No está deployado y el dominio depende de la
  **Q1**. El botón no puede llevar a un 404 en producción.
- **El sitio tiene CI con chequeos propios** (`check:naming`, `check:links`,
  `check:routes`, entre otros). La regla de marca es `AUTOScraping`, exacto.

## 5. Caminos considerados

### Dónde vive la sesión

| | Cómo | Veredicto |
|---|---|---|
| **A. Cookie `httpOnly` con el JWT** | El route handler setea la cookie; el server la lee en cada request | **Elegida.** El JS de la página no puede leer el token ni con XSS. Cero infraestructura nueva. El backend ya sabe invalidar por `token_version` |
| B. Cookie con un id opaco + store de sesiones | Redis o tabla propia, el JWT queda del lado del server | Permite revocar desde AS Lab, pero AS Lab no tiene store y el backend ya tiene `token_version`. Es infraestructura para un problema que no tenemos |
| C. Token en `localStorage`, `Authorization` desde el cliente | Lo que hace casi cualquier SPA | **Descartada.** Es exactamente lo que prohíbe §12.1: un XSS se lleva el token y la URL de la API queda expuesta en el bundle |

### Cómo se manda el formulario

**Elegida: server action.** Menos código que un route handler + `fetch`, el
error vuelve tipado con `useActionState`, y Next ya le pone protección de origen
a las actions. La alternativa (route handler + fetch desde el cliente) obligaría
a manejar el POST y el CSRF a mano sin ganar nada.

### Cómo apunta el botón del sitio

**Elegida: `NEXT_PUBLIC_LAB_URL`, y si está vacía el botón no se renderiza.** El
sitio se puede mergear y deployar hoy sin publicar un link muerto, y el día que
AS Lab tenga URL se prende con una variable de entorno, sin tocar código. Las
alternativas eran hardcodear un dominio que todavía no existe (Q1) o dejar el
botón sin merge hasta el deploy, que bloquea una cosa con la otra.

## 6. El diseño

### 6.1 El botón, en `components/navbar.tsx`

Dos árboles separados, y es fácil tocar uno y olvidar el otro:

- **Desktop**, antes del CTA violeta: link en estilo secundario (mismo
  `textClass` que "Academy" y "Empresa") con el icono `LogIn` de lucide. No
  compite con "Agendar reunión", que sigue siendo el CTA principal: el sitio
  vende, el lab es para quien ya es cliente.
- **Mobile**, en el menú full-screen, arriba del botón de "Agendar reunión", en
  el mismo formato de tarjeta que los demás ítems.

Decisiones:

- **La etiqueta visible es "Iniciar sesión" / "Sign in", y no nombra el
  producto.** La Q1 (nombre y dominios) está abierta: poner "AS Lab" en el
  navbar del sitio comercial es tomar una decisión de marca que no es nuestra.
  El nombre aparecerá solo cuando la Q1 se cierre.
- Misma pestaña, no `_blank`. Es una puerta de entrada al producto, no una
  referencia externa.
- Textos nuevos en `lib/i18n/dictionaries/{es,en}.ts`, bajo `t.nav`.
- `NEXT_PUBLIC_LAB_URL` documentada en `.env.example`. Sin valor → sin botón.

### 6.2 La sesión, en AS Lab

Un archivo nuevo, `lib/auth/session.ts`, con `import 'server-only'`:

```
as_lab_session   httpOnly · Secure (fuera de dev) · SameSite=Lax · path=/
                 valor: el JWT tal cual lo devolvió /api/auth/
                 maxAge: el `exp` del propio token
```

`getSession()` lee la cookie, decodifica el payload del JWT (base64, **sin
verificar la firma**) y devuelve `{ email, token, expiresAt }`, o `null` si no
hay cookie o ya venció.

**Por qué no se verifica la firma, y qué regla lo hace seguro:** AS Lab no tiene
la `SECRET_KEY` del backend ni debería tenerla. El payload decodificado se usa
**solo para mostrar** (el email en el encabezado) y **nunca para autorizar**.
Toda acción real manda el token al backend, que sí verifica. Quien pudiera
plantar una cookie falsa lograría que la pantalla diga otro email, y nada más:
el backend le devolvería 401. Esta regla va escrita en el archivo, porque es la
que lo sostiene.

### 6.3 La pantalla, `app/[lang]/login/page.tsx`

Server component con el formulario. Email + contraseña, los dos requeridos,
validados con Zod antes de salir (email con formato, contraseña de 8 a 64, que
es lo que pide el backend). Primitivas propias de `components/ui/primitives.tsx`,
ningún hex fuera de `app/globals.css`.

Dice tres cosas, y ninguna es decorativa:

1. **Qué destraba la sesión**: ejecutar scrapers y ver el saldo real.
2. **Que las cuentas las da de alta el equipo**, con el contacto para pedir una.
   Sin esto, quien no tiene cuenta queda en una pantalla sin salida.
3. **Que el catálogo se puede ver sin entrar**, con link a `/[lang]/scrapers`.
   El login no es un muro: la mitad del producto es pública.

### 6.4 La acción de login

`lib/auth/actions.ts`, server action:

1. Valida con Zod. Error de formato → vuelve al formulario sin tocar la API.
2. Llama a `loginWithPassword()` en `lib/api/server.ts`, que hace el
   `POST /api/auth/` con `application/x-www-form-urlencoded`.
3. **200** → setea la cookie y `redirect(/${lang}/scrapers)`.
4. **400** → un único mensaje, porque el backend no distingue los casos:

   > Email o contraseña incorrectos. Si tu cuenta es nueva, puede que todavía no
   > esté activada: escribinos y la activamos.

   Es la verdad completa. Decir solo "contraseña incorrecta" mandaría a alguien
   con la cuenta sin activar a probar su contraseña veinte veces.
5. **Backend caído** → el 503 con motivo que ya devuelve `v1()`, no un error
   genérico.

Nunca se loguea la contraseña, ni el token, ni el cuerpo de la respuesta.

`logout` es otra server action: borra la cookie y redirige. **Por POST, no un
link GET** — con GET, cualquier imagen o prefetch de un tercero te cierra la
sesión.

### 6.5 Lo que cambia con sesión abierta

- **`app/[lang]/layout.tsx`**: donde hoy hay solo el aviso del modo, aparece el
  email, los créditos y un botón de salir; sin sesión, un link a `/login`.
- **`estimateRun`**: hoy devuelve `balance: null`, `sufficient_balance: null`,
  `computed_by: 'front'`. Con sesión consulta
  `user_credits_and_subscription` y llena el saldo real, y el panel deja de
  mostrar la nota de "calculado localmente". El techo sigue siendo un techo
  (RF-CRE-02), no una predicción.
- **`createRun`**: **no cambia en esta tarea.** Sigue devolviendo 401, con el
  mensaje corregido: ya no dice "AS Lab no tiene login" sino que falta T-7.2.

### 6.6 La trampa de caché, que es el bug más probable de todo esto

El catálogo se sirve con ISR (`next: { revalidate }`) y eso está bien: es igual
para todos. **Una respuesta que depende de quién pregunta no puede entrar nunca
en esa caché**, o el saldo de una persona se le sirve a otra.

Por eso:

- Toda llamada con el Bearer del usuario va con `cache: 'no-store'`. Sin
  excepciones.
- El token **se pasa como argumento explícito** a las funciones del gateway. No
  se leen cookies dentro de `lib/api/backend.ts`: ese archivo es un traductor
  v1 → contrato y tiene que seguir siendo una función de sus argumentos.
- La página de login y cualquier página con datos de la sesión son dinámicas.

### 6.7 Qué NO se toca

`lib/api/backend.ts` no aprende a autenticar por su cuenta; `lib/contract/*` no
cambia (`runEstimateSchema` ya tiene `balance` nullable, previendo esto);
`AS_LAB_API_KEY` sigue siendo el token de servicio para la v2 y **no se mezcla**
con el JWT del usuario.

## 7. Verificación

Un build verde no prueba nada acá: los errores de frontera servidor/cliente y de
cookies salen en runtime.

1. `npx tsc --noEmit` y `npm run build` en los dos repos.
2. En el sitio: con `NEXT_PUBLIC_LAB_URL` vacía **no hay botón**; con valor, el
   botón aparece en desktop y en mobile y navega. Correr los chequeos del repo
   (`npm run check:naming`, `check:links`, `check:routes`).
3. En AS Lab, contra el servidor real por el túnel:
   - credenciales falsas → el mensaje de §6.4, sin cookie seteada;
   - credenciales reales → cookie puesta, redirección, email y créditos en
     pantalla (**hace falta una cuenta activa con scope `client`**: hay que
     pedirla, no se puede probar sin eso);
   - refresh → la sesión sigue; salir → la cookie se va y el catálogo se sigue
     viendo.
4. **Que el token no esté en el navegador**: buscarlo en `document.cookie`, en
   el HTML servido y en el bundle. Las tres tienen que dar vacío.
5. **Que no haya cruce de caché**: pedir el estimado con dos sesiones distintas
   y verificar que el saldo no se repite.
6. Modo fixtures (`AS_LAB_USE_FIXTURES=1`): el login tiene que decir que no hay
   API contra la que entrar, no fingir una sesión.

## 8. Lo que queda a quien implemente

- El texto exacto de los mensajes en es/en (el sentido está en §6.3 y §6.4).
- Dónde exactamente cae el email/créditos en el encabezado: eso lo valida
  `as-lab-design`, no se decide acá.
- Si la cookie se llama `as_lab_session` o algo mejor.

## 9. Preguntas que esto deja abiertas

| Pregunta | Dueño |
|---|---|
| ¿`verify_email` va a activar la cuenta y dar el scope `client`? Sin eso no hay registro posible (Q9) | Francisco / Emiliano |
| ¿Quién activa cuentas hoy, y por dónde se pide una? Va escrito en la pantalla de login | Francisco |
| ¿Con qué URL se alcanza el backend desde un deploy? Hoy solo por túnel SSH a `127.0.0.1:8001` | Emiliano |
| ¿Qué dominio tiene AS Lab? (Q1) Define el valor de `NEXT_PUBLIC_LAB_URL` | Francisco |
| ¿`ACCESS_TOKEN_EXPIRES_IN` cuántos días es en producción? Define cuánto dura la sesión | Emiliano |
