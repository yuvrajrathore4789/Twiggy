# Architecture

```mermaid
flowchart LR
  A[MCP clients] --> M[/mcp/]
  W[React web app] --> C[/api/chat/] --> G[LangGraph agent] --> M
  M --> S[Services and guardrails] --> D[(MongoDB)]
```

## Why the confirmation id lives in code
A prompt can be ignored or injected, a database check cannot. An id belongs to one user,
expires in 5 minutes, works once, and is tied to a hash of the cart.
Genie's model never gets place_order; code calls it only after a strict "yes".

## Ask or act
The agent acts when the request names something searchable (dish, cuisine, price, spice).
It asks one question when it does not, such as "something nice" or "make it two" with an empty cart.

## Guardrails
- One rule function for allergens and diet, used by search, menu, cart, preview and place.
- Allergies and spending limits said in chat are read by code and can only tighten rules.
- Restaurant descriptions never leave the database, so injected text cannot reach a model.
- Orders above ₹2,000 need a second confirmation.

## Memory
Conversation state is checkpointed in MongoDB per user and thread. No RAG: the data is structured.

## Known limits
- For external MCP clients, the server cannot prove a human said yes. The client is trusted to ask.
- Order status is simulated from elapsed time.
- Chat limits are detected with English and some Hinglish keywords, so other phrasings can be missed.