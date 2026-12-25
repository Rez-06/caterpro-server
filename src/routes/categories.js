import { Router } from 'express';
import { categories, packages, oid, fail } from '../db.js';
import { auth } from '../auth.js';
import { schemas } from '../validate.js';
const r = Router();
r.get('/', async (req, res) => res.json(await categories.find().toArray()));
r.post('/', auth('admin'), async (req, res) => res.status(201).json(await categories.insertOne(schemas.category.parse(req.body))));
r.put('/:id', auth('admin'), async (req, res) => res.json(await categories.updateOne({ _id: oid(req.params.id) }, { $set: schemas.category.parse(req.body) })));
r.delete('/:id', auth('admin'), async (req, res) => {
  if (await packages.findOne({ categoryId: req.params.id, deleted: { $ne: true } })) fail(409, 'Category is in use');
  res.json(await categories.deleteOne({ _id: oid(req.params.id) }));
});
export default r;
