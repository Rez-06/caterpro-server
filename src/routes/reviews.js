import { Router } from 'express';
import { reviews, bookings, oid, fail } from '../db.js';
import { auth } from '../auth.js';
import { schemas } from '../validate.js';
const r = Router();
r.get('/', async (req, res) => res.json(await reviews.find().limit(6).toArray()));
r.post('/:bookingId', auth('customer'), async (req, res) => {
  const b = await bookings.findOne({ _id: oid(req.params.bookingId), customerId: req.user.id, status: 'Completed' }) || fail(403, 'Only completed bookings');
  await reviews.updateOne({ bookingId: String(b._id) }, { $set: { ...schemas.review.parse(req.body), name: req.user.name, packageName: b.package.name } }, { upsert: true });
  res.status(201).json({ ok: true });
});
export default r;
