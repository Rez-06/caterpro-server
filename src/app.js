import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import api from './routes/index.js';

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '200kb' }));
app.get('/', (req, res) => res.json({ name: 'CaterPro API', status: 'ok' }));
app.get('/health', async (req, res) => {
  try {
    const { db } = await import('./db.js');
    await db.command({ ping: 1 });
    res.json({ db: 'ok', name: db.databaseName });
  } catch (e) {
    res.status(500).json({ db: 'failed', error: e.name, code: e.codeName || null });
  }
});
app.use('/api', api);
app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
app.use((err, req, res, next) => {
  const invalid = err.name === 'ZodError';
  const status = invalid ? 400 : err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ message: invalid ? err.issues[0].message : status === 500 ? 'Server error' : err.message });
});
if (!process.env.VERCEL) app.listen(process.env.PORT || 5000);
export default app;

