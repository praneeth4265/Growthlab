# Daily launch log

One entry a day during the launch month. Numbers from the admin "Launch metrics" page (REAL) are kept apart from anything modelled.

| Date | Spend (Meta / Google) | Sign-ups | Activated | Cost per activated (paid / blended) | Outbox (sent / dead) | AI debriefs (AI / template / gate rejects) | What changed | What I learned |
|---|---|---|---|---|---|---|---|---|
| YYYY-MM-DD | ₹ / ₹ | | | ₹ / ₹ | / | / / | | |

## Weekly checks
- Scoring review: top 20 versus random 20 verdicts. Is the top list clearly better? If not, change the weights in `src/domain/gtm/score.ts` and note why here.
- Tracking: logged versus sent to Meta per event. Sent should rise with consented adults, never above.
- Institutes in the review queue: merge or keep.
