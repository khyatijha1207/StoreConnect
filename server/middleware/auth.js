import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      mustChangePassword: Boolean(user.mustChangePassword),
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

function extractToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new AppError('Authentication required. Please log in.', 401, 'AUTH_REQUIRED');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch (err) {
    throw err;
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError('Account no longer exists.', 401, 'USER_NOT_FOUND');
  }
  if (!user.isActive) {
    throw new AppError(
      'Your account has been deactivated. Please contact the administrator.',
      403,
      'ACCOUNT_DEACTIVATED'
    );
  }

  // Always trust database role and status, never token/client-supplied values alone
  req.user = user;
  req.tokenPayload = payload;
  next();
});

export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    req.user = user && user.isActive ? user : null;
  } catch {
    req.user = null;
  }
  return next();
});

/**
 * Enforces mandatory first-login password change on ALL business/dashboard APIs.
 */
export function enforcePasswordChanged(req, _res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401, 'AUTH_REQUIRED'));
  }
  if (req.user.mustChangePassword) {
    return next(
      new AppError(
        'You must change your temporary password before accessing StoreConnect.',
        403,
        'PASSWORD_CHANGE_REQUIRED'
      )
    );
  }
  return next();
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'AUTH_REQUIRED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          'You do not have permission to perform this action.',
          403,
          'FORBIDDEN'
        )
      );
    }
    return next();
  };
}
