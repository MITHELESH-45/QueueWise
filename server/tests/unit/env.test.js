import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readEnv } from '../../src/config/env.js';

const VALID_ENV = {
  NODE_ENV: 'development',
  PORT: '5000',
  MONGODB_URI: 'mongodb://localhost:27017/queuewise',
  JWT_SECRET: 'a-very-secure-secret-key-at-least-32-bytes',
  ALLOWED_ORIGINS: 'http://localhost:5173,https://app.queuewise.local',
};

describe('readEnv', () => {
  it('parses a valid configuration and applies defaults', () => {
    const config = readEnv({
      MONGODB_URI: 'mongodb+srv://cluster.example.net/queuewise',
      JWT_SECRET: VALID_ENV.JWT_SECRET,
      ALLOWED_ORIGINS: 'http://localhost:5173',
    });

    assert.equal(config.NODE_ENV, 'development');
    assert.equal(config.PORT, 5000);
    assert.equal(config.MONGODB_URI, 'mongodb+srv://cluster.example.net/queuewise');
    assert.equal(config.JWT_SECRET, VALID_ENV.JWT_SECRET);
    assert.deepEqual(config.ALLOWED_ORIGINS, ['http://localhost:5173']);
  });

  it('throws when required variables are missing', () => {
    assert.throws(() => readEnv({}), /Invalid environment configuration/);
  });

  it('rejects invalid NODE_ENV values', () => {
    assert.throws(
      () => readEnv({ ...VALID_ENV, NODE_ENV: 'staging' }),
      /NODE_ENV/
    );
  });

  it('rejects invalid PORT values', () => {
    for (const badPort of ['0', '65536', '-1', '5000.5', 'abc']) {
      assert.throws(
        () => readEnv({ ...VALID_ENV, PORT: badPort }),
        /PORT/
      );
    }
  });

  it('rejects invalid, bare protocol, or whitespace-containing MONGODB_URI values', () => {
    const invalidUris = [
      'postgres://localhost:5432/db',
      'mongodb://',
      'mongodb+srv://',
      ' mongodb://localhost:27017/queuewise',
      'mongodb://localhost:27017/queuewise ',
      'mongodb://localhost:27017/queue wise',
    ];

    for (const badUri of invalidUris) {
      assert.throws(
        () => readEnv({ ...VALID_ENV, MONGODB_URI: badUri }),
        /MONGODB_URI/
      );
    }
  });

  it('rejects weak JWT_SECRET values under 32 UTF-8 bytes or with surrounding whitespace', () => {
    const shortSecret = 'too-short-secret';
    assert.throws(
      () => readEnv({ ...VALID_ENV, JWT_SECRET: shortSecret }),
      (err) => {
        assert.match(err.message, /JWT_SECRET/);
        assert.equal(err.message.includes(shortSecret), false);
        return true;
      }
    );

    const paddedSecret = ` ${'a'.repeat(32)} `;
    assert.throws(
      () => readEnv({ ...VALID_ENV, JWT_SECRET: paddedSecret }),
      (err) => {
        assert.match(err.message, /JWT_SECRET/);
        assert.equal(err.message.includes(paddedSecret), false);
        return true;
      }
    );
  });

  it('rejects wildcard, null, malformed origins, and origins with paths', () => {
    const invalidOrigins = [
      '*',
      'https://*.example.com',
      'null',
      'not-a-url',
      'https://example.com/api',
      'https://example.com/',
      'ftp://example.com',
      'https://example.com, ',
    ];

    for (const badOrigin of invalidOrigins) {
      assert.throws(
        () => readEnv({ ...VALID_ENV, ALLOWED_ORIGINS: badOrigin }),
        /ALLOWED_ORIGINS/
      );
    }
  });

  it('requires HTTPS origins in production', () => {
    assert.throws(
      () =>
        readEnv({
          ...VALID_ENV,
          NODE_ENV: 'production',
          ALLOWED_ORIGINS: 'http://localhost:5173',
        }),
      /HTTPS/
    );

    const prodConfig = readEnv({
      ...VALID_ENV,
      NODE_ENV: 'production',
      ALLOWED_ORIGINS: 'https://app.queuewise.com',
    });
    assert.equal(prodConfig.NODE_ENV, 'production');
    assert.deepEqual(prodConfig.ALLOWED_ORIGINS, ['https://app.queuewise.com']);
  });
});
