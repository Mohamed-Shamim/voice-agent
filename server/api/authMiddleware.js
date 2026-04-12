import { createRemoteJWKSet, jwtVerify } from 'jose';

/**
 * Middleware to verify Neon Auth JWTs.
 * 
 * It checks for the "Authorization" header (Bearer <token>)
 * and verifies it against the Neon Auth JWKS endpoint.
 */
export async function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(); // Continue without user if no token
  }

  const token = authHeader.split(' ')[1];
  const JWKS_URL = `${process.env.NEON_AUTH_ISSUER}/.well-known/jwks.json`;

  try {
    const JWKS = createRemoteJWKSet(new URL(JWKS_URL));
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: process.env.NEON_AUTH_ISSUER,
      audience: process.env.NEON_AUTH_AUDIENCE,
    });

    // Attach user info to request
    req.user = {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      ...payload
    };

    next();
  } catch (err) {
    console.error('[AuthMiddleware] JWT Verification failed:', err.message);
    // Even if verification fails, we might want to continue but without req.user
    // or we can return 401 if we want to force auth on all routes.
    // For now, we just proceed and let route-level checks handle it.
    next();
  }
}
