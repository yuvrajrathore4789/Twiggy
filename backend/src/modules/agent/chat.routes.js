import { Router } from 'express';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { HumanMessage } from '@langchain/core/messages';
import { MongoDBSaver } from '@langchain/langgraph-checkpoint-mongodb';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { requireMcpAuth } from '../../middleware/auth.js';
import { signAccess } from '../auth/auth.service.js';
import { buildGraph } from './graph.js';
import { getModel } from './model.js';

const schema = z.object({ message: z.string().min(1).max(500), threadId: z.string().max(40).default('main') });

let toolList; // the same for every user, so fetch it once
let checkpointer;
const getCheckpointer = () =>
  (checkpointer ||= new MongoDBSaver({
    client: mongoose.connection.getClient(),
    dbName: mongoose.connection.db.databaseName,
  }));

export const chatRoutes = Router();
chatRoutes.use(requireMcpAuth); // access token (web) or MCP token (evals)

// Per user, so one person cannot use up the model quota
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
  const stats = { llmCalls: 0, toolCalls: 0, inputTokens: 0, outputTokens: 0, modelMs: 0, toolMs: 0 };
  const timed = async (name, args) => {
  const from = Date.now();
    let result;
    try {
      result = await client.callTool({ name, arguments: args });
      return result;
    } finally {
      const ms = Date.now() - from;
      stats.toolMs += ms;
      console.log('tool', name, `${ms}ms`, JSON.stringify(args), result?.isError ? result.content[0].text : 'ok');
    }
  };

  try {
    toolList ||= (await client.listTools()).tools;
    const graph = buildGraph({
      model,
      tools: toolList,
      callTool: (name, args) => {
        stats.toolCalls += 1;
        return timed(name, args);
      },
      getCart: () => timed('view_cart', {}),
      onModel: (ms) => {
        stats.modelMs += ms;
        console.log('model', `${ms}ms`);
      },
      checkpointer: getCheckpointer(),
    });
    const stream = await graph.stream(
      { messages: [new HumanMessage(message)] },
      {
        configurable: { thread_id: `${req.userId}:${threadId}` }, // users cannot open each other's threads
        streamMode: ['messages', 'updates'],
        recursionLimit: 14,
        durability: 'exit', // save the conversation once per turn, not after every step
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
            const ok = m.status !== 'error';
            const hasDishes = ['search_restaurants', 'get_suggestions'].includes(m.name);
            send('tool_end', { name: m.name, ok, ...(ok && hasDishes && { data: JSON.parse(m.content) }) });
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