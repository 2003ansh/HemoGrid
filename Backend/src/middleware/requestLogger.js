import { randomUUID } from 'node:crypto';
import pinoHttp from 'pino-http';

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;

export function createRequestLogger(logger) {
  return pinoHttp({
    logger,
    genReqId(req, res) {
      const header = req.headers['x-request-id'];
      const requestId =
        typeof header === 'string' && REQUEST_ID_PATTERN.test(header) ? header : randomUUID();
      res.setHeader('X-Request-Id', requestId);
      return requestId;
    },
    customLogLevel(_req, res, err) {
      if (err || res.statusCode >= 500) {
        return 'error';
      }
      if (res.statusCode >= 400) {
        return 'warn';
      }
      return 'info';
    },
    customSuccessMessage(req, res) {
      return `${req.method} ${req.path} ${res.statusCode}`;
    },
    customErrorMessage(req, res) {
      return `${req.method} ${req.path} ${res.statusCode}`;
    },
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: typeof req.url === 'string' ? req.url.split('?')[0] : req.url,
        };
      },
      res(res) {
        return { statusCode: res.statusCode };
      },
      err(error) {
        return {
          type: error?.name,
          code: error?.code,
          statusCode: error?.statusCode,
        };
      },
    },
  });
}
