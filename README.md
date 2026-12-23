# Twiggy Genie

Order food from any MCP assistant, or from Twiggy's own chat.
Express, MongoDB, React, MCP (Streamable HTTP), LangGraph and Gemini.

## Run locally

Needs Node 20+ and a MongoDB connection string.

```
cd backend
npm install
cp .env.example .env   # MONGO_URI, JWT_SECRET, GOOGLE_API_KEY
npm run seed
npm test
npm run dev

cd frontend            # second terminal
npm install
npm run dev            # http://localhost:5173
```

## Get a test token

```
curl -X POST http://localhost:4000/api/eval/token -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Use it as the bearer token for `http://localhost:4000/mcp`.

## MCP tools

search_restaurants, get_menu, add_to_cart, view_cart, preview_order, place_order, track_order, cancel_order

## Evals

With the server running: `npm run eval` in `backend/`. Run between 11:00 and 22:00 IST.

### Results

(paste evals/results.md here)