import mongoose from 'mongoose';

const DEFAULT_TIMEOUT_MS = 5000;

/**
 * Connects to MongoDB with bounded timeouts, disabled buffering/auto-indexing,
 * and verifies replica-set topology and session support via the `hello` command.
 *
 * @param {string} uri
 * @param {typeof mongoose} [client=mongoose]
 */
export async function connectDatabase(uri, client = mongoose) {
  if (typeof uri !== 'string' || uri.length === 0) {
    throw new Error('Database connection URI is required');
  }

  try {
    await client.connect(uri, {
      autoIndex: false,
      autoCreate: false,
      bufferCommands: false,
      serverSelectionTimeoutMS: DEFAULT_TIMEOUT_MS,
      connectTimeoutMS: DEFAULT_TIMEOUT_MS,
    });
  } catch {
    throw new Error('Failed to connect to MongoDB');
  }

  let hello;
  try {
    hello = await client.connection.db.admin().command({ hello: 1 });
  } catch {
    await client.disconnect().catch(() => {});
    throw new Error('Failed to verify MongoDB topology');
  }

  const hasReplicaSet = typeof hello?.setName === 'string' && hello.setName.length > 0;
  const hasSessionSupport =
    typeof hello?.logicalSessionTimeoutMinutes === 'number' &&
    hello.logicalSessionTimeoutMinutes > 0;

  if (!hasReplicaSet || !hasSessionSupport) {
    await client.disconnect().catch(() => {});
    throw new Error(
      'MongoDB must be running as a replica set with logical session support'
    );
  }

  console.info('MongoDB connected (replica set verified)');
}

/**
 * Disconnects the active MongoDB connection.
 *
 * @param {typeof mongoose} [client=mongoose]
 */
export async function disconnectDatabase(client = mongoose) {
  try {
    await client.disconnect();
  } catch {
    throw new Error('Failed to disconnect from MongoDB');
  }
}
