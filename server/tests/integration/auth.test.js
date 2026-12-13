import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp, API_BASE_PATH } from '../../src/app.js';
import { Business } from '../../src/models/business.js';

const TRUSTED_ORIGIN = 'http://localhost:5173';
const TEST_JWT_SECRET = 'test-secret-key-at-least-32-utf8-bytes-long';
const TEST_BUSINESS_ID = 'b00000000000000000000001';

function createAuthTestApp(nodeEnv = 'test') {
  return createApp({
    NODE_ENV: nodeEnv,
    JWT_SECRET: TEST_JWT_SECRET,
    ALLOWED_ORIGINS: [TRUSTED_ORIGIN],
  });
}

function makeBusinessDoc(overrides = {}) {
  return {
    _id: TEST_BUSINESS_ID,
    owner: {
      name: 'Arun Kumar',
      email: 'arun@example.com',
      mobile: '+919876543210',
    },
    name: 'ABC Hospital',
    slug: 'abc-hospital',
    category: 'HEALTHCARE',
    city: 'Coimbatore',
    locality: 'RS Puram',
    address: '123 Example Street',
    description: 'Multispeciality hospital',
    contactNumber: '+919876543211',
    logoUrl: null,
    isActive: true,
    ...overrides,
  };
}

describe('Phase 3: Auth & Business Profile API', () => {
  it('registers a business, sets HttpOnly queuewise_token cookie, and never exposes passwordHash or JWT in body', async (t) => {
    let createdPayload = null;
    t.mock.method(Business, 'create', async (doc) => {
      createdPayload = doc;
      return makeBusinessDoc({
        name: doc.name,
        slug: doc.slug,
        owner: { ...doc.owner },
      });
    });

    const app = createAuthTestApp();
    const res = await request(app)
      .post(`${API_BASE_PATH}/auth/register`)
      .set('Origin', TRUSTED_ORIGIN)
      .send({
        ownerName: '  Arun   Kumar ',
        email: 'ARUN@Example.com',
        mobile: '9876543210',
        password: 'ExamplePassword123!',
        businessName: 'ABC Hospital',
        category: 'HEALTHCARE',
        city: 'Coimbatore',
        locality: 'RS Puram',
        address: '123 Example Street',
        description: 'Multispeciality hospital',
        contactNumber: '9876543211',
      });

    assert.equal(res.status, 201);
    assert.equal(res.headers['cache-control'], 'no-store');
    assert.deepEqual(res.body, {
      success: true,
      message: 'Register business successful',
      data: {
        id: TEST_BUSINESS_ID,
        name: 'ABC Hospital',
        slug: 'abc-hospital',
        ownerName: 'Arun Kumar',
        email: 'arun@example.com',
      },
    });

    assert.equal(createdPayload.owner.email, 'arun@example.com');
    assert.equal(createdPayload.owner.mobile, '+919876543210');
    assert.notEqual(createdPayload.owner.passwordHash, 'ExamplePassword123!');
    assert.equal(
      await bcrypt.compare('ExamplePassword123!', createdPayload.owner.passwordHash),
      true
    );

    const cookies = res.headers['set-cookie'];
    assert.ok(Array.isArray(cookies) && cookies.length === 1);
    const cookieStr = cookies[0];
    assert.match(cookieStr, /^queuewise_token=[^;]+/);
    assert.match(cookieStr, /HttpOnly/);
    assert.match(cookieStr, /SameSite=Lax/);
    assert.match(cookieStr, /Path=\//);
    assert.match(cookieStr, /Max-Age=86400/);
    assert.equal(/Domain=/i.test(cookieStr), false);

    const bodyJson = JSON.stringify(res.body);
    assert.equal(bodyJson.includes('passwordHash'), false);
    assert.equal(bodyJson.includes('eyJ'), false);
  });

  it('rejects duplicate email registration with 409 EMAIL_ALREADY_EXISTS', async (t) => {
    t.mock.method(Business, 'create', async () => {
      const err = new Error('E11000 duplicate key error');
      err.code = 11000;
      err.keyPattern = { 'owner.email': 1 };
      throw err;
    });

    const app = createAuthTestApp();
    const res = await request(app)
      .post(`${API_BASE_PATH}/auth/register`)
      .set('Origin', TRUSTED_ORIGIN)
      .send({
        ownerName: 'Arun Kumar',
        email: 'arun@example.com',
        mobile: '9876543210',
        password: 'ExamplePassword123!',
        businessName: 'ABC Hospital',
        category: 'HEALTHCARE',
        city: 'Coimbatore',
        locality: 'RS Puram',
        address: '123 Example Street',
      });

    assert.equal(res.status, 409);
    assert.deepEqual(res.body, {
      success: false,
      message: 'An account with this email already exists',
      code: 'EMAIL_ALREADY_EXISTS',
    });
  });

  it('logs in with valid credentials, sets cookie, and rejects invalid credentials', async (t) => {
    const hash = await bcrypt.hash('ExamplePassword123!', 10);
    t.mock.method(Business, 'findOne', () => ({
      select: () => ({
        lean: async () =>
          makeBusinessDoc({
            owner: {
              name: 'Arun Kumar',
              email: 'arun@example.com',
              mobile: '+919876543210',
              passwordHash: hash,
            },
          }),
      }),
    }));

    const app = createAuthTestApp();

    const okRes = await request(app)
      .post(`${API_BASE_PATH}/auth/login`)
      .set('Origin', TRUSTED_ORIGIN)
      .send({ email: 'ARUN@example.com', password: 'ExamplePassword123!' });

    assert.equal(okRes.status, 200);
    assert.deepEqual(okRes.body, {
      success: true,
      message: 'Login successful',
      data: {
        id: TEST_BUSINESS_ID,
        name: 'ABC Hospital',
        slug: 'abc-hospital',
        ownerName: 'Arun Kumar',
      },
    });
    assert.ok(okRes.headers['set-cookie']?.[0]?.startsWith('queuewise_token='));
    assert.equal(JSON.stringify(okRes.body).includes('eyJ'), false);

    const badRes = await request(app)
      .post(`${API_BASE_PATH}/auth/login`)
      .set('Origin', TRUSTED_ORIGIN)
      .send({ email: 'arun@example.com', password: 'WrongPassword123!' });

    assert.equal(badRes.status, 401);
    assert.deepEqual(badRes.body, {
      success: false,
      message: 'Invalid email or password',
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('protects GET /api/v1/auth/profile and handles missing, expired, and valid tokens', async (t) => {
    t.mock.method(Business, 'findById', () => ({
      lean: async () => makeBusinessDoc(),
    }));

    const app = createAuthTestApp();

    const unauthRes = await request(app).get(`${API_BASE_PATH}/auth/profile`);
    assert.equal(unauthRes.status, 401);
    assert.equal(unauthRes.body.code, 'UNAUTHENTICATED');

    const expiredToken = jwt.sign({ businessId: TEST_BUSINESS_ID }, TEST_JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: -10,
    });
    const expiredRes = await request(app)
      .get(`${API_BASE_PATH}/auth/profile`)
      .set('Cookie', `queuewise_token=${expiredToken}`);
    assert.equal(expiredRes.status, 401);
    assert.equal(expiredRes.body.code, 'TOKEN_EXPIRED');

    const validToken = jwt.sign({ businessId: TEST_BUSINESS_ID }, TEST_JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '24h',
    });
    const okRes = await request(app)
      .get(`${API_BASE_PATH}/auth/profile`)
      .set('Cookie', `queuewise_token=${validToken}`);

    assert.equal(okRes.status, 200);
    assert.deepEqual(okRes.body, {
      success: true,
      message: 'Get authenticated profile successful',
      data: {
        id: TEST_BUSINESS_ID,
        name: 'ABC Hospital',
        slug: 'abc-hospital',
        owner: {
          name: 'Arun Kumar',
          email: 'arun@example.com',
          mobile: '+919876543210',
        },
        category: 'HEALTHCARE',
        city: 'Coimbatore',
        locality: 'RS Puram',
        address: '123 Example Street',
        description: 'Multispeciality hospital',
        contactNumber: '+919876543211',
        logoUrl: null,
        isActive: true,
      },
    });
    assert.equal(JSON.stringify(okRes.body).includes('passwordHash'), false);
  });

  it('updates allowed business profile fields, preserves slug, and rejects unknown fields', async (t) => {
    t.mock.method(Business, 'findById', () => ({
      lean: async () => makeBusinessDoc(),
    }));
    t.mock.method(Business, 'findByIdAndUpdate', (_id, update) => ({
      lean: async () =>
        makeBusinessDoc({
          ...update.$set,
        }),
    }));

    const app = createAuthTestApp();
    const validToken = jwt.sign({ businessId: TEST_BUSINESS_ID }, TEST_JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '24h',
    });

    const okRes = await request(app)
      .patch(`${API_BASE_PATH}/businesses/profile`)
      .set('Origin', TRUSTED_ORIGIN)
      .set('Cookie', `queuewise_token=${validToken}`)
      .send({
        name: 'ABC Multispeciality Hospital',
        description: 'Updated hospital description',
        contactNumber: '9876543212',
        logoUrl: 'https://example.com/logo.png',
      });

    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.success, true);
    assert.equal(okRes.body.data.slug, 'abc-hospital');
    assert.equal(okRes.body.data.name, 'ABC Multispeciality Hospital');
    assert.equal(okRes.body.data.contactNumber, '+919876543212');

    const badFieldRes = await request(app)
      .patch(`${API_BASE_PATH}/businesses/profile`)
      .set('Origin', TRUSTED_ORIGIN)
      .set('Cookie', `queuewise_token=${validToken}`)
      .send({ slug: 'hacked-slug' });

    assert.equal(badFieldRes.status, 400);
    assert.equal(badFieldRes.body.code, 'VALIDATION_ERROR');
  });

  it('clears queuewise_token on logout and enforces Origin on unsafe auth/business routes', async () => {
    const app = createAuthTestApp();

    const logoutRes = await request(app)
      .post(`${API_BASE_PATH}/auth/logout`)
      .set('Origin', TRUSTED_ORIGIN);

    assert.equal(logoutRes.status, 200);
    assert.deepEqual(logoutRes.body, {
      success: true,
      message: 'Logout successful',
      data: null,
    });
    const clearCookie = logoutRes.headers['set-cookie']?.[0] || '';
    assert.match(clearCookie, /^queuewise_token=;/);
    assert.match(clearCookie, /Max-Age=0/);
    assert.match(clearCookie, /HttpOnly/);
    assert.match(clearCookie, /SameSite=Lax/);
    assert.match(clearCookie, /Path=\//);

    const badOriginRes = await request(app)
      .post(`${API_BASE_PATH}/auth/logout`)
      .set('Origin', 'https://evil.example.com');
    assert.equal(badOriginRes.status, 403);
    assert.equal(badOriginRes.body.code, 'INVALID_ORIGIN');
  });
});
