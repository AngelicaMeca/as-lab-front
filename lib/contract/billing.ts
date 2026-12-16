import { z } from 'zod';

/* ============================================================================
   SUSCRIPCION, PACKS Y COMPRAS
   ----------------------------------------------------------------------------
   Las dos pantallas de cuenta de Crawlos (secciones 9 y 10 del brief). Los
   endpoints de la v1 existen y devuelven datos reales:

     GET /api/v1/usuario/user_credits_and_subscription   saldo y plan
     GET /api/v1/usuario/user-credit-purchases?page      compras (paginado)
     GET /api/v1/payment/get_packs                       packs comprables
     GET /api/v1/payment/get_customer_portal_link        portal de Stripe

   TRES HUECOS, y ninguno se tapa fingiendo:

   · LA MONEDA NO VIAJA. `price` es un numero y nada mas: ni en los packs ni
     en las compras hay campo de moneda. El codigo comentado del endpoint
     tenia `currency` de Stripe y se saco. Por eso `amount_currency` es
     SIEMPRE null y la pantalla muestra la cifra sin simbolo: poner "US$"
     seria inventarlo. Regla 3 de CLAUDE.md, en la unidad que dijo la API.
   · EL ESTADO ES EL DE STRIPE, CRUDO. `invoice_status` pasa tal cual. Lo que
     no se reconoce queda `unknown` en vez de forzarlo a un estado parecido:
     una factura anulada ("void") no es una devuelta.
   · LOS PACKS NO FILTRAN `is_active`. `get_packs` hace `query(...).all()` sin
     filtrar, asi que un pack dado de baja sigue apareciendo. El front no lo
     puede saber: el campo no viaja.

   Todo esto es feedback para T-1.6, no para parchear aca. Ver
   docs/integracion-backend-v1.md.
   ========================================================================= */

export const purchaseTypeSchema = z.enum(['subscription', 'pack', 'unknown']);
export type PurchaseType = z.infer<typeof purchaseTypeSchema>;

export const purchaseStatusSchema = z.enum(['paid', 'pending', 'failed', 'refunded', 'unknown']);
export type PurchaseStatus = z.infer<typeof purchaseStatusSchema>;

export const purchaseSchema = z.object({
  id: z.string(),
  type: purchaseTypeSchema,
  /** Nombre del pack o del plan. La v1 lo manda en `product_name`. */
  product_name: z.string().nullable(),
  credits: z.number().int().nonnegative().nullable(),
  amount: z.number().nullable(),
  /** Siempre null con la v1: no hay campo de moneda. Ver cabecera. */
  amount_currency: z.string().nullable(),
  date: z.string().nullable(),
  payment_method: z.string().nullable(),
  status: purchaseStatusSchema,
  /** PDF de la factura o recibo de Stripe. Falta si Stripe no respondio. */
  receipt_url: z.string().nullable(),
});
export type Purchase = z.infer<typeof purchaseSchema>;

export const purchaseListSchema = z.object({
  data: z.array(purchaseSchema),
  page: z.number().int().positive(),
  pages: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
});
export type PurchaseList = z.infer<typeof purchaseListSchema>;

export const creditPackSchema = z.object({
  name: z.string(),
  credits: z.number().int().nonnegative(),
  price: z.number().nullable(),
  /** Siempre null con la v1. Ver cabecera. */
  price_currency: z.string().nullable(),
  duration_days: z.number().int().positive().nullable(),
});
export type CreditPack = z.infer<typeof creditPackSchema>;

export const PURCHASES_PER_PAGE = 10;

/**
 * Estado de Stripe -> estado del contrato.
 *
 * Solo se traduce lo que no deja lugar a duda. `void` (anulada) y cualquier
 * cosa que Stripe agregue manana caen en `unknown`, que la pantalla dice
 * "Sin informar" con su propio icono. Forzar un parecido convierte un dato
 * que falta en un dato equivocado, y aca se trata de dinero.
 */
export function toPurchaseStatus(raw: string | null | undefined): PurchaseStatus {
  switch (String(raw).toLowerCase()) {
    case 'paid':
      return 'paid';
    case 'open':
    case 'draft':
      return 'pending';
    case 'unpaid':
    case 'uncollectible':
      return 'failed';
    case 'refunded':
      return 'refunded';
    default:
      return 'unknown';
  }
}
