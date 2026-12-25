import { createRemoteJWKSet, jwtVerify } from 'jose';
import { users, oid, fail } from './db.js';
const url = process.env.CLIENT_URL;
const jwks = createRemoteJWKSet(new URL('/api/auth/jwks', url));
export const auth = (...roles) => async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1] || fail(401, 'Login required');
  const { payload } = await jwtVerify(token, jwks, { issuer: url, audience: url }).catch(() => fail(401, 'Invalid token'));
  const user = await users.findOne({ _id: oid(payload.sub) });
  if (!user || user.active === false) fail(403, 'Account unavailable');
  req.user = { ...user, id: String(user._id), role: user.role || 'customer' };
  if (roles.length && !roles.includes(req.user.role)) fail(403, 'Forbidden');
  next();
};
