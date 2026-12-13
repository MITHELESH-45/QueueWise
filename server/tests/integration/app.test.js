import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp, API_BASE_PATH } from '../../src/app.js';
import { checkDatabaseHealth } from '../../src/config/db.js';

const TRUSTED_ORIGIN = 'http://localhost:5173';
const TEST_JWT_SECRET = 'test-secret-key-at-least-32-utf8-bytes-long';

function createTestApp(options = {}) {
  return createApp(
    {
      NODE_ENV: 'test',
      JWT_SECRET: TEST_JWT_SECRET,
      ALLOWED_ORIGINS: [TRUSTED_ORIGIN],
    },
    {
      ...options,
      registerTestRoutes: (app) => {
        app.get(`${API_BASE_PATH}/test-resource`, (_req, res) => {
          res.status(200).json({ success: true });
        });

        app.post(`${API_BASE_PATH}/test-resource`, (req, res) => {
          res.status(201).json({ success: true, body: req.body });
        });

        app.patch(`${API_BASE_PATH}/test-resource`, (_req, res) => {
          res.status(200).json({ success: true });
        });

        app.delete(`${API_BASE_PATH}/test-resource`, (_req, res) => {
          res.status(200).json({ success: true });
        });

        app.options(`${API_BASE_PATH}/test-resource`, (_req, res) => {
          res.status(204).end();
        });

        app.get(`${API_BASE_PATH}/test-crash`, () => {
          throw new Error('mongodb://admin:super-secret@internal-db:27017/queuewise');
        });
      },
    }
  );
}

describe('createApp foundational security middleware', () => {
  it('disables X-Powered-By and sets Helmet and Cache-Control: no-store headers on /api/v1', async () => {
    const app = createTestApp();
    const res = await request(app).get(`${API_BASE_PATH}/test-resource`);

    assert.equal(res.status, 200);
    assert.equal(res.headers['x-powered-by'], undefined);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['cache-control'], 'no-store');
  });

  it('allows GET, HEAD, and OPTIONS requests without an Origin header', async () => {
    const app = createTestApp();

    const getRes = await request(app).get(`${API_BASE_PATH}/test-resource`);
    assert.equal(getRes.status, 200);

    const headRes = await request(app).head(`${API_BASE_PATH}/test-resource`);
    assert.equal(headRes.status, 200);

    const optionsRes = await request(app).options(`${API_BASE_PATH}/test-resource`);
    assert.equal(optionsRes.status, 204);
  });

  it('allows unsafe methods when Origin matches a configured trusted origin', async () => {
    const app = createTestApp();

    const postRes = await request(app)
      .post(`${API_BASE_PATH}/test-resource`)
      .set('Origin', TRUSTED_ORIGIN)
      .send({ name: 'QueueWise' });

    assert.equal(postRes.status, 201);
    assert.deepEqual(postRes.body, { success: true, body: { name: 'QueueWise' } });

    const patchRes = await request(app)
      .patch(`${API_BASE_PATH}/test-resource`)
      .set('Origin', TRUSTED_ORIGIN)
      .send({});
    assert.equal(patchRes.status, 200);

    const deleteRes = await request(app)
      .delete(`${API_BASE_PATH}/test-resource`)
      .set('Origin', TRUSTED_ORIGIN);
    assert.equal(deleteRes.status, 200);
  });

  it('rejects unsafe methods with 403 INVALID_ORIGIN when Origin is missing, null, wildcard, or untrusted', async () => {
    const app = createTestApp();
    const expectedBody = {
      success: false,
      message: 'Request origin not allowed',
      code: 'INVALID_ORIGIN',
    };

    const missingOriginRes = await request(app)
      .post(`${API_BASE_PATH}/test-resource`)
      .send({ name: 'test' });
    assert.equal(missingOriginRes.status, 403);
    assert.deepEqual(missingOriginRes.body, expectedBody);

    for (const badOrigin of ['null', '*', 'https://evil.example.com', 'http://localhost:5174']) {
      const res = await request(app)
        .post(`${API_BASE_PATH}/test-resource`)
        .set('Origin', badOrigin)
        .send({ name: 'test' });

      assert.equal(res.status, 403);
      assert.deepEqual(res.body, expectedBody);
    }
  });

  it('validates Origin before JSON body parsing on unsafe methods', async () => {
    const app = createTestApp();
    const res = await request(app)
      .post(`${API_BASE_PATH}/test-resource`)
      .set('Origin', 'https://evil.example.com')
      .set('Content-Type', 'application/json')
      .send('{"malformedJson": ');

    assert.equal(res.status, 403);
    assert.deepEqual(res.body, {
      success: false,
      message: 'Request origin not allowed',
      code: 'INVALID_ORIGIN',
    });
  });
});

