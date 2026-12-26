import { Router } from 'express';
import { users, packages, bookings, notifications, oid, fail, safe } from '../db.js';
import { auth } from '../auth.js';
import { schemas } from '../validate.js';
const r = Router();
r.get('/me', auth(), (req, res) => res.json(req.user));
r.patch('/me', auth(), async (req, res) => res.json(await users.updateOne({ _id: req.user._id }, { $set: { ...schemas.profile.parse(req.body), updatedAt: new Date() } })));
r.get('/me/notifications', auth(), async (req, res) => res.json(await notifications.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(20).toArray()));
r.get('/users', auth('admin'), async (req, res) => {
  const { role, search } = req.query, term = { $regex: safe(search), $options: 'i' };
  const filter = { $or: [{ name: term }, { email: term }] };
  if (role) filter.role = role === 'customer' ? { $in: ['customer', null] } : String(role);
  res.json(await users.find(filter).toArray());
});
r.get('/users/:id', auth('admin'), async (req, res) => {
  const id = req.params.id;
  const user = await users.findOne({ _id: oid(id) }) || fail(404, 'User not found');
  res.json({ user, packages: await packages.find({ managerId: id }).toArray(),
    bookings: await bookings.find({ $or: [{ managerId: id }, { customerId: id }] }).toArray() });
});
r.patch('/users/:id', auth('admin'), async (req, res) => {
  if (req.params.id === req.user.id) fail(400, 'You cannot change your own access');
  const { role, active } = req.body || {}, set = {};
  if (['admin', 'manager', 'customer'].includes(role)) set.role = role;
  if (typeof active === 'boolean') set.active = active;
  if (!Object.keys(set).length) fail(400, 'Nothing to update');
  if ('active' in set) await packages.updateMany({ managerId: req.params.id }, { $set: { suspended: !set.active } });
  res.json(await users.updateOne({ _id: oid(req.params.id) }, { $set: set }));
});
export default r;

