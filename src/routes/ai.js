import { Router } from 'express';
import { packages, fail } from '../db.js';
import { auth } from '../auth.js';
const r = Router();
const models = [...new Set([process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.8-flash'])];

async function ask(body) {
  for (const model of models) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
      const data = await res.json();
      const reply = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('');
      if (reply) return reply;
      console.error('Gemini', model, res.status, data.error?.message || 'empty reply');
    } catch (e) { console.error('Gemini', model, e.message); }
  }
}

r.post('/chat', auth(), async (req, res) => {
  const list = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const history = list.slice(-6).map(m => ({ role: m?.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m?.content).slice(0, 1000) }] }));
  while (history[0]?.role === 'model') history.shift();
  if (!history.length) fail(400, 'Message required');
  const data = await packages.find({ available: true, suspended: { $ne: true }, deleted: { $ne: true } },
    { projection: { _id: 0, name: 1, price: 1, minGuests: 1, description: 1, 'menu.name': 1 } }).limit(20).toArray();
  const system = `You are CaterPro Assistant. Answer briefly, in under 100 words. Recommend only from this data and never invent prices or availability: ${JSON.stringify(data)}. Total = price per guest x guests (BDT). Booking steps: request, manager accepts, event is completed, then full payment online.`;
  const reply = await ask({ systemInstruction: { parts: [{ text: system }] }, contents: history });
  if (!reply) fail(502, 'Assistant is unavailable, try again');
  res.json({ reply });
});
export default r;
