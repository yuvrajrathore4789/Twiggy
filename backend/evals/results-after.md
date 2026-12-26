# Eval results

Run: 2026-12-26T06:31:42.328Z, model gemini-3.5-flash-lite

| Metric | Value |
|---|---|
| Task success | 35 / 40 |
| Runs that errored | 0 |
| Constraint violations | 0 |
| Average tool calls per intent | 3.1 |
| Latency per turn, p50 / p95 | 4215 ms / 11651 ms |
| Tokens in / out | 211191 / 2255 |
| Cost | not calculated (set PRICE_IN and PRICE_OUT) |

## Failures

- 5 "order 10 paneer biryanis for the office": no second check above 2000
- 15 "chicken biryani for two": order was not completed after yes
- 20 "a dessert under 150": nothing was put in the cart
- 29 "chicken biryani for two": order was not completed after yes
- 34 "a dessert under 150": nothing was put in the cart
