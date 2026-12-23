import { computeUnitEconomics } from '../../domain/economics/breakeven';
import { PLANNER_PRESETS, type PlannerPresetKey } from '../../domain/economics/planner';

/** One slider step: returns, GST, goods, fees, left for ads (₹), then the ROAS needed. */
export type BillRow = [number, number, number, number, number, number];
export interface BillBrand { key: PlannerPresetKey; label: string; price: number; cod: number; naive: number; rows: BillRow[] }

const LABELS: Array<[PlannerPresetKey, string]> = [['FASHION', 'Kurta set'], ['BEAUTY', 'Face serum'], ['NUTRACEUTICALS', 'Protein powder']];
const paise = (n: number) => Math.round(n * 100) / 100;

/**
 * Every slider position, worked out at build time by the simulator's own
 * economics module, so the page does not ship that module to the browser.
 */
export function billData(): BillBrand[] {
  return LABELS.map(([key, label]) => {
    const { state } = PLANNER_PRESETS[key];
    const at = (cod: number) => computeUnitEconomics({ ...state, codShare: cod });
    return {
      key, label, price: state.price, cod: Math.round(state.codShare * 100), naive: at(state.codShare).naiveBreakEvenRoas ?? 0,
      rows: Array.from({ length: 101 }, (_, i): BillRow => {
        const e = at(i / 100);
        const b = e.breakdown;
        const neverPaid = state.price * e.blendedRtoRate;
        return [
          neverPaid + b.returnLosses + b.reverseShipping, state.price - neverPaid - b.deliveredRevenue,
          b.deliveredGoodsAndPackaging, b.forwardShipping + b.codFees + b.gatewayFees,
          e.contributionPerShippedOrder, e.trueBreakEvenRoas ?? 0,
        ].map(paise) as BillRow;
      }),
    };
  });
}
