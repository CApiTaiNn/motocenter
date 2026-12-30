import rateLimit, { ipKeyGenerator } from 'express-rate-limit'

/**
 * Shared rate-limit policy: 15-minute window, standard headers, skipped in
 * tests. Call sites only choose how many requests the window allows.
 */
export const makeRateLimiter = (max: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test'
  })

/**
 * Same policy, counted per account, so one user cannot flood the site from
 * several IPs. Mount it after authenticateToken.
 */
export const makeUserRateLimiter = (max: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? ''),
    skip: () => process.env.NODE_ENV === 'test'
  })
