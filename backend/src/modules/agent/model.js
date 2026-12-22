import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { HttpError } from '../../middleware/error.js';

let model;
export function getModel() {
  if (!process.env.GOOGLE_API_KEY) throw new HttpError(503, 'GOOGLE_API_KEY is not set');
  model ||= new ChatGoogleGenerativeAI({
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    temperature: 0,
    maxRetries: 1,
  });
  return model;
}