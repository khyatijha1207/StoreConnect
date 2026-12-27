import { User, Shop, Complaint, ROLES } from '../models/index.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { verifyPassword, hashPassword, validatePasswordStrength } from '../utils/password.js';
import { signAuthToken } from '../middleware/auth.js';
import { logAudit, createNotification } from '../utils/audit.js';
import { emitToAdmins } from '../sockets/socket.js';

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const isMatch = await verifyPassword(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError(
      'Your account has been deactivated. Please contact the administrator.',
      403,
      'ACCOUNT_DEACTIVATED'
    );
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAuthToken(user);
  let shop = null;
  if (user.role === ROLES.SHOPKEEPER) {
    shop = await Shop.findOne({ ownerId: user._id }).select('shopName approvalStatus isOpen');
  }

  await logAudit({
    actor: user,
    req,
    action: 'USER_LOGIN',
    targetType: 'User',
    targetId: user._id,
    summary: `${user.role} logged in (${user.email})${user.mustChangePassword ? ' [temp password]' : ''}`,
  });

  res.json({
    success: true,
    token,
    user: user.toSafeObject(),
    shop,
    mustChangePassword: Boolean(user.mustChangePassword),
  });
});

export const getMe = asyncHandler(async (req, res) => {
  let shop = null;
  if (req.user.role === ROLES.SHOPKEEPER) {
    shop = await Shop.findOne({ ownerId: req.user._id });
  }
  res.json({
    success: true,
    user: req.user.toSafeObject(),
    shop,
    mustChangePassword: Boolean(req.user.mustChangePassword),
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const strengthError = validatePasswordStrength(newPassword);
  if (strengthError) {
    throw new AppError(strengthError, 400, 'WEAK_PASSWORD');
  }

  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) {
    throw new AppError('Account not found.', 404, 'NOT_FOUND');
  }

  const matchesCurrent = await verifyPassword(currentPassword, user.passwordHash);
  if (!matchesCurrent) {
    throw new AppError('Current password is incorrect.', 400, 'WRONG_CURRENT_PASSWORD');
  }

  const isSameAsOld = await verifyPassword(newPassword, user.passwordHash);
  if (isSameAsOld) {
    throw new AppError(
      'Your new password must be different from your temporary/current password.',
      400,
      'SAME_PASSWORD'
    );
  }

  user.passwordHash = await hashPassword(newPassword);
  user.mustChangePassword = false;
  user.passwordChangedAt = new Date();
  await user.save();

  const freshToken = signAuthToken(user);

  await logAudit({
    actor: user,
    req,
    action: 'PASSWORD_CHANGED',
    targetType: 'User',
    targetId: user._id,
    summary: `User changed password (${user.email})`,
  });

  res.json({
    success: true,
    message: 'Password updated successfully.',
    token: freshToken,
    user: user.toSafeObject(),
    mustChangePassword: false,
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, preferredLocation, addresses } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

  if (typeof name === 'string' && name.trim().length >= 2) user.name = name.trim();
  if (typeof phone === 'string') user.phone = phone.trim();
  if (preferredLocation && typeof preferredLocation === 'object') {
    user.preferredLocation = {
      area: String(preferredLocation.area || user.preferredLocation?.area || '').trim(),
      lat: Number(preferredLocation.lat ?? user.preferredLocation?.lat ?? 12.9716),
      lng: Number(preferredLocation.lng ?? user.preferredLocation?.lng ?? 77.6412),
    };
  }
  if (Array.isArray(addresses)) {
    user.addresses = addresses.slice(0, 10).map((addr) => ({
      label: String(addr.label || 'Home').trim(),
      line1: String(addr.line1 || '').trim(),
      area: String(addr.area || '').trim(),
      city: String(addr.city || '').trim(),
      pincode: String(addr.pincode || '').trim(),
      isDefault: Boolean(addr.isDefault),
    }));
  }

  await user.save();
  res.json({ success: true, user: user.toSafeObject() });
});

export const requestPasswordReset = asyncHandler(async (req, res) => {
  const { email, note } = req.body;
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail });

  // Store reset request for Super Admin review without leaking whether email exists
  await Complaint.create({
    userId: user?._id || null,
    requesterEmail: normalizedEmail,
    type: 'PASSWORD_RESET_REQUEST',
    subject: `Password reset request for ${normalizedEmail}`,
    description: note?.trim() || 'User requested a temporary password reset from the login page.',
    status: 'OPEN',
  });

  if (user) {
    await logAudit({
      actor: null,
      req,
      action: 'PASSWORD_RESET_REQUESTED',
      targetType: 'User',
      targetId: user._id,
      summary: `Password reset requested for ${normalizedEmail}`,
    });
  }

  const admins = await User.find({ role: ROLES.SUPER_ADMIN, isActive: true }).select('_id');
  for (const admin of admins) {
    createNotification({
      userId: admin._id,
      title: 'Password Reset Request',
      message: `A password reset was requested for ${normalizedEmail}.`,
      type: 'ACCOUNT',
      metadata: { email: normalizedEmail },
    });
  }
  emitToAdmins('admin:password_reset_request', { email: normalizedEmail });

  res.json({
    success: true,
    message:
      'If an account exists for this email, your password reset request has been forwarded to the StoreConnect Administrator. Once reset, your admin will share a one-time temporary password.',
  });
});

export const logout = asyncHandler(async (req, res) => {
  await logAudit({
    actor: req.user,
    req,
    action: 'USER_LOGOUT',
    targetType: 'User',
    targetId: req.user._id,
    summary: `User logged out (${req.user.email})`,
  });
  res.json({ success: true, message: 'Logged out successfully.' });
});
