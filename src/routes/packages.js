import { Router } from 'express';
import { packages, users, oid, fail, safe, categories } from '../db.js';
const r = Router();
r.get('/', async (req, res) => {
  const { search, category, min, max, sort } = req.query;
  const page = Math.max(+req.query.page || 1, 1), limit = Math.min(+req.query.limit || 9, 50);
  const filter = { deleted: { $ne: true }, available: true, suspended: { $ne: true } };
  if (search) filter.name = { $regex: safe(search), $options: 'i' };
  if (category) filter.categoryId = String(category);
  if (min || max) filter.price = { ...(min && { $gte: +min }), ...(max && { $lte: +max }) };
  const order = sort === 'price_asc' ? { price: 1 } : sort === 'price_desc' ? { price: -1 } : { createdAt: -1 };
  const [items, total] = await Promise.all([
    packages.find(filter).sort(order).skip((page - 1) * limit).limit(limit).toArray(),
    packages.countDocuments(filter)]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});
r.get('/:id', async (req, res) => {
  const p = await packages.findOne({ _id: oid(req.params.id), deleted: { $ne: true }, available: true, suspended: { $ne: true } }) || fail(404, 'Package not found');
  const m = await users.findOne({ _id: oid(p.managerId) });
  const c = await categories.findOne({ _id: oid(p.categoryId) }); res.json({ ...p, categoryName: c?.name, manager: { name: m?.businessName || m?.name, phone: m?.phone, address: m?.address } });
});
export default r;



