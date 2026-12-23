import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { HumanMessage } from '@langchain/core/messages';
import { MongoDBSaver } from '@langchain/langgraph-checkpoint-mongodb';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { requireMcpAuth } from '../../middleware/auth.js';
import { signAccess } from '../auth/auth.service.js';
import { buildGraph } from './graph.js';
import { getModel } from './model.js';
import { rateLimit } from 'express-rate-limit';

const schema = z.object({ message: z.string().min(1).max(500), threadId: z.string().max(40).default('main') });

let checkpointer;
const getCheckpointer = () =>
  (checkpointer ||= new MongoDBSaver({
    client: mongoose.connection.getClient(),
    dbName: mongoose.connection.db.databaseName,
  }));

export const chatRoutes = Router();
chatRoutes.use(requireMcpAuth); // access token (web) or MCP token (evals)

const limit = rateLimit({
  windowMs: 60 * 1000,
  limit: 15,
  keyGenerator: (req) => req.userId,
  message: { error: 'Too many messages. Wait a minute and try again.' },
});

chatRoutes.post('/', limit, async (req, res) => {
  const { message, threadId } = schema.parse(req.body);
  const model = getModel();

  // Genie goes through the same MCP server as any other assistant
  const port = req.socket.localPort;
  const client = new Client({ name: 'genie', version: '1.0.0' });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`), {
      requestInit: { headers: { Authorization: `Bearer ${signAccess(req.userId)}` } },
    })
  );

  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  const started = Date.now();
  const stats = { llmCalls: 0, toolCalls: 0, inputTokens: 0, outputTokens: 0 };

  try {
    const { tools } = await client.listTools();
    const graph = buildGraph({
      model,
      tools,
      callTool: (name, args) => {
        stats.toolCalls += 1;
        return client.callTool({ name, arguments: args });
      },
      getCart: () => client.callTool({ name: 'view_cart', arguments: {} }),
      checkpointer: getCheckpointer(),
    });
    const stream = await graph.stream(
      { messages: [new HumanMessage(message)] },
      {
        configurable: { thread_id: `${req.userId}:${threadId}` }, // users cannot open each other's threads
        streamMode: ['messages', 'updates'],
        recursionLimit: 14,
        signal: AbortSignal.timeout(30000),
      }
    );
    for await (const [mode, data] of stream) {
      if (mode === 'messages') {
        const [chunk, meta] = data;
        if (meta.langgraph_node === 'agent' && chunk.text) send('token', { text: chunk.text });
        continue;
      }
      for (const [node, update] of Object.entries(data)) {
        for (const m of update?.messages ?? []) {
          if (node === 'agent') {
            stats.llmCalls += 1;
            stats.inputTokens += m.usage_metadata?.input_tokens ?? 0;
            stats.outputTokens += m.usage_metadata?.output_tokens ?? 0;
            for (const c of m.tool_calls ?? []) send('tool_start', { name: c.name, args: c.args });
          } else if (node === 'tools') {
            send('tool_end', { name: m.name, ok: m.status !== 'error' });
          } else send('reply', { text: m.text });
        }
      }
    }
  } catch (err) {
    console.error(err);
    const busy = err.status === 429 || /429|quota/i.test(err.message);
    send('error', {
        error: busy ? 'The AI service is at its limit. Try again in a minute.' : 'Genie could not answer. Please try again.',
    });
  } finally {
    const log = { ...stats, ms: Date.now() - started };
    console.log('chat', JSON.stringify(log));
    send('done', log);
    res.end();
    await client.close();
  }
});