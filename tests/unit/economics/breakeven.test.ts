import { describe, it, expect } from 'vitest';
import {
  computeUnitEconomics,
  sellingPriceFromMrp,
  netRevenueFromPrice,
  ECONOMICS_ASSUMPTIONS,
  type EconomicsInput,
} from '../../../src/domain/economics';

// Hand-worked in docs/ECONOMICS.md. Tolerance 0.01 means 2 decimal places.
const caseA: EconomicsInput = {
  price: 1180,
  gstRate: 0.18,
  cogs: 300,
  packaging: 30,
  forwardShipping: 70,
  reverseShipping: 70,
  codFee: 35,
  rtoWriteOffShare: 0.2,
  gatewayFeeRate: 0.02,
  gstOnGatewayFee: true,
  prepaidSurchargeRate: 0,
  codShare: 0.6,
  codRtoRate: 0.3,
  prepaidRtoRate: 0.05,
};

const close = (actual: number | null, expected: number) => {
  expect(actual).not.toBeNull();
  expect(actual!).toBeCloseTo(expected, 2);
};

describe('Case A (headline)', () => {
  const result = computeUnitEconomics({ ...caseA, currentRoas: 2.5, monthlyDeliveredTarget: 1000 });

  it('computes every intermediate value', () => {
    close(result.netRevenuePerDelivered, 1000);
    close(result.blendedRtoRate, 0.2);
    close(result.deliveryRate, 0.8);
    expect(result.effectiveGatewayRate).toBeCloseTo(0.0236, 6);
    close(result.breakdown.deliveredRevenue, 800);
    close(result.breakdown.deliveredGoodsAndPackaging, 264);
    close(result.breakdown.returnLosses, 18);
    close(result.breakdown.forwardShipping, 70);
    close(result.breakdown.reverseShipping, 14);
    close(result.breakdown.codFees, 14.7);
    close(result.breakdown.gatewayFees, 11.1392);
  });

  it('contribution per shipped order ≈ 408.16', () => {
    close(result.contributionPerShippedOrder, 408.16);
  });

  it('true break-even ROAS ≈ 2.89 and naive ≈ 1.57', () => {
    close(result.trueBreakEvenRoas, 2.89);
    close(result.naiveBreakEvenRoas, 1.57);
  });

  it('loses ≈ ₹63.84 per order at ROAS 2.5', () => {
    close(result.atCurrentRoas!.profitPerOrder, -63.84);
  });

  it('caps CPA and CAC at contribution', () => {
    close(result.maxCpaPerPurchase, 408.16);
    close(result.maxCacPerDelivered, 510.2);
  });

  it('plans spend for 1,000 delivered orders a month', () => {
    const plan = result.plan!;
    close(plan.shippedOrdersNeeded, 1250);
    close(plan.monthlySpendAtCurrentRoas!, 590000);
    close(plan.dailySpendAtCurrentRoas!, 19666.67);
    close(plan.breakEvenSpendCap, 510201);
  });

  it('is marked profitable per order before ad cost', () => {
    expect(result.isProfitable).toBe(true);
  });
});

describe('Cases B and C', () => {
  it('Case A with COD RTO 0.20 → true break-even ≈ 2.59', () => {
    close(computeUnitEconomics({ ...caseA, codRtoRate: 0.2 }).trueBreakEvenRoas, 2.59);
  });

  it('Case A with COD share 0.40 → true break-even ≈ 2.63', () => {
    close(computeUnitEconomics({ ...caseA, codShare: 0.4 }).trueBreakEvenRoas, 2.63);
  });
});

