# Economics: the break-even engine

Code: `src/domain/economics/`. Tests: `tests/unit/economics/`. All money is INR. Rates are decimals.

## Inputs

| Symbol | Meaning |
|---|---|
| P | Selling price per order, including GST |
| g | GST rate on the product: 0, 0.05, 0.18 or 0.40 (GST 2.0 slabs) |
| C | Cost of goods per unit |
| K | Packaging per order |
| S_f | Forward shipping per order |
| S_r | Reverse (RTO) shipping per returned order |
| F | COD fee per delivered COD order |
| w | Share of returned stock written off (0..1) |
| γ (gamma) | Payment gateway fee rate |
| gstOnFee | Adds 18% GST on the gateway fee |
| σ (sigma) | Extra platform surcharge on prepaid orders (default 0) |
| c | Share of orders paid cash on delivery |
| r_c, r_p | RTO rate for COD and prepaid orders |
| X | Current platform ROAS (optional) |
| N | Monthly target of delivered orders (optional) |

## Formulas

```
R  = P / (1 + g)                         net revenue per delivered order
r  = c·r_c + (1 − c)·r_p                 blended RTO rate
d  = 1 − r                               delivery rate
γ' = γ·(gstOnFee ? 1.18 : 1) + σ         effective gateway rate, prepaid orders only

CM (contribution per shipped order, i.e. per platform-reported purchase) =
      d·R                    revenue from delivered orders
    − d·(C + K)              goods and packaging of delivered orders
    − r·(K + w·C)            packaging lost and stock written off on returns
    − S_f                    forward shipping on every shipped order
    − r·S_r                  reverse shipping on returns
    − F·c·(1 − r_c)          COD fee on delivered COD orders
    − γ'·P·(1 − c)           gateway fee on prepaid orders (not refunded on returns)

trueBreakEvenRoas  = V / CM              undefined if CM ≤ 0 ("not profitable at any ROAS")
naiveBreakEvenRoas = V / (P − C − K − S_f − γ'·P)
maxCpaPerPurchase  = CM
maxCacPerDelivered = CM / d
profitPerOrderAtX  = CM − V / X
shippedOrdersNeeded = N / d
monthlySpendAtX    = (N / d)·V / X       dailySpend = monthlySpendAtX / 30
breakEvenSpendCap  = (N / d)·CM
```

V is the purchase value the ad platform reports per order: P by default, or R when the platform is set up to report values excluding GST.

## Assumptions (exported as `ECONOMICS_ASSUMPTIONS`)

1. The platform purchase value includes GST (V = P). A toggle switches to ex-GST (V = R).
2. Every placed order counts as a platform purchase, COD included.
3. Prepaid orders that are returned are refunded, so they earn no revenue.
4. Gateway fees are not refunded on returns.
5. The naive break-even is what you get by ignoring GST, returns, the COD fee and the prepaid-only gateway split.

## Hand-worked cases

All three cases share these inputs: P = 1,180, g = 0.18, C = 300, K = 30, S_f = 70, S_r = 70, F = 35, w = 0.2, γ = 0.02, gstOnFee = true, σ = 0.

### Case A (headline): c = 0.6, r_c = 0.30, r_p = 0.05

| Step | Working | Value |
|---|---|---|
| R | 1,180 / 1.18 | 1,000.00 |
| r | 0.6 × 0.30 + 0.4 × 0.05 = 0.18 + 0.02 | 0.20 |
| d | 1 − 0.20 | 0.80 |
| γ' | 0.02 × 1.18 + 0 | 0.0236 |
| d·R | 0.80 × 1,000 | 800.00 |
| d·(C + K) | 0.80 × 330 | 264.00 |
| r·(K + w·C) | 0.20 × (30 + 0.2 × 300) = 0.20 × 90 | 18.00 |
| S_f | | 70.00 |
| r·S_r | 0.20 × 70 | 14.00 |
| F·c·(1 − r_c) | 35 × 0.6 × 0.7 | 14.70 |
| γ'·P·(1 − c) | 0.0236 × 1,180 × 0.4 = 0.0236 × 472 | 11.1392 |
| **CM** | 800 − 264 − 18 − 70 − 14 − 14.70 − 11.1392 | **408.1608** |
| **True break-even ROAS** | 1,180 / 408.1608 | **2.8910** |
| Naive margin | 1,180 − 300 − 30 − 70 − 0.0236 × 1,180 = 780 − 27.848 | 752.152 |
| **Naive break-even ROAS** | 1,180 / 752.152 | **1.5688** |
| **Profit per order at ROAS 2.5** | 408.1608 − 1,180 / 2.5 = 408.1608 − 472 | **−63.8392** |
| Max CPA per purchase | = CM | 408.16 |
| Max CAC per delivered order | 408.1608 / 0.80 | 510.20 |

