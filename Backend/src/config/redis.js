import { Redis } from 'ioredis';

let active = null;

function createClient(url) {
  const client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    retryStrategy: () => null,
  });
  client.on('error', () => {});
  return client;
}

export async function connectRedis(url) {
  const client = createClient(url);
  const publisher = createClient(url);
  const subscriber = createClient(url);

  try {
    await Promise.all([client.connect(), publisher.connect(), subscriber.connect()]);
  } catch (error) {
    await Promise.allSettled([client.quit(), publisher.quit(), subscriber.quit()]);
    throw error;
  }

  active = { client, publisher, subscriber };
  return active;
}

export function getRedisClient() {
  return active?.client ?? null;
}

export function getRedisStatus() {
  const connected = active?.client?.status === 'ready';
  return {
    status: connected ? 'connected' : 'disconnected',
    connected,
  };
}

export async function disconnectRedis() {
  if (!active) {
    return;
  }

  const { client, publisher, subscriber } = active;
  active = null;
  await Promise.allSettled([client.quit(), publisher.quit(), subscriber.quit()]);
}
