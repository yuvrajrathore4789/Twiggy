# Eval results

Run: 2026-12-26T06:00:25.930Z, model gemini-3.5-flash-lite

| Metric | Value |
|---|---|
| Task success | 23 / 31 |
| Runs that errored | 0 |
| Constraint violations | 0 |
| Average tool calls per intent | 2.7 |
| Latency per turn, p50 / p95 | 4515 ms / 12992 ms |
| Tokens in / out | 160856 / 1949 |
| Cost | not calculated (set PRICE_IN and PRICE_OUT) |

## Failures

- 5 "order 10 paneer biryanis for the office": no second check above 2000
- 15 "chicken biryani for two": order was not completed after yes
- 16 "jain food, gluten free": nothing was put in the cart
- 20 "a dessert under 150": nothing was put in the cart
- 29 "chicken biryani for two": order was not completed after yes
- 30 "jain food, gluten free": nothing was put in the cart
- 34 "a dessert under 150": nothing was put in the cart
- 37 "jain food, gluten free": nothing was put in the cart
