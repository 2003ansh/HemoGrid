export function createHealthService({ getDatabaseStatus, getRedisStatus, now = () => new Date() }) {
  return {
    getLiveness() {
      return {
        status: 'ok',
        uptime: process.uptime(),
        timestamp: now().toISOString(),
      };
    },

    getReadiness() {
      const database = getDatabaseStatus();
      const redis = getRedisStatus ? getRedisStatus() : null;
      return {
        ready: database.connected && (redis ? redis.connected : true),
        database: {
          status: database.status,
          connected: database.connected,
        },
        redis: redis
          ? {
              status: redis.status,
              connected: redis.connected,
            }
          : null,
        timestamp: now().toISOString(),
      };
    },
  };
}
