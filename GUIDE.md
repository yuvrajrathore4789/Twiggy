# What to write where (modules 2 to 7)

Module 1 (auth) is done. Finish and test one module before the next.
Paths are inside backend/ unless they start with frontend/.

## 2. Profile and catalog
- src/modules/profile/profile.routes.js: GET and PUT /api/profile (requireAuth, zod).
- src/modules/catalog/restaurant.model.js, dish.model.js: _id is the dataset id (R001, D0001). Map snake_case fields.
- scripts/seed.js: read data/*.json, upsert with bulkWrite, so it is safe to rerun.
- catalog/eta.js: prep minutes + haversine km * 1.3 at 20 km/h. Default coordinates per city = average of its restaurants.
- catalog/search.service.js: filters cuisine, veg, price, rating, ETA. isOpen=false and outside openHours (IST, may cross midnight) cannot order.
- Never return the restaurant description field.

## 3. Guardrails, cart, orders
- guardrails/rules.js: blockReason(dish, {diet, allergens}). Jain = veg and jainFriendly. eggetarian = veg or egg.
- cart/cart.service.js: add, set quantity, view. One restaurant per cart. Call blockReason on every add.
- orders/confirmation.model.js: userId, cartHash, total, expiresAt, usedAt.
- orders/order.service.js:
  - preview: recheck rules and opening hours. Above 2000 needs confirmHighValue=true.
  - place: findOneAndUpdate({_id, userId, usedAt: null, expiresAt > now}) then compare cartHash.
  - status: computed from placedAt. cancel only in PLACED or ACCEPTED.
- tests/guardrails.test.js, tests/orders.test.js: allergen, diet, expired id, reused id, changed cart.

## 4. MCP
- npm i @modelcontextprotocol/server @modelcontextprotocol/node
- mcp/tools.js: 8 tools with zod input and output schemas, calling the services above. userId comes from auth only.
- mcp/server.js: createMcpHandler. Mount in src/app.js at /mcp behind requireMcpAuth, before the error handler.
- Check with: npx @modelcontextprotocol/inspector

## 5. Agent (LangGraph)
- npm i @langchain/langgraph @langchain/core @langchain/mcp-adapters @langchain/google-genai @langchain/langgraph-checkpoint-mongodb
- agent/state.js: messages, sessionAllergens, spokenBudget, confirmationId.
- agent/graph.js: agent -> tools -> confirm (interrupt) -> place. Do not give the model place_order.
- agent/chat.routes.js: POST /api/chat, streamed. The thread id must belong to req.userId.
- Add GOOGLE_API_KEY to .env.

## 6. Frontend
- frontend/src/features/chat: messages, tool trace, yes/no buttons.
- frontend/src/features/cart and orders: live cart, order status.
- frontend/src/features/profile: edit form.
- Always call the backend through src/api/client.js.

## 7. Evals and docs
- evals/run.js: at least 25 intents from data/intents.json, new user per intent from /api/eval/token.
  Grade from the database. Report success, violations, tool calls, latency, cost.
- ARCHITECTURE.md, then deploy.
