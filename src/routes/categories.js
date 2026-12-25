import { Router } from 'express';
import { categories } from '../db.js';
const r = Router();
r.get('/', async (req, res) => res.json(await categories.find().toArray()));
export default r;
