import { Router } from 'express';
import { users, packages, bookings, transactions } from '../db.js';
import { auth } from '../auth.js';
import { scope } from './bookings.js';
const r = Router();
r.get('/transactions', auth(), async (req, res) => {
  const rows = await transactions.find(scope(req.user)).sort({ createdAt: -1 }).toArray();
  const names = new Map((await users.find({ role: 'manager' }).toArray()).map(u => [String(u._id), u.businessName || u.name]));
  res.json(rows.map(t => ({ ...t, managerName: names.get(t.managerId) || 'Unknown' })));
});
r.get('/stats', auth(), async (req, res) => {
  const group = id => [{ $group: { _id: id, count: { $sum: 1 }, amount: { $sum: '$total' } } }];
  const [data] = await bookings.aggregate([{ $match: scope(req.user) }, { $facet: {
    total: [{ $count: 'n' }], statuses: group('$status'), perManager: group('$managerId'),
    popular: [...group('$package.name'), { $sort: { count: -1 } }, { $limit: 5 }],
    awaiting: [{ $match: { status: 'Completed', paymentStatus: 'Pending' } }] } }]).toArray();
  const monthly = await transactions.aggregate([{ $match: { ...scope(req.user), status: 'Paid' } },
    { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$paidAt' } }, revenue: { $sum: '$amount' }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } }]).toArray();
  const extra = {};
  if (req.user.role === 'admin') {
    extra.customers = await users.countDocuments({ role: { $in: ['customer', null] } });
    extra.managers = await users.countDocuments({ role: 'manager' });
  }
  if (req.user.role !== 'customer')
    extra.packages = await packages.countDocuments({ deleted: { $ne: true }, ...(req.user.role === 'manager' && { managerId: req.user.id }) });
  res.json({ ...data, monthly, ...extra });
});
export default r;


