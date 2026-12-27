# Architecture

```mermaid
flowchart LR
  C[MCP clients] --> M[/mcp/]
  W[React app] --> Chat[/api/chat/] --> G[LangGraph agent] --> M
  W --> R[REST API]
  M --> S[Services and guardrails] --> D[(MongoDB)]
  R --> S
```

## LangGraph agent

```mermaid
flowchart TD
  S([User message]) --> I["intake<br/>read allergies, diet, budget, yes"]
  I -- "preview pending and yes" --> P["place<br/>code calls place_order"]
  I -- "my usual" --> U["usual<br/>no model call"]
  I -- "checkout" --> K["checkout<br/>no model call"]
  I -- otherwise --> A["agent<br/>Gemini with tools, no place_order"]

  A -- "tool calls" --> T["tools<br/>add chat limits, call MCP,<br/>preview after adding"]
  A -- "reply or question" --> E([End of turn])

  T -- "preview ready" --> C["confirm<br/>summary written by code"]
  T -- "4 tool rounds" --> X["stuck<br/>explain the failure"]
  T -- otherwise --> A

  C --> E
  P --> E
  U --> E
  K --> E
  X --> E
```

### How confirmation works across turns

```mermaid
sequenceDiagram
  actor User
  participant Genie as LangGraph
  participant MCP as MCP server
  participant DB as MongoDB
  User->>Genie: order request
  Genie->>MCP: add_to_cart, preview_order
  MCP->>DB: save confirmation (5 min)
  Genie->>DB: checkpoint pending preview
  Genie-->>User: summary, reply "yes"
  User->>Genie: yes
  Genie->>MCP: place_order(confirmationId)
  MCP->>DB: claim id once, check cart hash, create order
  Genie-->>User: order placed
```

| State | Holds |
|---|---|
| messages | Conversation (the last 4 user turns go to the model) |
| pending | Preview waiting for "yes" |
| allergens, diet, budget | Limits said in chat |

For orders above ₹2,000, the first "yes" only requests a new preview, and a second "yes" places the order.

## Auth
Short-lived access token in memory, rotating refresh token in an httpOnly cookie (hashed in the database), and a separate revocable MCP token. The user always comes from the token, never from tool input.

## Why the confirmation id lives in code
A prompt can be ignored or injected; a database check cannot. An id belongs to one user, expires in 5 minutes, works once and is tied to a hash of the cart. Genie's model is not given place_order: code calls it after a strict "yes".

## Ask or act
Genie acts when a request names a meal, dish, cuisine, taste or price. Otherwise it asks one question. "My usual" and "checkout" run without any model call.

## Guardrails
- One rule function for diet and allergies, rechecked at add, preview and place.
- Allergies, stricter diet and budget said in chat are read by code and can only tighten rules.
- Restaurant descriptions are never returned by any tool, so injected text cannot reach a model.
- Orders above ₹2,000 need a second confirmation.

## ETA
Preparation time plus straight-line distance x 1.3 at 20 km/h. Opening hours use IST, including past midnight.

## Latency
The catalog is cached in memory, conversation state is saved once per turn, a preview follows adding automatically, and tool loops stop after 4 rounds. Model calls are the largest part of each turn.

## Memory
LangGraph checkpoints per user and thread. No RAG: the data is structured, so database queries are exact.

## An eval failure and the fix
"Get me a light Jain lunch" got a question instead of an order. The prompt was changed to act more, which broke "something nice". A clearer rule listing what counts as actionable fixed both in the runs that followed.

## Limits
- For external MCP clients, the server cannot prove a human said yes.
- Chat limits are detected by English and some Hinglish keywords, so other phrasings can be missed.

## Data model
| Collection | Holds |
|---|---|
| users | Login, diet, allergies, city, budget, MCP token hash |
| sessions | Hashed refresh tokens |
| restaurants, dishes | Seeded catalog |
| carts | One per user, plus limits said in chat |
| confirmations | Cart hash, expiry, used time |
| orders | Item and price snapshot, timestamps |
| groups | Shared group cart |

LangGraph checkpoint collections store conversations.

## Trade-offs
- Catalog cached in memory: faster, but needs a restart after reseeding.
- Order status computed from time: no background worker, but it is only a simulation.
- Keyword rules for chat limits: predictable, but can miss unusual phrasing.
- No RAG: exact database filters suit structured data, but vague requests rely on the model.
- One service on a free host: simple, but limited in speed and capacity.