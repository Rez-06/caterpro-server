import { Router } from 'express';
import { bookings, packages, oid, fail, notify } from '../db.js';
import { auth } from '../auth.js';
import { schemas } from '../validate.js';
const r = Router();
export const scope = u => u.role === 'admin' ? {} : u.role === 'manager' ? { managerId: u.id } : { customerId: u.id };
r.post('/', auth('customer'), async (req, res) => {
  const d = schemas.booking.parse(req.body);
  const p = await packages.findOne({ _id: oid(d.packageId), available: true, suspended: { $ne: true }, deleted: { $ne: true } }) || fail(404, 'Package unavailable');
  if (d.guests < p.minGuests) fail(400, `Minimum ${p.minGuests} guests`);
  const x = await bookings.insertOne({ ...d, customerId: req.user.id, customerName: req.user.name, managerId: p.managerId,
    package: { name: p.name, price: p.price, image: p.image, menu: p.menu }, total: p.price * d.guests,
    status: 'Pending', paymentStatus: 'Pending', createdAt: new Date() });
  await notify(p.managerId, `New booking request for ${p.name}`);
  res.status(201).json(x);
});
r.get('/', auth(), async (req, res) => res.json(await bookings.find(scope(req.user)).sort({ createdAt: -1 }).toArray()));
r.get('/:id', auth(), async (req, res) => res.json(await bookings.findOne({ _id: oid(req.params.id), ...scope(req.user) }) || fail(404, 'Booking not found')));
const next = { Pending: ['Confirmed', 'Rejected', 'Cancelled'], Confirmed: ['Preparation'], Preparation: ['In Progress'], 'In Progress': ['Completed'] };
r.patch('/:id/status', auth(), async (req, res) => {
  const status = req.body?.status, filter = { _id: oid(req.params.id), ...scope(req.user) };
  const b = await bookings.findOne(filter) || fail(404, 'Booking not found');
  const byAdmin = req.user.role === 'admin' && status === 'Cancelled' && b.paymentStatus !== 'Paid';
  const allowed = next[b.status]?.includes(status) && req.user.role === (status === 'Cancelled' ? 'customer' : 'manager');
  if (!byAdmin && !allowed) fail(403, 'Status change not allowed');
  const x = await bookings.updateOne({ ...filter, status: b.status }, { $set: { status } });
  if (!x.modifiedCount) fail(409, 'Booking changed, refresh');
  await notify(status === 'Cancelled' ? b.managerId : b.customerId, `${b.package.name}: ${status}`);
  res.json({ status });
});
export default r;

