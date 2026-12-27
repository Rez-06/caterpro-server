import { Router } from 'express';
import { packages, fail } from '../db.js';
import { auth } from '../auth.js';
const ask = async (url, options) => {
  for (let i = 0; ; i++) {
    const res = await fetch(url, options);
    if (res.status !== 503 || i === 2) return res;
    await new Promise(done => setTimeout(done, 1500 * (i + 1)));
  }
};
const r = Router();
r.post('/chat', auth(), async (req, res) => {
  const list = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const history = list.slice(-8).map(m => ({ role: m?.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m?.content).slice(0, 1000) }] }));
  while (history[0]?.role === 'model') history.shift();
  if (!history.length) fail(400, 'Message required');
  const data = await packages.find({ available: true, suspended: { $ne: true }, deleted: { $ne: true } },
    { projection: { name: 1, price: 1, minGuests: 1, description: 1, 'menu.name': 1 } }).limit(50).toArray();
  const system = `You are CaterPro Assistant. Recommend only from this data and never invent prices or availability: ${JSON.stringify(data)}. Total = price per person x guests (BDT). Booking steps: request, manager accepts, event is completed, then full payment online.`;
  const reply = await ask(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: history })
  }).then(async x => { const j = await x.json(); if (!x.ok) console.error('Gemini', x.status, j.error?.message); return j.candidates?.[0]?.content?.parts?.[0]?.text; }).catch(e => console.error('Gemini', e.message));
  if (!reply) fail(502, 'Assistant is unavailable, try again');
  res.json({ reply });
});
export default r;