describe('GET /api/v1/health and centralized error handling', () => {
  it('returns 200 when database is healthy', async () => {
    const mockClient = {
      connection: {
        readyState: 1,
        db: { admin: () => ({ ping: async () => ({ ok: 1 }) }) },
      },
    };
    const app = createTestApp({
      checkDbHealth: () => checkDatabaseHealth(mockClient),
    });

    const res = await request(app).get(`${API_BASE_PATH}/health`);

    assert.equal(res.status, 200);
    assert.equal(res.headers['cache-control'], 'no-store');
    assert.deepEqual(res.body, {
      success: true,
      message: 'Application health check successful',
      data: {
        status: 'UP',
        database: 'CONNECTED',
      },
    });
  });

  it('returns 503 SERVICE_UNAVAILABLE when database is disconnected', async () => {
    const mockClient = { connection: { readyState: 0 } };
    const app = createTestApp({
      checkDbHealth: () => checkDatabaseHealth(mockClient),
    });

    const res = await request(app).get(`${API_BASE_PATH}/health`);

    assert.equal(res.status, 503);
    assert.deepEqual(res.body, {
      success: false,
      message: 'Database service unavailable',
      code: 'SERVICE_UNAVAILABLE',
    });
  });

  it('returns 503 SERVICE_UNAVAILABLE when database ping fails', async () => {
    const mockClient = {
      connection: {
        readyState: 1,
        db: { admin: () => ({ ping: async () => { throw new Error('ping failed'); } }) },
      },
    };
    const app = createTestApp({
      checkDbHealth: () => checkDatabaseHealth(mockClient),
    });

    const res = await request(app).get(`${API_BASE_PATH}/health`);

    assert.equal(res.status, 503);
    assert.deepEqual(res.body, {
      success: false,
      message: 'Database service unavailable',
      code: 'SERVICE_UNAVAILABLE',
    });
  });

  it('returns 404 NOT_FOUND for unknown routes', async () => {
    const app = createTestApp();
    const res = await request(app).get(`${API_BASE_PATH}/non-existent-route`);

    assert.equal(res.status, 404);
    assert.deepEqual(res.body, {
      success: false,
      message: 'Route not found',
      code: 'NOT_FOUND',
    });
  });

  it('returns 400 VALIDATION_ERROR for malformed JSON bodies', async () => {
    const app = createTestApp();
    const res = await request(app)
      .post(`${API_BASE_PATH}/test-resource`)
      .set('Origin', TRUSTED_ORIGIN)
      .set('Content-Type', 'application/json')
      .send('{"invalidJson": ');

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, {
      success: false,
      message: 'Malformed JSON request body',
      code: 'VALIDATION_ERROR',
    });
  });

  it('returns 400 VALIDATION_ERROR for oversized JSON bodies (> 32 KB)', async () => {
    const app = createTestApp();
    const oversizedPayload = JSON.stringify({ data: 'x'.repeat(40 * 1024) });

    const res = await request(app)
      .post(`${API_BASE_PATH}/test-resource`)
      .set('Origin', TRUSTED_ORIGIN)
      .set('Content-Type', 'application/json')
      .send(oversizedPayload);

    assert.equal(res.status, 400);
    assert.deepEqual(res.body, {
      success: false,
      message: 'Request body exceeds the 32 KB size limit',
      code: 'VALIDATION_ERROR',
    });
  });

  it('returns 500 INTERNAL_SERVER_ERROR for unexpected errors without leaking sensitive details', async () => {
    const app = createTestApp();
    const res = await request(app).get(`${API_BASE_PATH}/test-crash`);

    assert.equal(res.status, 500);
    assert.deepEqual(res.body, {
      success: false,
      message: 'Internal server error',
      code: 'INTERNAL_SERVER_ERROR',
    });
    assert.equal(JSON.stringify(res.body).includes('super-secret'), false);
  });
});
