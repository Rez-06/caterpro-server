import { Router } from 'express';
import { packages, categories, oid, fail } from '../db.js';
import { auth } from '../auth.js';
import { schemas } from '../validate.js';
const r = Router();
r.use(auth('manager', 'admin'));
const mine = req => ({ deleted: { $ne: true }, ...(req.user.role === 'manager' && { managerId: req.user.id }) });
const body = async req => {
  const data = schemas.package.parse(req.body);
  if (!await categories.findOne({ _id: oid(data.categoryId) })) fail(400, 'Unknown category');
  return data;
};
r.get('/', async (req, res) => res.json(await packages.find(mine(req)).toArray()));
r.post('/', auth('manager'), async (req, res) => res.status(201).json(await packages.insertOne({ ...await body(req), managerId: req.user.id, createdAt: new Date() })));
const change = async (req, res, set) => {
  const x = await packages.updateOne({ _id: oid(req.params.id), ...mine(req) }, { $set: set });
  x.matchedCount ? res.json(x) : fail(404, 'Package not found');
};
r.put('/:id', async (req, res) => change(req, res, await body(req)));
r.delete('/:id', (req, res) => change(req, res, { deleted: true }));
export default r;
