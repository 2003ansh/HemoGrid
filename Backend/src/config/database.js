import mongoose from 'mongoose';

const READY_STATE_LABELS = ['disconnected', 'connected', 'connecting', 'disconnecting'];

export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  return {
    readyState,
    status: READY_STATE_LABELS[readyState] ?? 'unknown',
    connected: readyState === 1,
  };
}

export async function connectDatabase(uri) {
  if (!uri) {
    throw new Error('MongoDB URI is required');
  }

  mongoose.set('strictQuery', true);

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState === 0) {
    return;
  }

  await mongoose.disconnect();
}
