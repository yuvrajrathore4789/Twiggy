import { McpServer, createMcpHandler } from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { z } from 'zod';
import { searchRestaurants, getMenu, emptyReason } from '../catalog/search.service.js';
import { Cart } from '../cart/cart.model.js';
import { setItem, viewCart, addLimits } from '../cart/cart.service.js';
import * as orders from '../orders/order.service.js';
import { HttpError } from '../../middleware/error.js';
import * as s from './schemas.js';
import { stricter } from '../guardrails/rules.js';
import { getSuggestions } from '../suggest/suggest.service.js';

// Allergies already saved on the cart also apply to search and menus
async function cartLimits(user, extra = [], diet) {
  const cart = await Cart.findOne({ userId: user._id }).lean();
  return {
    excludeAllergens: [...new Set([...extra, ...(cart?.extraAllergens ?? [])])],
    diet: stricter(cart?.extraDiet ?? user.diet, diet),
  };
}

// The user comes from the token only, never from tool input
export function buildServer(user) {
  const server = new McpServer({ name: 'twiggy', version: '1.0.0' });

  const tool = (name, description, input, output, run) =>
    server.registerTool(
      name,
      {
        description,
        inputSchema: z.object(input),
        outputSchema: output,
        annotations: {
          readOnlyHint: ['search_restaurants', 'get_menu', 'view_cart', 'track_order'].includes(name),
          destructiveHint: name === 'cancel_order',
          openWorldHint: false,
        },
      },
      async (args) => {
        try {
          const data = JSON.parse(JSON.stringify(await run(args))); // Dates to strings
          return { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data };
        } catch (err) {
          if (!(err instanceof HttpError)) console.error(err);
          const text = err instanceof HttpError ? err.message : 'Something went wrong';
          return { content: [{ type: 'text', text }], isError: true };
        }
      }
    );

  const num = z.number().nonnegative().optional();

  tool(
    'search_restaurants',
    "Find open restaurants in the user's city with dishes that are safe for their diet and allergies. Prices are in rupees.",
    {
      query: z.string().max(60).optional().describe('Text in the dish name'),
      cuisine: z.string().max(40).optional(),
      veg: z.boolean().optional(),
      maxPrice: num, minRating: num, maxEtaMin: num,
      minSpice: z.number().min(0).max(5).optional().describe('Use 4 for spicy'),
      excludeAllergens: s.allergens,
      diet: s.diet,
    },
    s.searchOutput,
    async ({ excludeAllergens, diet, ...filters }) => {
      const restaurants = await searchRestaurants(user, {
        ...filters,
        ...(await cartLimits(user, excludeAllergens, diet)),
      });
      return restaurants.length ? { restaurants } : { restaurants, note: await emptyReason(user) };
    }
  );

  tool(
    'get_menu',
    'Dishes of one restaurant that are safe for this user.',
    { restaurantId: z.string().max(10), excludeAllergens: s.allergens, diet: s.diet },
    s.menuOutput,
    async ({ restaurantId, excludeAllergens, diet }) => {
      const limits = await cartLimits(user, excludeAllergens, diet);
      return getMenu(user, restaurantId, limits.excludeAllergens, new Date(), limits.diet);
    }
  );

  tool(
    'get_suggestions',
    "The user's usual dishes from past orders, and picks for the current time of day. All are safe and open now.",
    { excludeAllergens: s.allergens, diet: s.diet },
    s.suggestOutput,
    async ({ excludeAllergens, diet }) =>
      getSuggestions(user, await cartLimits(user, excludeAllergens, diet))
  );

  tool(
    'add_to_cart',
    'Set the quantity of a dish in the cart. qty is the final quantity, not an increment; 0 removes it.',
    {
      dishId: z.string().max(10),
      qty: z.number().int().min(0).max(20).default(1),
      excludeAllergens: s.allergens,
      diet: s.diet,
    },
    s.cartOutput,
    (args) => setItem(user, args)
  );

  tool('view_cart', 'Show the current cart and total.', {}, s.cartOutput, () => viewCart(user));

  tool(
    'preview_order',
    'Preview the order. Show it to the user and get a clear yes before calling place_order. ' +
      'Above ₹2000 no confirmationId is returned: ask the user again, then call with confirmHighValue true.',
    {
      confirmHighValue: z.boolean().optional(),
      maxTotal: z.number().positive().optional().describe('Spending limit the user stated'),
      excludeAllergens: s.allergens,
      diet: s.diet,
    },
    s.previewOutput,
    async ({ excludeAllergens, diet, ...options }) => {
      await addLimits(user, excludeAllergens, diet);
      return orders.previewOrder(user, options);
    }
  );

  tool(
    'place_order',
    'Place the previewed order. Call only after the user has said yes.',
    { confirmationId: z.string() },
    s.orderOutput,
    ({ confirmationId }) => orders.placeOrder(user, confirmationId)
  );

  tool('track_order', 'Status of an order.', { orderId: z.string() }, s.orderOutput,
    ({ orderId }) => orders.trackOrder(user, orderId));

  tool('cancel_order', 'Cancel an order that is not yet being prepared.', { orderId: z.string() },
    s.orderOutput, ({ orderId }) => orders.cancelOrder(user, orderId));

  return server;
}

export async function mcpRoute(req, res) {
  const handler = createMcpHandler(() => buildServer(req.user));
  await toNodeHandler(handler)(req, res, req.body);
}