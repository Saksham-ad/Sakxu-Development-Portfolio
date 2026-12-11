import { cache } from '../services/cache.js';

export function rateLimit({ windowSeconds = 60, maxRequests = 60, keyPrefix = 'rl' } = {}) {
  return async (req, res, next) => {
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
    const key = `${keyPrefix}:${ip}:${Math.floor(Date.now() / (windowSeconds * 1000))}`;
    const current = (await cache.get(key)) || 0;
    if (current >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please try again later.' });
    }
    await cache.set(key, current + 1, windowSeconds);
    next();
  };
}
