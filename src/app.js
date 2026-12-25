import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import categories from './routes/categories.js';
import packages from './routes/packages.js';
import users from './routes/users.js';
import manage from './routes/manage.js';

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json({ limit: '200kb' }));

app.get('/', (req, res) => res.json({ name: 'CaterPro API', status: 'ok' }));
app.use('/api/categories', categories);
app.use('/api/packages', packages);
app.use('/api', users);
app.use('/api/manage/packages', manage);

app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
app.use((err, req, res, next) => {
  const invalid = err.name === 'ZodError';
  const status = invalid ? 400 : err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ message: invalid ? err.issues[0].message : status === 500 ? 'Server error' : err.message });
});

if (!process.env.VERCEL) app.listen(process.env.PORT || 5000);
export default app;