Plan for N = 1,000 delivered orders a month at ROAS 2.5:

| Step | Working | Value |
|---|---|---|
| Shipped orders needed | 1,000 / 0.80 | 1,250 |
| Monthly spend at 2.5 | 1,250 × 1,180 / 2.5 | 5,90,000 |
| Daily spend | 5,90,000 / 30 | 19,666.67 |
| Break-even spend cap | 1,250 × 408.1608 | 5,10,201.00 |

At ROAS 2.5 the brand would spend ₹5.9 lakh to earn ₹5.1 lakh of contribution: a loss of ₹79,799 a month, the same as 1,250 × −63.8392.

### Case B: Case A with r_c = 0.20

| Step | Working | Value |
|---|---|---|
| r | 0.6 × 0.20 + 0.4 × 0.05 = 0.12 + 0.02 | 0.14 |
| d | 1 − 0.14 | 0.86 |
| d·R | 0.86 × 1,000 | 860.00 |
| d·(C + K) | 0.86 × 330 | 283.80 |
| r·(K + w·C) | 0.14 × 90 | 12.60 |
| S_f | | 70.00 |
| r·S_r | 0.14 × 70 | 9.80 |
| F·c·(1 − r_c) | 35 × 0.6 × 0.8 | 16.80 |
| γ'·P·(1 − c) | unchanged | 11.1392 |
| **CM** | 860 − 283.80 − 12.60 − 70 − 9.80 − 16.80 − 11.1392 | **455.8608** |
| **True break-even ROAS** | 1,180 / 455.8608 | **2.5885** |

### Case C: Case A with c = 0.40

| Step | Working | Value |
|---|---|---|
| r | 0.4 × 0.30 + 0.6 × 0.05 = 0.12 + 0.03 | 0.15 |
| d | 1 − 0.15 | 0.85 |
| d·R | 0.85 × 1,000 | 850.00 |
| d·(C + K) | 0.85 × 330 | 280.50 |
| r·(K + w·C) | 0.15 × 90 | 13.50 |
| S_f | | 70.00 |
| r·S_r | 0.15 × 70 | 10.50 |
| F·c·(1 − r_c) | 35 × 0.4 × 0.7 | 9.80 |
| γ'·P·(1 − c) | 0.0236 × 1,180 × 0.6 = 0.0236 × 708 | 16.7088 |
| **CM** | 850 − 280.50 − 13.50 − 70 − 10.50 − 9.80 − 16.7088 | **448.9912** |
| **True break-even ROAS** | 1,180 / 448.9912 | **2.6281** |

### What the cases teach

- Cutting COD RTO from 30% to 20% (Case B) lowers break-even from 2.89 to 2.59.
- Shifting the order mix from 60% to 40% COD (Case C) lowers it to 2.63, even though prepaid orders pay more gateway fees.
- The naive figure (1.57) is wrong by a factor of almost 2. A campaign at ROAS 2.5 looks very profitable on the naive view and loses ₹64 on every order in reality.

## Sanity checks covered by tests

- **No GST, no COD, no fees on delivery, no returns:** CM equals the naive margin, so true and naive break-even are identical.
- **100% COD:** no gateway fee; RTO equals the COD rate.
- **100% prepaid:** no COD fee; RTO equals the prepaid rate.
- **CM ≤ 0:** true break-even is reported as "not profitable at any ROAS" rather than a negative or infinite number.
- **MRP:** a printed MRP includes GST. Selling at a discount gives P = MRP × (1 − discount), and R = P / (1 + g).
- **Input validation:** rates must be within 0..1, prices must be above 0, GST must be one of the four slabs.

## Default values

The case numbers above are fixed test inputs. Scenario defaults, such as COD RTO 0.22 and prepaid RTO 0.03, come from the research report (`reports/Asli ROAS Lab elite plan.md`, section 4) and are set in the scenario presets, not here.
