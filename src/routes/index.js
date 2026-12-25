import { Router } from 'express';
import categories from './categories.js';
import packages from './packages.js';
import manage from './manage.js';
import users from './users.js';
import bookings from './bookings.js';
import reviews from './reviews.js';
import payments from './payments.js';
import reports from './reports.js';
import ai from './ai.js';
const r = Router();
r.use('/ai', ai);
r.use('/', reports);
r.use('/payments', payments);
r.use('/reviews', reviews);
r.use('/categories', categories);
r.use('/packages', packages);
r.use('/manage/packages', manage);
r.use('/bookings', bookings);
r.use('/', users);
export default r;




