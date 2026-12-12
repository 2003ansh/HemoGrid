import jwt from 'jsonwebtoken';
import { ApiError } from '../utils/ApiError.js';
import { User } from '../modules/users/user.model.js';

export function createAuthenticate(config) {
  return async (req, _res, next) => {
    try {
      const header = req.get('authorization') ?? '';
      const match = /^Bearer\s+(\S+)$/.exec(header);
      if (!match) {
        throw new ApiError(401, 'Authentication required');
      }

      let payload;
      try {
        payload = jwt.verify(match[1], config.jwtAccessSecret);
      } catch {
        throw new ApiError(401, 'Authentication required');
      }

      const user = await User.findById(payload.sub);
      if (!user) {
        throw new ApiError(401, 'Authentication required');
      }
      if (user.status !== 'ACTIVE') {
        throw new ApiError(403, 'Account is deactivated');
      }

      req.user = user;
      req.auth = { sessionId: payload.sid };
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function authorize(...roles) {
  return (req, _res, next) => {
    if (!roles.includes(req.user?.role)) {
      next(new ApiError(403, 'You do not have access to this resource'));
      return;
    }
    next();
  };
}
