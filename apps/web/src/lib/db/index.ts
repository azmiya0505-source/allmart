import { MongoClient, type Db } from 'mongodb';
import {
  findUserByPhone,
  findUserByEmail,
  createUser,
  updateUserPassword,
  isDuplicateKeyError,
  ensureUserIndexes,
} from './users';
import { type User, type SafeUser, toSafeUser } from './types';

let client: MongoClient | null = null;
let dbPromise: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  if (dbPromise) {
    return dbPromise;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    return Promise.reject(new Error('MONGODB_URI is not set'));
  }

  const c = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  client = c;
  dbPromise = c
    .connect()
    .then(() => c.db('allmart'))
    .catch((err: unknown) => {
      // Clear cached promise so subsequent requests can retry after transient/IP errors.
      dbPromise = null;
      client = null;
      throw err;
    });

  return dbPromise;
}

export function isDatabaseConnectionError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const connNames = new Set([
    'MongoServerSelectionError',
    'MongoNetworkError',
    'MongoNetworkTimeoutError',
    'MongoNotConnectedError',
  ]);
  return (
    connNames.has(error.name) ||
    error.message === 'MONGODB_URI is not set'
  );
}

export async function dbDisconnect(): Promise<void> {
  const c = client;
  if (c) {
    await c.close();
    client = null;
    dbPromise = null;
  }
}

export {
  findUserByPhone,
  findUserByEmail,
  createUser,
  updateUserPassword,
  isDuplicateKeyError,
  ensureUserIndexes,
  type User,
  type SafeUser,
  toSafeUser,
};

export const USERS_COLLECTION = 'users';

export type UserRole = 'user' | 'moderator' | 'admin' | 'super_admin';
export type AccountStatus = 'active' | 'restricted' | 'suspended' | 'banned' | 'deactivated';
