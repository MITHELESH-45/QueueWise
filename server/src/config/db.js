import mongoose from 'mongoose';
import { Business } from '../models/business.js';
import { Service } from '../models/service.js';
import { DailyQueue } from '../models/dailyQueue.js';
import { Ticket } from '../models/ticket.js';

const DEFAULT_TIMEOUT_MS = 5000;
const CORE_MODELS = [Business, Service, DailyQueue, Ticket];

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
    await client.disconnect().catch(() => { });
    throw new Error('Failed to verify MongoDB topology');
  }

  const hasReplicaSet = typeof hello?.setName === 'string' && hello.setName.length > 0;
  const hasSessionSupport =
    typeof hello?.logicalSessionTimeoutMinutes === 'number' &&
    hello.logicalSessionTimeoutMinutes > 0;

  if (!hasReplicaSet || !hasSessionSupport) {
    await client.disconnect().catch(() => { });
    throw new Error(
      'MongoDB must be running as a replica set with logical session support'
    );
  }

  console.info('MongoDB connected (replica set verified)');
}

/**
 * Explicitly creates the four core collections if missing and builds
 * all declared schema indexes safely using createIndexes().
 * Never drops collections, indexes, or existing documents.
 *
 * @param {Array<import('mongoose').Model>} [models=CORE_MODELS]
 * @param {typeof mongoose} [client=mongoose]
 */
export async function initializeDatabase(models = CORE_MODELS, client = mongoose) {
  try {
    const db = client.connection?.db;
    const existingNames = new Set();

    if (db && typeof db.listCollections === 'function') {
      const collections = await db.listCollections({}, { nameOnly: true }).toArray();
      for (const col of collections) {
        existingNames.add(col.name);
      }
    }

    for (const model of models) {
      const collectionName = model.collection?.collectionName || model.collection?.name;
      if (!collectionName || !existingNames.has(collectionName)) {
        try {
          await model.createCollection();
        } catch (err) {
          if (err?.code !== 48 && err?.codeName !== 'NamespaceExists') {
            throw err;
          }
        }
      }

      await model.createIndexes();
    }
  } catch {
    throw new Error('Failed to initialize database collections and indexes');
  }
}

/**
 * Checks Mongoose connection readiness and performs a bounded database ping.
 * Never throws or exposes credentials/internal connection details.
 *
 * @param {typeof mongoose} [client=mongoose]
 * @param {number} [timeoutMs=2000]
 * @returns {Promise<boolean>}
 */
export async function checkDatabaseHealth(client = mongoose, timeoutMs = 2000) {
  if (client?.connection?.readyState !== 1 || !client?.connection?.db) {
    return false;
  }

  let timerId;
  try {
    const pingPromise = client.connection.db.admin().ping();
    const timeoutPromise = new Promise((_, reject) => {
      timerId = setTimeout(() => reject(new Error('Database ping timeout')), timeoutMs);
    });

    await Promise.race([pingPromise, timeoutPromise]);
    return true;
  } catch {
    return false;
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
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
