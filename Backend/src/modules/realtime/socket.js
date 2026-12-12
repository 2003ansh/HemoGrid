import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { z } from 'zod';
import { objectIdSchema } from '../../validators/common.js';
import { Session } from '../auth/session.model.js';
import { User } from '../users/user.model.js';
import { authorizeRoom } from './socket-rooms.js';

const roomCommandSchema = z.object({
  roomType: z.enum(['request', 'provider']),
  id: objectIdSchema,
});

async function authenticateSocket(socket, config) {
  const token = socket.handshake.auth?.token;
  if (typeof token !== 'string' || token.length === 0) {
    throw new Error('Authentication required');
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtAccessSecret);
  } catch {
    throw new Error('Authentication required');
  }

  const user = await User.findById(payload.sub);
  if (!user || user.status !== 'ACTIVE') {
    throw new Error('Authentication required');
  }

  const session = await Session.findById(payload.sid);
  if (
    !session ||
    session.revokedAt ||
    session.expiresAt <= new Date() ||
    session.user.toString() !== user._id.toString()
  ) {
    throw new Error('Authentication required');
  }

  return user;
}

function replyTo(ack, body) {
  if (typeof ack === 'function') {
    ack(body);
  }
}

export function attachSocketServer({ server, config, publisher, subscriber }) {
  const io = new Server(server, {
    cors: {
      origin: config.corsOrigins,
      credentials: true,
    },
  });

  if (publisher && subscriber) {
    io.adapter(createAdapter(publisher, subscriber));
  }

  io.use(async (socket, next) => {
    try {
      const user = await authenticateSocket(socket, config);
      socket.data.userId = user._id.toString();
      socket.data.role = user.role;
      next();
    } catch (error) {
      next(error);
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.userId}`);

    socket.on('room:join', async (body, ack) => {
      const parsed = roomCommandSchema.safeParse(body);
      if (!parsed.success) {
        replyTo(ack, { ok: false, message: 'Invalid room request' });
        return;
      }

      const room = await authorizeRoom({
        user: { id: socket.data.userId, role: socket.data.role },
        roomType: parsed.data.roomType,
        id: parsed.data.id,
      });
      if (!room) {
        replyTo(ack, { ok: false, message: 'You do not have access to this room' });
        return;
      }

      await socket.join(room);
      replyTo(ack, { ok: true, room });
    });

    socket.on('room:leave', async (body, ack) => {
      const parsed = roomCommandSchema.safeParse(body);
      if (!parsed.success) {
        replyTo(ack, { ok: false, message: 'Invalid room request' });
        return;
      }

      const room = await authorizeRoom({
        user: { id: socket.data.userId, role: socket.data.role },
        roomType: parsed.data.roomType,
        id: parsed.data.id,
      });
      if (!room) {
        replyTo(ack, { ok: false, message: 'You do not have access to this room' });
        return;
      }

      await socket.leave(room);
      replyTo(ack, { ok: true, room });
    });
  });

  return io;
}
