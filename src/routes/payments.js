import { Router } from 'express';
import Stripe from 'stripe';
import { bookings, transactions, oid, fail, notify } from '../db.js';
import { auth } from '../auth.js';
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const r = Router();
transactions.createIndex({ bookingId: 1 }, { unique: true, partialFilterExpression: { status: 'Pending' } }).catch(console.error);
async function settle(session) {
  if (session.payment_status !== 'paid') return false;
  const t = await transactions.findOneAndUpdate({ sessionId: session.id }, { $set: { status: 'Paid', paidAt: new Date() } });
  if (t && t.status !== 'Paid') {
    await bookings.updateOne({ _id: oid(t.bookingId) }, { $set: { paymentStatus: 'Paid' } });
    await notify(t.customerId, 'Payment successful');
  }
  return true;
}
r.post('/webhook', async (req, res) => {
  let event;
  try { event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET); }
  catch { return res.sendStatus(400); }
  if (event.type === 'checkout.session.completed') await settle(event.data.object);
  res.json({ received: true });
});
r.post('/verify', auth('customer'), async (req, res) => {
  const t = await transactions.findOne({ sessionId: String(req.body?.sessionId), customerId: req.user.id }) || fail(404, 'Unknown payment');
  res.json({ paid: await settle(await stripe.checkout.sessions.retrieve(t.sessionId)) });
});
r.post('/:bookingId/checkout', auth('customer'), async (req, res) => {
  const b = await bookings.findOne({ _id: oid(req.params.bookingId), customerId: req.user.id, status: 'Completed', paymentStatus: 'Pending' })
    || fail(403, 'Payment not available');
  const bookingId = String(b._id);
  const open = await transactions.findOne({ bookingId, status: 'Pending' });
  if (open) {
    if (!open.sessionId) fail(409, 'Payment is starting, retry shortly');
    const old = await stripe.checkout.sessions.retrieve(open.sessionId);
    if (old.status === 'open') return res.json({ url: old.url });
    if (await settle(old)) fail(409, 'Already paid');
    await transactions.updateOne({ _id: open._id }, { $set: { status: 'Failed' } });
  }
  const { insertedId } = await transactions.insertOne({ bookingId, customerId: req.user.id, customerName: req.user.name, managerId: b.managerId,
    amount: b.total, method: 'Stripe', status: 'Pending', createdAt: new Date() });
  try {
    const page = `${process.env.CLIENT_URL}/dashboard/customer/bookings/${bookingId}`;
    const x = await stripe.checkout.sessions.create({ mode: 'payment', customer_email: req.user.email,
      line_items: [{ quantity: 1, price_data: { currency: 'bdt', unit_amount: Math.round(b.total * 100), product_data: { name: b.package.name } } }],
      success_url: `${page}?session_id={CHECKOUT_SESSION_ID}`, cancel_url: page });
    await transactions.updateOne({ _id: insertedId }, { $set: { sessionId: x.id, transactionId: x.id } });
    res.json({ url: x.url });
  } catch (e) { await transactions.deleteOne({ _id: insertedId }); throw e; }
});
r.post('/:id/refund', auth('admin'), async (req, res) => {
  const t = await transactions.findOne({ _id: oid(req.params.id), status: 'Paid' }) || fail(404, 'Paid transaction not found');
  const session = await stripe.checkout.sessions.retrieve(t.sessionId);
  await stripe.refunds.create({ payment_intent: session.payment_intent });
  await transactions.updateOne({ _id: t._id }, { $set: { status: 'Refunded' } });
  await bookings.updateOne({ _id: oid(t.bookingId) }, { $set: { paymentStatus: 'Refunded' } });
  await notify(t.customerId, 'Your payment was refunded');
  res.json({ ok: true });
});
export default r;


