import { createHmac } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { ApiError } from '../../utils/ApiError.js';
import { randomToken } from '../../utils/secrets.js';
import { toUserDto } from '../users/user.serializer.js';
import '../users/user.model.js';
import { Session } from './session.model.js';

function tokenHash(token, secret) {
  return createHmac('sha256', secret).update(token).digest('hex');
}

export function createSessionService({ config, now = () => new Date() }) {
  return {
    async issue(user, meta) {
      const refreshToken = randomToken();
      const current = now();
      const session = await Session.create({
        user: user._id,
        tokenHash: tokenHash(refreshToken, config.jwtRefreshSecret),
        expiresAt: new Date(current.getTime() + config.jwtRefreshTtlDays * 24 * 60 * 60 * 1000),
        ip: meta.ip?.slice(0, 64),
        userAgent: meta.userAgent?.slice(0, 200),
      });
      const accessToken = jwt.sign(
        { sub: user._id.toString(), sid: session._id.toString() },
        config.jwtAccessSecret,
        {
          expiresIn: config.jwtAccessTtl,
        },
      );
      return {
        accessToken,
        refreshToken,
        expiresIn: config.jwtAccessTtl,
        user: toUserDto(user),
      };
    },

    async rotate(refreshToken, meta) {
      const current = now();
      const session = await Session.findOne({
        tokenHash: tokenHash(refreshToken, config.jwtRefreshSecret),
      });
      if (!session || session.expiresAt <= current) {
        throw new ApiError(401, 'Refresh token is invalid');
      }
      if (session.revokedAt) {
        await Session.updateMany({ user: session.user, revokedAt: null }, { revokedAt: current });
        throw new ApiError(401, 'Refresh token revoked');
      }

      const user = await session.populate('user').then((doc) => doc.user);
      if (!user || user.status !== 'ACTIVE') {
        throw new ApiError(401, 'Refresh token is invalid');
      }

      const next = await this.issue(user, meta);
      const replacement = await Session.findOne({
        tokenHash: tokenHash(next.refreshToken, config.jwtRefreshSecret),
      });
      session.revokedAt = current;
      session.replacedBy = replacement?._id;
      await session.save();
      return next;
    },

    async revoke(refreshToken) {
      const session = await Session.findOne({
        tokenHash: tokenHash(refreshToken, config.jwtRefreshSecret),
      });
      if (!session || session.revokedAt) {
        return;
      }
      session.revokedAt = now();
      await session.save();
    },

    async revokeAll(userId) {
      await Session.updateMany({ user: userId, revokedAt: null }, { revokedAt: now() });
    },

    async listActive(userId) {
      const sessions = await Session.find({
        user: userId,
        revokedAt: null,
        expiresAt: { $gt: now() },
      }).sort({
        createdAt: -1,
      });
      return sessions.map((session) => ({
        id: session._id.toString(),
        ip: session.ip ?? null,
        userAgent: session.userAgent ?? null,
        expiresAt: session.expiresAt.toISOString(),
        createdAt: session.createdAt.toISOString(),
      }));
    },

    async revokeOwned(userId, sessionId) {
      const session = await Session.findOne({ _id: sessionId, user: userId, revokedAt: null });
      if (!session) {
        throw new ApiError(404, 'Session not found');
      }
      session.revokedAt = now();
      await session.save();
    },
  };
}