describe('Edge cases', () => {
  it('reports "not profitable at any ROAS" when contribution is zero or negative', () => {
    const result = computeUnitEconomics({ ...caseA, cogs: 1100 });
    expect(result.contributionPerShippedOrder).toBeLessThanOrEqual(0);
    expect(result.isProfitable).toBe(false);
    expect(result.trueBreakEvenRoas).toBeNull();
  });

  it('returns null naive break-even when the naive margin is zero or negative', () => {
    expect(computeUnitEconomics({ ...caseA, cogs: 1100 }).naiveBreakEvenRoas).toBeNull();
  });

  it('100% COD: no gateway fee and RTO equals the COD rate', () => {
    const result = computeUnitEconomics({ ...caseA, codShare: 1 });
    expect(result.breakdown.gatewayFees).toBe(0);
    close(result.blendedRtoRate, 0.3);
  });

  it('100% prepaid: no COD fee and RTO equals the prepaid rate', () => {
    const result = computeUnitEconomics({ ...caseA, codShare: 0 });
    expect(result.breakdown.codFees).toBe(0);
    close(result.blendedRtoRate, 0.05);
  });

  it('with no GST, no COD, no returns: true break-even equals naive', () => {
    const result = computeUnitEconomics({
      ...caseA,
      gstRate: 0,
      codShare: 0,
      codFee: 0,
      codRtoRate: 0,
      prepaidRtoRate: 0,
    });
    expect(result.trueBreakEvenRoas!).toBeCloseTo(result.naiveBreakEvenRoas!, 10);
  });

  it('zero RTO keeps true break-even above naive while GST applies', () => {
    const result = computeUnitEconomics({ ...caseA, codRtoRate: 0, prepaidRtoRate: 0 });
    expect(result.deliveryRate).toBe(1);
    expect(result.trueBreakEvenRoas!).toBeGreaterThan(result.naiveBreakEvenRoas!);
  });

  it('adds the prepaid surcharge to the gateway rate', () => {
    const result = computeUnitEconomics({ ...caseA, prepaidSurchargeRate: 0.01 });
    expect(result.effectiveGatewayRate).toBeCloseTo(0.0336, 6);
  });

  it('ex-GST platform values use R instead of P as the purchase value', () => {
    const inclusive = computeUnitEconomics(caseA);
    const exGst = computeUnitEconomics({ ...caseA, purchaseValueIncludesGst: false });
    close(exGst.trueBreakEvenRoas, 1000 / inclusive.contributionPerShippedOrder);
  });

  it('omits ROAS and plan figures when X and N are not given', () => {
    const result = computeUnitEconomics(caseA);
    expect(result.atCurrentRoas).toBeUndefined();
    expect(result.plan).toBeUndefined();
  });

  it('plans the spend cap from N alone, without a current ROAS', () => {
    const plan = computeUnitEconomics({ ...caseA, monthlyDeliveredTarget: 1000 }).plan!;
    close(plan.breakEvenSpendCap, 510201);
    expect(plan.monthlySpendAtCurrentRoas).toBeUndefined();
  });
});

describe('MRP back-calculation', () => {
  it('a printed MRP includes GST; selling at a discount gives P', () => {
    close(sellingPriceFromMrp(1499, 0.2), 1199.2);
    close(netRevenueFromPrice(1199.2, 0.05), 1142.1);
  });

  it('selling at MRP gives P = MRP', () => {
    expect(sellingPriceFromMrp(1180)).toBe(1180);
    close(netRevenueFromPrice(1180, 0.18), 1000);
  });

  it('rejects invalid MRP inputs', () => {
    expect(() => sellingPriceFromMrp(0)).toThrow();
    expect(() => sellingPriceFromMrp(1000, 1)).toThrow();
  });
});

describe('Input validation', () => {
  it('rejects rates outside 0..1', () => {
    expect(() => computeUnitEconomics({ ...caseA, codShare: 1.2 })).toThrow();
    expect(() => computeUnitEconomics({ ...caseA, codRtoRate: -0.1 })).toThrow();
  });

  it('rejects non-positive prices and negative costs', () => {
    expect(() => computeUnitEconomics({ ...caseA, price: 0 })).toThrow();
    expect(() => computeUnitEconomics({ ...caseA, cogs: -1 })).toThrow();
  });

  it('only accepts the GST 2.0 slabs', () => {
    expect(() => computeUnitEconomics({ ...caseA, gstRate: 0.12 as never })).toThrow();
    for (const gstRate of [0, 0.05, 0.18, 0.4] as const) {
      expect(() => computeUnitEconomics({ ...caseA, gstRate })).not.toThrow();
    }
  });

  it('rejects a non-positive current ROAS or delivered target', () => {
    expect(() => computeUnitEconomics({ ...caseA, currentRoas: 0 })).toThrow();
    expect(() => computeUnitEconomics({ ...caseA, monthlyDeliveredTarget: -5 })).toThrow();
  });
});

describe('Assumptions', () => {
  it('exports the assumptions shown in the UI', () => {
    expect(ECONOMICS_ASSUMPTIONS.length).toBeGreaterThanOrEqual(4);
  });
});
