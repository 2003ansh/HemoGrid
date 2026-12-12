import { pathToFileURL } from 'node:url';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { loadEnv } from './config/env.js';
import { createLogger } from './config/logger.js';
import { connectRedis, disconnectRedis, getRedisStatus } from './config/redis.js';
import { attachSocketServer } from './modules/realtime/socket.js';
import { createShutdown, registerProcessHandlers } from './shutdown.js';

export async function startServer({
  env,
  skipDotenv = false,
  connect = connectDatabase,
  disconnect = disconnectDatabase,
  exit = process.exit,
  logger: externalLogger,
} = {}) {
  let logger = externalLogger;

  try {
    const config = loadEnv({ env, skipDotenv });
    logger ??= createLogger(config);

    try {
      await connect(config.mongodbUri);
    } catch (error) {
      logger.error({ name: error?.name, code: error?.code }, 'Failed to connect to MongoDB');
      exit(1);
      return null;
    }

    let redisClients = null;
    if (config.redisUrl) {
      try {
        redisClients = await connectRedis(config.redisUrl);
      } catch (error) {
        logger.error({ name: error?.name, code: error?.code }, 'Failed to connect to Redis');
        await disconnect().catch(() => {});
        exit(1);
        return null;
      }
    }

    const app = createApp({
      config,
      logger,
      redis: redisClients?.client,
      getRedisStatus: config.redisUrl ? getRedisStatus : undefined,
    });
    const server = app.listen(config.port);

    try {
      await new Promise((resolve, reject) => {
        server.once('listening', resolve);
        server.once('error', reject);
      });
    } catch (error) {
      await disconnectRedis().catch(() => {});
      await disconnect().catch(() => {});
      throw error;
    }

    logger.info({ port: config.port }, 'HTTP server listening');
    const io = attachSocketServer({
      server,
      config,
      publisher: redisClients?.publisher,
      subscriber: redisClients?.subscriber,
    });
    app.get('realtime').attach(io);

    const shutdown = createShutdown({
      server,
      logger,
      disconnect: async () => {
        io.disconnectSockets(true);
        await disconnectRedis();
        await disconnect();
      },
      exit,
      timeoutMs: config.shutdownTimeoutMs,
    });
    const unregister = registerProcessHandlers({ shutdown, logger });

    return { app, server, config, logger, shutdown, unregister };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Startup failed';
    if (logger) {
      logger.error({ name: error?.name }, message);
    } else {
      process.stderr.write(`${message}\n`);
    }
    exit(1);
    return null;
  }
}

const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : '';
if (import.meta.url === entry) {
  startServer();
}
