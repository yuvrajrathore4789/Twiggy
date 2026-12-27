# Twiggy Genie

Order food from an AI assistant over MCP, or from Twiggy's own chat.

**Live:** https://twiggy-rh8b.onrender.com
**MCP endpoint:** https://twiggy-rh8b.onrender.com/mcp

Tested on the live server with MCP Inspector. Design details are in [ARCHITECTURE.md](ARCHITECTURE.md).

Stack: Express, MongoDB Atlas, React (Vite), MCP (Streamable HTTP), LangGraph, Gemini.

## Features
- Sign up, log in, profile with diet, allergies, city, address and budget
- Search with cuisine, veg, price, rating and delivery time filters
- Order lifecycle (simulated), tracking and cancellation
- MCP server with per-user tokens and typed input and output schemas
- Chat with tool trace, dish cards and a confirmation before every order
- Bonus: voice input and spoken replies, Hinglish, time-of-day suggestions, "my usual", group orders

## Get a test token
```
curl -X POST https://twiggy-rh8b.onrender.com/api/eval/token -H "Content-Type: application/json" -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```
Diet: veg, jain, eggetarian, nonveg. Use the token as the Bearer token for the MCP endpoint.

## Try it in MCP Inspector
Run `npx @modelcontextprotocol/inspector`, choose Streamable HTTP, enter the MCP endpoint and add the header `Authorization: Bearer <token>`.

## MCP tools
| Tool | Purpose |
|---|---|
| search_restaurants | Open restaurants with safe dishes |
| get_menu | Safe dishes of one restaurant |
| get_suggestions | Usual dishes and time-of-day picks |
| add_to_cart | Set a dish quantity (0 removes) |
| view_cart | Items and total |
| preview_order | Returns a confirmation id (valid 5 minutes) |
| place_order | Needs that confirmation id |
| track_order | Order status |
| cancel_order | Only while placed or accepted |

## Run locally
Needs Node 20+, a MongoDB connection string and a Gemini API key.

```
cd backend
npm install
cp .env.example .env     # MONGO_URI, JWT_SECRET, GOOGLE_API_KEY, GEMINI_MODEL
npm run seed
npm run dev

cd ../frontend           # second terminal
npm install
npm run dev              # http://localhost:5173
```

## Tests and evals
```
cd backend
npm test                      # uses and wipes twiggy_test* databases
node scripts/check.js [url]   # MCP and guardrail checks
npm run eval                  # server must be running; 11:00 to 22:00 IST
```

## Eval results

All 40 sample intents, run on 26 Dec 2026 with gemini-3.5-flash-lite.

| Metric | Value |
|---|---|
| Task success | 35 / 40 |
| Runs that errored | 0 |
| Constraint violations | 0 |
| Average tool calls per intent | 3.1 |
| Latency per turn, p50 / p95 | 4.2 s / 11.7 s |
| Tokens in / out | 211191 / 2255 |
| Cost (estimate at paid rates; run used the free tier) | $0.069 total, $0.0017 per intent |

### The 5 failures
They ask for something the dataset could not supply at run time:
- Intent 5: no paneer biryani exists in Pune.
- Intents 15, 29: no suitable chicken biryani in Delhi or Pune.
- Intents 20, 34: no dessert under ₹150 without tree nuts in Mumbai or Hyderabad.

The script still counts them as failures. Grading was not loosened.

### What the evals caught
An earlier run (intents 1–5 and 15–40) scored 23 / 31. Requests such as
"jain food, gluten free" got a list of options instead of an order. After a
prompt fix, those intents passed in the full run above.

Latency p95 is high, mostly from model call time.
Full results: `backend/evals/results.md`. Before the fix: `backend/evals/results-full.md`.

## Known limits
- Payment is a demo. No money is taken and the method is not saved.
- Saved addresses stay in the browser; the selected one is saved to the profile.
- Delivery is free, and order status is simulated.
- Group orders work in the web app only, not over MCP.
- Restaurants have opening hours, so late-night searches return little.
- An allergy mentioned only in chat doesn't apply to dish cards shown before it was mentioned. Add it to the profile to enforce it everywhere.
- For outside MCP clients, the server cannot prove a human said yes.

## Next steps
- Real payments
- Lower p95 latency
- Group ordering over MCP

## Test login
Email: demo@twiggy.test
Password: Twiggy@0207

## Feature status
| Feature | Status |
|---|---|
| M1 to M5: auth, commerce API, MCP, agent, guardrails | Done |
| M6 evals | Done: 35/40 |
| Streaming chat and tool trace | Done |
| "My usual" from past orders | Done |
| Live order tracking (SSE) | Done |
| Voice, Hinglish, time-of-day suggestions | Done, voice quality depends on the browser |
| Group orders | Done, web only |
| Payments | Demo only |

## AI usage log
I used Claude (Anthropic) throughout. It wrote most of the code and drafts of these docs, and helped with design and debugging. I set up and ran the project, tested it, reported bugs and UI problems, chose features, ran the evals and deployed it.