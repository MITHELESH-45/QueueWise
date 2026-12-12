import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  connectDatabase,
  disconnectDatabase,
  checkDatabaseHealth,
} from '../../src/config/db.js';

function createMockClient({
  connectError = null,
  helloResult = { setName: 'rs0', logicalSessionTimeoutMinutes: 30 },
  helloError = null,
  disconnectError = null,
} = {}) {
  const calls = {
    connect: [],
    command: [],
    disconnect: 0,
  };

  const client = {
    async connect(uri, options) {
      calls.connect.push({ uri, options });
      if (connectError) {
        throw connectError;
      }
    },
    async disconnect() {
      calls.disconnect += 1;
      if (disconnectError) {
        throw disconnectError;
      }
    },
    connection: {
      db: {
        admin() {
          return {
            async command(cmd) {
              calls.command.push(cmd);
              if (helloError) {
                throw helloError;
              }
              return helloResult;
            },
          };
        },
      },
    },
  };

  return { client, calls };
}

describe('database connection module', () => {
  it('connects with bounded timeouts, disabled buffering/auto-indexing, and verifies replica-set hello', async () => {
    const { client, calls } = createMockClient();
    const uri = 'mongodb://user:secret@localhost:27017/queuewise?replicaSet=rs0';

    await connectDatabase(uri, client);

    assert.equal(calls.connect.length, 1);
    assert.deepEqual(calls.connect[0].options, {
      autoIndex: false,
      autoCreate: false,
      bufferCommands: false,
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
    });
    assert.deepEqual(calls.command, [{ hello: 1 }]);
    assert.equal(calls.disconnect, 0);
  });

  it('rejects standalone MongoDB instances without replica-set topology and disconnects', async () => {
    const { client, calls } = createMockClient({
      helloResult: { isWritablePrimary: true, logicalSessionTimeoutMinutes: 30 },
    });

    await assert.rejects(
      () => connectDatabase('mongodb://localhost:27017/queuewise', client),
      /replica set/
    );
    assert.equal(calls.disconnect, 1);
  });

  it('rejects MongoDB instances without logical session support and disconnects', async () => {
    const { client, calls } = createMockClient({
      helloResult: { setName: 'rs0' },
    });

    await assert.rejects(
      () => connectDatabase('mongodb://localhost:27017/queuewise', client),
      /logical session support/
    );
    assert.equal(calls.disconnect, 1);
  });

  it('does not leak connection URI, credentials, or raw errors on connection failure', async () => {
    const secretUri = 'mongodb://admin:super-secret-password@db.internal:27017/queuewise';
    const { client } = createMockClient({
      connectError: new Error(`connect ECONNREFUSED ${secretUri}`),
    });

    await assert.rejects(
      () => connectDatabase(secretUri, client),
      (err) => {
        assert.equal(err.message, 'Failed to connect to MongoDB');
        assert.equal(err.message.includes('super-secret-password'), false);
        assert.equal(err.message.includes(secretUri), false);
        return true;
      }
    );
  });

  it('disconnects cleanly and throws a safe error if disconnect fails', async () => {
    const { client, calls } = createMockClient();
    await disconnectDatabase(client);
    assert.equal(calls.disconnect, 1);

    const failing = createMockClient({
      disconnectError: new Error('raw socket error'),
    });
    await assert.rejects(
      () => disconnectDatabase(failing.client),
      /Failed to disconnect from MongoDB/
    );
  });

  it('checkDatabaseHealth returns true when connected and ping succeeds, and false on disconnect or timeout', async () => {
    const healthyClient = {
      connection: {
        readyState: 1,
        db: { admin: () => ({ ping: async () => ({ ok: 1 }) }) },
      },
    };
    assert.equal(await checkDatabaseHealth(healthyClient, 100), true);

    const disconnectedClient = { connection: { readyState: 0 } };
    assert.equal(await checkDatabaseHealth(disconnectedClient, 100), false);

    const slowClient = {
      connection: {
        readyState: 1,
        db: {
          admin: () => ({
            ping: () => new Promise((resolve) => setTimeout(resolve, 200)),
          }),
        },
      },
    };
    assert.equal(await checkDatabaseHealth(slowClient, 20), false);
  });
});
