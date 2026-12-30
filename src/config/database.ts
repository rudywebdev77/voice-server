import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

let isConnected = false;

export async function connectDatabase(): Promise<boolean> {
  if (!env.MONGODB_URI) {
    console.warn(
      '[Database] MONGODB_URI is not set. Running without a live MongoDB connection; database-backed endpoints will use verified in-memory fallback where read-only, or return a configuration error.',
    );
    return false;
  }

  if (isConnected && mongoose.connection.readyState === 1) {
    return true;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    isConnected = true;
    console.log('[Database] Connected to MongoDB.');
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('querySrv ECONNREFUSED') && env.MONGODB_URI.startsWith('mongodb+srv://')) {
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        await mongoose.connect(env.MONGODB_URI, {
          serverSelectionTimeoutMS: 8000,
        });
        isConnected = true;
        console.log('[Database] Connected to MongoDB (via public DNS fallback).');
        return true;
      } catch (retryError) {
        isConnected = false;
        console.error('[Database] MongoDB connection error after DNS fallback:', retryError);
        return false;
      }
    }

    isConnected = false;
    console.error('[Database] MongoDB connection error:', error);
    return false;
  }
}

export function isDatabaseConnected(): boolean {
  return isConnected && mongoose.connection.readyState === 1;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
  }
}
