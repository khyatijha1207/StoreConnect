import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, Shop, ROLES } from '../models/index.js';

let ioInstance = null;

export function initSocket(httpServer) {
  const allowedOrigins = env.CLIENT_ORIGIN.split(',').map((o) => o.trim());
  ioInstance = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) {
        return next(new Error('AUTH_REQUIRED'));
      }
      const payload = jwt.verify(token, env.JWT_SECRET);
      const user = await User.findById(payload.sub);
      if (!user || !user.isActive || user.mustChangePassword) {
        return next(new Error('UNAUTHORIZED'));
      }
      socket.user = { id: String(user._id), role: user.role };
      return next();
    } catch {
      return next(new Error('INVALID_TOKEN'));
    }
  });

  ioInstance.on('connection', async (socket) => {
    const { id, role } = socket.user;
    socket.join(`user:${id}`);

    if (role === ROLES.SUPER_ADMIN) {
      socket.join('role:SUPER_ADMIN');
    }

    if (role === ROLES.SHOPKEEPER) {
      const shop = await Shop.findOne({ ownerId: id }).select('_id');
      if (shop) {
        socket.join(`shop:${shop._id}`);
      }
    }

    socket.on('disconnect', () => {
      // Rooms are cleaned up automatically by Socket.IO
    });
  });

  return ioInstance;
}

export function getIO() {
  return ioInstance;
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId}`).emit(event, payload);
}

export function emitToShop(shopId, event, payload) {
  if (!ioInstance || !shopId) return;
  ioInstance.to(`shop:${shopId}`).emit(event, payload);
}

export function emitToAdmins(event, payload) {
  if (!ioInstance) return;
  ioInstance.to('role:SUPER_ADMIN').emit(event, payload);
}
