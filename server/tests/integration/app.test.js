import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp, API_BASE_PATH } from '../../src/app.js';

const TRUSTED_ORIGIN = 'http://localhost:5173';

function createTestApp() {
  const app = createApp({
    ALLOWED_ORIGINS: [TRUSTED_ORIGIN],
  });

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

  return app;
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
    assert.equal(optionsRes.status, 200);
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
});
