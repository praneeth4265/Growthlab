import { z } from 'zod';
import { GST_SLABS } from './constants';

const rate = z.number().min(0).max(1);
const money = z.number().min(0);

/** Inputs to the break-even engine. All money in INR, all rates as decimals. */
export const economicsInputSchema = z.strictObject({
  /** P: selling price per order, including GST. */
  price: z.number().positive(),
  /** g: GST rate on the product. */
  gstRate: z.union(GST_SLABS.map(s => z.literal(s)) as [z.ZodLiteral<0>, z.ZodLiteral<0.05>, z.ZodLiteral<0.18>, z.ZodLiteral<0.4>]),
  /** C: cost of goods per unit. */
  cogs: money,
  /** K: packaging per order. */
  packaging: money,
  /** S_f: forward shipping per order. */
  forwardShipping: money,
  /** S_r: reverse shipping per returned order. */
  reverseShipping: money,
  /** F: COD fee per delivered COD order. */
  codFee: money,
  /** w: share of returned stock written off. */
  rtoWriteOffShare: rate,
  /** γ: payment gateway fee rate. */
  gatewayFeeRate: rate,
  /** Adds 18% GST on the gateway fee. */
  gstOnGatewayFee: z.boolean(),
  /** σ: extra surcharge on prepaid orders. */
  prepaidSurchargeRate: rate.default(0),
  /** c: share of orders paid cash on delivery. */
  codShare: rate,
  /** r_c: RTO rate of COD orders. */
  codRtoRate: rate,
  /** r_p: RTO rate of prepaid orders. */
  prepaidRtoRate: rate,
  /** X: current platform ROAS. */
  currentRoas: z.number().positive().optional(),
  /** N: monthly target of delivered orders. */
  monthlyDeliveredTarget: z.number().positive().optional(),
  /** Whether the platform's purchase value includes GST (default true). */
  purchaseValueIncludesGst: z.boolean().default(true),
});

/** Input as callers write it (defaults optional). */
export type EconomicsInput = z.input<typeof economicsInputSchema>;
/** Input after validation and defaults. */
export type ValidEconomicsInput = z.output<typeof economicsInputSchema>;
