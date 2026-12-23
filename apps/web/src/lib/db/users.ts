import { type Db } from 'mongodb';
import { type User } from './types';

export async function ensureUserIndexes(db: Db): Promise<void> {
  const collection = db.collection('users');
  try {
    await collection.createIndex(
      { phone: 1 },
      { unique: true, partialFilterExpression: { phone: { $exists: true } } },
    );
  } catch (error) {
    // Ignore IndexOptionsConflict (85) / IndexKeySpecsConflict (86) if an index on phone already exists
    const code = error && typeof error === 'object' && 'code' in error ? (error as { code: number }).code : 0;
    if (code !== 85 && code !== 86) {
      throw error;
    }
  }
  try {
    await collection.createIndex(
      { email: 1 },
      { unique: true, partialFilterExpression: { email: { $exists: true } } },
    );
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? (error as { code: number }).code : 0;
    if (code !== 85 && code !== 86) {
      throw error;
    }
  }
}

export async function findUserByPhone(db: Db, phone: string): Promise<User | null> {
  return (await db.collection('users').findOne({ phone })) as unknown as User;
}

export async function findUserByEmail(db: Db, email: string): Promise<User | null> {
  return (await db.collection('users').findOne({ email })) as unknown as User;
}

export async function createUser(
  db: Db,
  input: {
    displayName: string;
    phone?: string;
    email?: string;
    passwordHash?: string;
  },
): Promise<User> {
  const now = new Date();
  const user: User = {
    displayName: input.displayName,
    phone: input.phone ?? undefined,
    email: input.email ?? undefined,
    passwordHash: input.passwordHash ?? undefined,
    emailVerifiedAt: undefined,
    phoneVerifiedAt: undefined,
    mobileVerified: false,
    role: 'user',
    accountStatus: 'active',
    createdAt: now,
    updatedAt: now,
  };

  const insertDoc: Record<string, unknown> = {
    displayName: user.displayName,
    ...(user.phone !== undefined ? { phone: user.phone } : {}),
    ...(user.email !== undefined ? { email: user.email } : {}),
    ...(user.passwordHash !== undefined ? { passwordHash: user.passwordHash } : {}),
    mobileVerified: user.mobileVerified,
    role: user.role,
    accountStatus: user.accountStatus,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };

  const result = await db.collection('users').insertOne(insertDoc);
  user._id = result.insertedId as unknown;
  return user;
}

export async function updateUserPassword(
  db: Db,
  phone: string,
  passwordHash: string,
): Promise<boolean> {
  const result = await db.collection('users').updateOne(
    { phone },
    { $set: { passwordHash, updatedAt: new Date() } },
  );
  return result.matchedCount > 0;
}

export function isDuplicateKeyError(error: unknown): boolean {
  if (error && typeof error === 'object' && 'code' in error) {
    return (error as { code: number }).code === 11000;
  }
  return false;
}
