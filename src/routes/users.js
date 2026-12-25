import { Router } from 'express';
import { auth } from '../auth.js';
const r = Router();
r.get('/me', auth(), (req, res) => res.json(req.user));
export default r;
