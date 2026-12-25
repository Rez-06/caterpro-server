import 'dotenv/config';
import { MongoClient, ObjectId } from 'mongodb';
const client = new MongoClient(process.env.MONGODB_URI);
export const db = client.db(process.env.DB_NAME);
export const [users, categories, packages, bookings, transactions, reviews, notifications] =
  ['user','categories','packages','bookings','transactions','reviews','notifications'].map(n => db.collection(n));
export const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
export const oid = id => ObjectId.isValid(id) ? new ObjectId(id) : fail(400, 'Invalid id');
export const safe = text => String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const notify = (userId, message) => notifications.insertOne({ userId: String(userId), message, createdAt: new Date() });
