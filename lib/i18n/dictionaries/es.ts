/**
 * El diccionario español es la fuente de la forma: `Dictionary` se deriva de
 * acá y el inglés tiene que cumplirlo. Si agregás una clave en es y te olvidás
 * en en, el type-check falla. Por eso NO lleva `as const`: con literales,
 * cada string del inglés chocaría contra el texto español exacto.
 */
export const es = {
  /** Unidades que la API puede usar para el precio. Ver priceUnitSchema. */
  units: {
    credits: 'créditos',
  },
  nav: {
    catalog: 'Catálogo',
    pricing: 'Precios',
    docs: 'Docs',
    login: 'Entrar',
  },
  landing: {
    eyebrow: 'AUTOScraping Lab',
    title: 'Elegí un scraper y corrélo.',
    titleAccent: 'Sin pipeline, sin esperas.',
    subtitle:
      'Catálogo de scrapers con salud verificada. Cargás los inputs, ejecutás la corrida y descargás los resultados. Pagás solo por los registros que obtenés.',
    ctaCatalog: 'Ver el catálogo',
    ctaDocs: 'Leer la API',
    principles: [
      {
        title: 'Catálogo honesto',
        body: 'Solo publicamos scrapers con salud verificada. Si uno se rompe, se pausa solo y nunca te cobramos un resultado vacío.',
      },
      {
        title: 'Corridas a demanda',
        body: 'No vendemos datasets precalculados. Cada resultado nace de una corrida que pediste vos, con los límites que vos pusiste.',
      },
      {
        title: 'API y agentes primero',
        body: 'Todo lo que hacés acá se puede hacer por API documentada y desde un agente de IA por MCP.',
      },
    ],
  },
  catalog: {
    title: 'Catálogo de scrapers',
    subtitle: 'Cada tarjeta muestra qué extrae, qué necesita y cuánto cuesta. Un clic para probarlo.',
    searchPlaceholder: 'Buscar por sitio, categoría o dato...',
    filters: {
      all: 'Todos',
      category: 'Categoría',
      type: 'Tipo',
      provider: 'Origen',
      discovery: 'Discovery',
      pdp: 'Detalle',
      own: 'Propio',
      brightdata: 'Bright Data',
    },
    /* Plantillas, no funciones: el diccionario viaja entero a un componente
       cliente (CatalogBrowser) y React no deja pasar funciones por esa
       frontera. {n} lo reemplaza formatCount() en lib/utils.ts. */
    resultCount: { one: '1 scraper', many: '{n} scrapers' },
    empty: {
      title: 'No hay scrapers que coincidan',
      body: 'Probá con menos filtros, o pedinos el scraper que necesitás.',
      cta: 'Pedir un scraper',
    },
    card: {
      extracts: 'Extrae',
      needs: 'Necesita',
      per1k: 'por 1.000 registros',
      try: 'Probar',
      unavailable: 'No disponible',
      viewDetail: 'Ver detalle',
    },
  },
  health: {
    healthy: 'Verificado',
    degraded: 'Con observaciones',
    broken: 'Fuera de servicio',
    unknown: 'Sin verificar',
    checked: 'Verificado',
    degradedWarning:
      'Este scraper funciona pero tiene un problema conocido de calidad de datos. Revisá el detalle antes de usar los resultados.',
    brokenWarning: 'Este scraper está pausado porque dejó de funcionar. No se puede ejecutar.',
    unreportedWarning:
      'La API conectada todavía no reporta salud de scrapers: solo dice si está activo o pausado. Este scraper se puede ejecutar, pero nadie verificó que los datos salgan bien.',
    unknownWarning: 'Este scraper todavía no pasó la verificación de salud. No se puede ejecutar.',
  },
  detail: {
    backToCatalog: 'Volver al catálogo',
    whatItExtracts: 'Qué extrae',
    inputs: 'Qué necesita',
    outputExample: 'Ejemplo de resultado',
    outputExampleEmpty: 'Todavía no hay un ejemplo de resultado para este scraper.',
    pricing: 'Precio',
    source: 'Origen',
    sourceOwn: 'Scraper propio de AUTOScraping',
    sourceBrightData: 'Colector de Bright Data',
    sourceUnknown: 'La API no informa el origen de este scraper.',
    limitsUnknown: 'La API no define límites para este scraper.',
    limits: 'Límites',
    maxRecords: 'Registros por corrida (por defecto)',
    timeout: 'Tiempo máximo de corrida',
    required: 'requerido',
    optional: 'opcional',
  },
  run: {
    panelTitle: 'Probar scraper',
    inputsLabel: 'Inputs',
    limitLabel: 'Máximo de registros',
    limitHelp: 'Nunca vamos a cobrarte más registros que este límite.',
    estimate: 'Costo máximo',
    estimateHelp: 'Es un techo. Se cobra solo lo que la corrida realmente obtiene.',
    submit: 'Ejecutar corrida',
    submitting: 'Lanzando...',
    close: 'Cerrar',
    oneLineperInput: 'Un valor por línea.',
    booleanYes: 'Sí',
    booleanNo: 'No',
    unsupportedField: 'Este campo todavía no se puede cargar desde la web.',
    balance: 'Tu saldo',
    balanceUnknown: 'sin informar',
    insufficient:
      'Con este límite el costo máximo supera tu saldo. Bajá el límite de registros o sumá créditos.',
    estimateLocal:
      'Techo calculado por AS Lab con la misma fórmula que usa el backend (registros × precio del catálogo), porque la API todavía no expone la estimación por HTTP.',
  },
  /** Pantalla de login y lo que la sesion habilita. EP-6. */
  auth: {
    eyebrow: 'Tu cuenta',
    title: 'Entrá a',
    titleAccent: 'AS Lab',
    subtitle: 'Con la sesión abierta ves tu saldo real de créditos y podés ejecutar los scrapers del catálogo.',
    emailLabel: 'Email',
    emailPlaceholder: 'vos@empresa.com',
    passwordLabel: 'Contraseña',
    submit: 'Entrar',
    submitting: 'Entrando…',
    unlocksTitle: 'Qué destraba la sesión',
    unlocks: [
      'Ejecutar scrapers con tu cuenta.',
      'Ver tu saldo real de créditos, no una estimación.',
    ],
    expiredNotice:
      'Tu sesión caducó. Volvé a entrar para seguir donde estabas.',
    forgotPassword:
      '¿Ya tenés cuenta y te olvidaste la contraseña? Escribinos y te la reseteamos.',
    fixturesNotice:
      'AS Lab está corriendo con datos de demostración: no hay ninguna API contra la que iniciar sesión. El catálogo se puede recorrer igual.',
    noAccountTitle: 'Todavía no hay registro abierto',
    noAccountBody:
      'Las cuentas de AS Lab las damos de alta nosotros, una por una. Escribinos y la activamos.',
    noAccountCta: 'Pedir una cuenta',
    newTab: '(se abre en una pestaña nueva)',
    browseTitle: 'El catálogo se ve sin entrar',
    browseBody: 'Podés recorrer los scrapers, ver qué devuelven y cuánto cuestan sin cuenta.',
    browseCta: 'Ver el catálogo',
    errors: {
      invalid_email: 'Escribí un email válido.',
      missing_password: 'Falta la contraseña.',
      password_too_long: 'Esa contraseña es más larga de lo que podemos enviar. Revísala.',
      invalid_credentials:
        'Email o contraseña incorrectos. Si tu cuenta es nueva, puede que todavía no esté activada: escribinos y la activamos.',
      no_api:
        'No hay API contra la que iniciar sesión: AS Lab está corriendo con datos de demostración.',
      unreachable: 'No se pudo contactar la API. Volvé a intentar en un momento.',
      unexpected: 'Algo falló de nuestro lado al iniciar sesión. Volvé a intentar.',
    },
  },
  /** Encabezado con sesion abierta. */
  session: {
    signedInAs: 'Sesión de',
    creditsUnknown: 'saldo sin informar',
    expired: 'Sesión caducada',
    logout: 'Salir',
  },
  provisional: {
    v1Label: 'Catálogo real, salud sin verificar',
    v1Body:
      'Los scrapers y los precios salen de la API real de AS Lab. Esa API todavía no reporta salud de scrapers (solo activo o pausado) ni los pausados, así que no podemos decirte qué está verificado. Los precios están en créditos, la unidad del backend; cuánto vale un crédito en dólares es parte del modelo de negocio todavía abierto. Las corridas necesitan cuenta: el login ya funciona, lanzarlas todavía no (T-7.2).',
    label: 'Datos de demostración',
    body: 'La API v2 todavía no existe (EP-5). El catálogo y los precios que ves son fixtures con la salud real de la auditoría del 18/11/2026. Los precios son provisorios hasta que se cierre el modelo de negocio.',
  },
  footer: {
    product: 'Producto',
    company: 'AUTOScraping',
    legal: 'Legales',
    backToSite: 'Ir a autoscraping.com',
    rights: 'Todos los derechos reservados.',
  },
};

export type Dictionary = typeof es;
