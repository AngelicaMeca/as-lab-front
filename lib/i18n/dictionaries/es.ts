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
    solutions: 'Soluciones',
    resources: 'Recursos',
    featuredSolutions: 'Soluciones Destacadas',
    dataFactoryDesc: 'Entrega automatizada de datos adaptada a las necesidades de tu negocio de manera regular.',
    dataSquadDesc: 'Equipos expertos colaborando directamente contigo a lo largo del ciclo de vida del dato.',
    blog: 'Blog',
    blogDesc: 'Artículos y guías',
    social: 'Social Media',
    socialDesc: 'Nuestro trabajo real',
    company: 'Empresa',
    bookMeeting: 'Agendar Reunión',
    catalog: 'Catálogo',
    pricing: 'Precios',
    docs: 'Docs',
    dashboard: 'Mi panel',
    login: 'Entrar',
    /* Rotulos del menu compacto. Son `aria-label` de un boton que solo
       muestra un icono: sin esto un lector de pantalla anuncia "boton" y
       nada mas (WCAG 4.1.2). */
    menuOpen: 'Abrir el menú',
    menuClose: 'Cerrar el menú',
  },
  landing: {
    eyebrow: 'AUTOScraping Lab',
    title: 'Elegí un scraper y corrélo.',
    titleAccent: 'Sin pipeline, sin esperas.',
    subtitle:
      'Catálogo de scrapers con salud verificada. Cargás los inputs, ejecutás la corrida y descargás los resultados. Pagás solo por los registros que obtenés.',
    ctaCatalog: 'Ver el catálogo',
    featuredTitle: 'Listos para correr',
    featuredSubtitleVerified: 'Verificados en la última revisión de salud.',
    featuredSubtitleUnreported: 'Publicados y ejecutables. La API todavía no reporta salud, así que no podemos decirte cuáles están verificados.',
    /* Catalogo caido EN LA LANDING. No se reusa `companies.error` porque su
       bajada dice "la sesion sigue abierta", y en la zona publica no hay
       sesion de la que hablar: el aviso quedaria contestando una pregunta
       que nadie hizo. */
    catalogDown: 'No pudimos leer el catálogo.',
    catalogDownHint: 'No es que no haya scrapers: es la API del catálogo la que no respondió. Probá de nuevo en un momento.',
    ctaDocs: 'Leer la API',
    /* Rotulos de los controles del deck de principios. El componente
       vendorizado los trae en ingles fijo; se los pasamos traducidos para
       que un lector de pantalla en español no escuche "Previous slide". */
    principlesDeck: {
      group: 'Los principios de AS Lab',
      slide: 'principio',
      prev: 'Principio anterior',
      next: 'Principio siguiente',
      list: 'Principios',
      goTo: 'Ir al principio',
    },
    /* El texto que acompana al deck. Los tres puntos NO repiten los tres
       principios de las cards: los bajan a lo que el producto hace de
       verdad, y cada uno cuelga de algo que el contrato ya sostiene (el
       output de ejemplo del §12.3, el techo de costo de RF-CRE-02, el
       `health_source` del contrato). Nada de planes ni de precios: eso es
       la Q2 y no la decide quien programa. */
    principlesAside: {
      eyebrow: 'Cómo trabajamos',
      title: 'El proceso es el producto',
      body: 'Casi todos los proveedores de datos te venden el resultado y se guardan el proceso: no sabés de cuándo es el dato, ni qué se intentó, ni por qué faltan filas. Acá cada corrida deja a la vista sus inputs, su fecha y su costo. Eso es lo que hacen posible estos tres principios.',
      points: [
        {
          title: 'Ves la salida antes de correr',
          body: 'Cada scraper muestra un ejemplo real de su output, en tabla y con los nombres de columna que vas a recibir.',
        },
        {
          title: 'El costo es un techo',
          body: 'Lo calculamos antes de ejecutar, por cada 1.000 registros. Es un techo, no una predicción: podés pagar menos, nunca más.',
        },
        {
          title: 'Si nadie lo verificó, lo decimos',
          body: 'Cuando no podemos confirmar la salud de un scraper, la tarjeta lo dice. Preferimos quedar mal a pintar un verde que no medimos.',
        },
      ],
    },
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
    searchPlaceholder: 'Dominio, scraper, categoría o palabra clave…',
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
    label: 'Datos de demostración',
    body: 'La API v2 todavía no existe (EP-5). El catálogo y los precios que ves son fixtures con la salud real de la auditoría del 18/11/2026. Los precios son provisorios hasta que se cierre el modelo de negocio.',
  },
  /** Zona app: el dashboard de la cuenta. Doc EP-7, zona app de globals.css. */
  app: {
    brandSuffix: 'Lab',
    nav: {
      overview: 'Resumen',
      scrapers: 'Scrapers',
      runs: 'Historial',
      subscription: 'Suscripción',
      invoices: 'Facturas',
    },
    groupAccount: 'Cuenta',
    navSections: 'Secciones',
    noSession: 'Sin sesión',
    noSessionHelp: 'El catálogo se ve igual. El saldo, el historial y las facturas necesitan una cuenta.',
    needsSession: 'Esta pantalla necesita una cuenta',
    needsSessionHelp: 'La API pide un usuario para devolver estos datos. El login todavía no entra en esta parte, así que acá no hay nada que mostrar: no es que esté vacío.',
    groupWork: 'Trabajo',
    openMenu: 'Abrir el menú',
    closeMenu: 'Cerrar el menú',
    youAre: 'Tu cuenta',
    credits: 'Saldo',
    creditsUnknown: 'sin informar',
    plan: 'Plan',
    planUnknown: 'sin informar',
    backToSite: 'Ir a autoscraping.com',
  },
  /**
   * Grilla de sitios y scrapers de un sitio. Es la estructura de dos niveles
   * con la que se entra al catálogo: sitio primero, scraper después.
   */
  /* Detalle del scraper dentro de la app: las tres pestanas de la seccion 7
     del brief de Crawlos. */
  appDetail: {
    tabsLabel: 'Vistas del scraper',
    tabRun: 'Correr',
    tabInput: 'Input',
    tabOutput: 'Output',
    runWithApi: 'Corré este scraper desde la API',
    runWithApiHelp:
      'Copiá el comando y reemplazá YOUR_TOKEN por tu token. El límite de registros del ejemplo es el mínimo: subilo cuando sepas que la salida te sirve.',
    noCurl: 'La API todavía no publica un comando de ejemplo para este scraper.',
    copy: 'Copiar',
    copied: 'Copiado',
    notRunnable: 'Este scraper no se puede ejecutar ahora. El comando queda igual, como referencia.',
    inputHelp: 'Estos son los campos que el scraper espera. El formulario para enviarlos está en el panel de corrida, que pide sesión.',
    noInputs: 'Este scraper no pide ningún campo de entrada.',
    colField: 'Campo',
    colType: 'Tipo',
    colRequired: 'Obligatorio',
    colHelp: 'Para qué sirve',
    yes: 'Sí',
    no: 'No',
  },

  companies: {
    title: 'Scrapers listos para usar',
    subtitle: 'Elegí el sitio del que querés datos y después el scraper.',
    counter: 'scrapers en',
    counterSites: 'sitios',
    searchLabel: 'Buscar sitio o scraper',
    searchPlaceholder: 'Dominio, scraper, categoría o palabra clave…',
    categoryLabel: 'Industria',
    categoryAll: 'Todas',
    sortLabel: 'Ordenar por',
    sortName: 'Nombre (A → Z)',
    sortNameDesc: 'Nombre (Z → A)',
    sortCategory: 'Industria (A → Z)',
    sortCount: 'Más scrapers primero',
    sortCountAsc: 'Menos scrapers primero',
    viewLabel: 'Vista',
    viewCards: 'Tarjetas',
    viewList: 'Lista',
    colSite: 'Sitio',
    colCategory: 'Industria',
    colScrapers: 'Scrapers',
    colUnverified: 'Sin verificar',
    sortAsc: 'orden ascendente',
    sortDesc: 'orden descendente',
    sortBy: 'Ordenar por',
    view: 'Ver scrapers',
    scraperOne: 'scraper',
    scraperMany: 'scrapers',
    runnableNone: 'ninguno verificado',
    empty: 'Ningún sitio coincide con lo que buscás.',
    emptyHint: 'Probá con el dominio (amazon.com) o limpiá los filtros.',
    loadMore: 'Ver más sitios',
    allShown: 'Eso es todo lo que hay publicado hoy.',
    missing: '¿No está el sitio que necesitás? Escribinos y lo armamos.',
    backToSites: 'Volver a los sitios',
    ofSite: 'Scrapers de',
    siteEmpty: 'Este sitio no tiene scrapers publicados.',
    siteScrapers: 'Scrapers de este sitio',
    error: 'No se pudo leer el catálogo.',
    errorHint: 'La sesión sigue abierta. Es la API del catálogo la que no respondió.',
    detail: 'Ver detalle',
  },
  /** Suscripción y créditos. Doc EP-4. */
  subscription: {
    title: 'Suscripción y créditos',
    subtitle: 'Tu plan, tu saldo y los packs que podés comprar.',
    planTitle: 'Plan activo',
    planNone: 'Sin plan informado',
    planNoneHelp: 'La API no informó ningún plan para esta cuenta.',
    manage: 'Gestionar la suscripción',
    manageHelp: 'Se abre el portal de pagos, fuera de AS Lab.',
    packsTitle: 'Packs de créditos',
    packsEmpty: 'La API no devolvió packs para esta cuenta.',
    packsError: 'No se pudieron leer los packs. No es que no haya: es que la API no respondió.',
    packCredits: 'créditos',
    buy: 'Comprar',
    unavailable: 'La compra todavía no está conectada en AS Lab.',
    unavailableHelp: 'El backend ya la expone; falta la pantalla de pago. Nada acá cobra nada.',
    priceProvisional: 'Precio provisorio: cuánto vale un crédito en dólares es parte del modelo de negocio todavía abierto (Q2).',
  },
  /** Historial de compras de créditos. */
  invoices: {
    title: 'Facturas',
    subtitle: 'Las compras de créditos de esta cuenta.',
    totalLabel: 'Comprado en total',
    pageLabel: 'Comprado en esta página',
    notReported: 'sin informar',
    columns: {
      date: 'Fecha',
      concept: 'Concepto',
      type: 'Tipo',
      credits: 'Créditos',
      amount: 'Importe',
      status: 'Estado',
    },
    typeSubscription: 'Suscripción',
    typePack: 'Pack',
    typeUnknown: 'sin informar',
    status: {
      paid: 'Pagada',
      pending: 'Pendiente',
      failed: 'Fallida',
      refunded: 'Devuelta',
      unknown: 'Sin informar',
    },
    empty: 'Todavía no hay compras en esta cuenta.',
    emptyHint: 'Cuando compres créditos, cada compra aparece acá con su comprobante.',
    error: 'No se pudieron leer las compras.',
    retry: 'Volver a intentar',
  },
  /** Resumen de la cuenta. */
  overview: {
    title: 'Resumen',
    subtitle: 'Tu saldo, tu plan y las últimas corridas de la cuenta.',
    creditsTitle: 'Saldo disponible',
    creditsHelp: 'Es el saldo que informa la API. Cada corrida reserva créditos antes de arrancar y cobra solo los registros que obtiene.',
    creditsUnknownHelp: 'La API no informó tu saldo. La sesión sigue abierta: es el dato lo que falta, no la cuenta.',
    planTitle: 'Plan activo',
    planUnknownHelp: 'La API no informó ningún plan para esta cuenta.',
    planProvisional: 'Los planes y los precios todavía no están cerrados (Q2).',
    lastRuns: 'Últimas corridas',
    seeAllRuns: 'Ver el historial completo',
    browseTitle: 'Elegí un scraper',
    browseBody: 'El catálogo dice qué extrae cada uno, qué necesita y cuánto cuesta.',
    browseCta: 'Ir al catálogo',
  },
  /** Historial de corridas. Doc RF-RES-01. */
  runs: {
    title: 'Historial de corridas',
    subtitle: 'Cada corrida que lanzó esta cuenta, con lo que obtuvo.',
    searchLabel: 'Buscar por scraper',
    searchPlaceholder: 'Nombre del scraper…',
    statusLabel: 'Estado',
    statusAll: 'Todos los estados',
    filter: 'Filtrar',
    clearFilters: 'Limpiar',
    columns: {
      id: 'ID',
      scraper: 'Scraper',
      status: 'Estado',
      started: 'Inicio (UTC)',
      ended: 'Fin (UTC)',
      records: 'Registros',
      inputs: 'Inputs',
      limit: 'Límite',
    },
    status: {
      QUEUED: 'En cola',
      STARTING: 'Arrancando',
      RUNNING: 'En curso',
      SUCCEEDED: 'Completada',
      PARTIAL: 'Parcial',
      FAILED: 'Falló',
      CANCELLED: 'Detenida',
      TIMED_OUT: 'Tiempo agotado',
      LAUNCH_FAILED: 'No arrancó',
    },
    external: 'Proveedor externo',
    externalHelp: 'La ejecutó un proveedor externo, no un scraper propio.',
    copyId: 'Copiar el ID de la corrida',
    copied: 'Copiado',
    stillRunning: 'todavía en curso',
    pageOf: 'Página {n} de {m}',
    countLabel: { one: '1 corrida', many: '{n} corridas' },
    prev: 'Anterior',
    next: 'Siguiente',
    empty: {
      title: 'Todavía no hay corridas',
      body: 'Cuando lances una corrida desde el catálogo, va a aparecer acá con lo que obtuvo.',
      cta: 'Ir al catálogo',
    },
    emptyFiltered: {
      title: 'Ninguna corrida coincide',
      body: 'Probá con otro nombre de scraper o sacá el filtro de estado.',
    },
    emptyOutOfRange: {
      title: 'Esa página no existe',
      body: 'El historial tiene menos páginas que la que pediste. Volvé a la primera.',
      cta: 'Ir a la primera página',
    },
    emptyFixtures: {
      title: 'No hay historial con datos de demostración',
      body: 'AS Lab está corriendo con fixtures: no hay ninguna API donde se hayan lanzado corridas, así que el historial está vacío a propósito en vez de mostrarte corridas inventadas.',
    },
    noSlugNote:
      'La API todavía no devuelve el slug del scraper en el historial, así que las filas no se pueden abrir en el catálogo (T-1.6).',
    missingColumnsNote:
      'La API tampoco devuelve la tasa de éxito, los créditos cobrados ni el motivo de un fallo, aunque los tenga guardados (T-1.6).',
    notReported: 'La API no informó este dato',
    pagination: 'Paginación del historial',
    loadError: 'No se pudo leer el historial.',
  },
  siteFooter: {
    tagline: 'Convertimos la web en tu ventaja competitiva.',
    links: 'Links',
    contact: 'Contacto',
    home: 'Inicio',
    dataFactory: 'Data Factory',
    dataSquad: 'Data Squad',
    about: 'Nosotros',
    privacy: 'Política de Privacidad',
    terms: 'Términos de Servicio',
    disclaimer: 'Aviso Legal',
    cookies: 'Política de Cookies',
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
