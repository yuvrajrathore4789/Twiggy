# Twiggy Genie

Order food from an AI assistant over MCP, or from Twiggy's own chat.

**Live:** <add link> | **MCP endpoint:** <add link>/mcp

Stack: Express, MongoDB Atlas, React (Vite), MCP (Streamable HTTP), LangGraph, Gemini.

## Features
- Sign up, log in, profile with diet, allergies, city, address and budget
- Search with cuisine, veg, price, rating and delivery time filters
- Order lifecycle (simulated), tracking and cancellation
- MCP server with per-user tokens and typed input and output schemas
- Chat with tool trace, dish cards and a confirmation before every order
- Bonus: voice input and spoken replies, Hinglish, time-of-day suggestions, "my usual", group orders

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

## Get a test token
```
curl -X POST <base-url>/api/eval/token -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```
Diet: veg, jain, eggetarian, nonveg. Use the token as the Bearer token for `<base-url>/mcp`.

## Try it in MCP Inspector
Run `npx @modelcontextprotocol/inspector`, choose Streamable HTTP, enter the `/mcp` URL and add the header `Authorization: Bearer <token>`.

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

## Tests and evals
```
cd backend
npm test                      # uses and wipes twiggy_test* databases
node scripts/check.js [url]   # MCP and guardrail checks
npm run eval                  # server must be running; 11:00 to 22:00 IST
```

## Eval results
<paste backend/evals/results.md>

Grading reads carts and orders from the database. Checks for "refuse or offer an alternative" are weaker: they confirm a reply with no constraint violation, not its quality.

## Known limits
- Payment is a demo. No money is taken and the method is not saved.
- Saved addresses stay in the browser; the selected one is saved to the profile.
- Delivery is free, and order status is simulated.
- Group orders work in the web app only, not over MCP.
- Restaurants have opening hours, so late-night searches return little.