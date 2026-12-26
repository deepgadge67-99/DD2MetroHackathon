import { Server } from 'socket.io';
import { allowedOrigins } from './env.js';
import { verifyAccessToken } from '../utils/crypto.js';
import { prisma } from './db.js';

let ioInstance = null;

function parseCookies(cookieHeader = '') {
  const result = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k) result[k] = decodeURIComponent(v.join('='));
  }
  return result;
}

export function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
      methods: ['GET', 'POST'],
    },
  });

  // Authenticate every Socket.IO connection
  ioInstance.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie);
      const token = socket.handshake.auth?.token || cookies.ddd_access_token;
      if (!token) {
        return next(new Error('Unauthorized: missing socket token'));
      }
      const decoded = verifyAccessToken(token);
      const user = await prisma.user.findUnique({
        where: { id: decoded.sub },
        select: {
          id: true,
          role: true,
          fullName: true,
          isActive: true,
          captainProfile: { select: { id: true } },
        },
      });
      if (!user || !user.isActive) {
        return next(new Error('Unauthorized: account inactive'));
      }
      socket.data.user = user;
      next();
    } catch {
      next(new Error('Unauthorized: invalid socket token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const user = socket.data.user;
    // Join personal room
    socket.join(`user:${user.id}`);

    // Role rooms
    if (user.role === 'ADMIN') {
      socket.join('role:ADMIN');
    }
    if (user.role === 'CAPTAIN' && user.captainProfile?.id) {
      socket.join(`captain:${user.captainProfile.id}`);
    }

    // Authorize joining a specific booking/trip room
    socket.on('booking:join', async (bookingId, ack) => {
      try {
        if (!bookingId || typeof bookingId !== 'string') {
          return ack?.({ ok: false, error: 'Invalid bookingId' });
        }
        const booking = await prisma.booking.findUnique({
          where: { id: bookingId },
          select: {
            id: true,
            customerId: true,
            captainId: true,
            parkingLocation: { select: { partnerId: true } },
          },
        });
        if (!booking) return ack?.({ ok: false, error: 'Booking not found' });

        const isAuthorized =
          user.role === 'ADMIN' ||
          booking.customerId === user.id ||
          (user.captainProfile?.id && booking.captainId === user.captainProfile.id) ||
          booking.parkingLocation?.partnerId === user.id;

        if (!isAuthorized) {
          return ack?.({ ok: false, error: 'Forbidden: not authorized for this booking room' });
        }

        socket.join(`booking:${booking.id}`);
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false, error: 'Unable to join room' });
      }
    });

    socket.on('booking:leave', (bookingId) => {
      if (bookingId) socket.leave(`booking:${bookingId}`);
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

export function emitToCaptain(captainId, event, payload) {
  if (!ioInstance || !captainId) return;
  ioInstance.to(`captain:${captainId}`).emit(event, payload);
}

export function emitToBooking(bookingId, event, payload) {
  if (!ioInstance || !bookingId) return;
  ioInstance.to(`booking:${bookingId}`).emit(event, payload);
}

export function emitToAdmins(event, payload) {
  if (!ioInstance) return;
  ioInstance.to('role:ADMIN').emit(event, payload);
}
