'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const atelierConfigHandler = require('../../api/atelier-config.js');

const DEV_ENV = Object.freeze({
  VERCEL_ENV: 'preview',
  ATLAS_SUPABASE_ENV: 'development',
  ATLAS_SUPABASE_URL: 'https://clddyqyewsimspmizlnc.supabase.co',
  ATLAS_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_dev_test_key'
});

function createResponse() {
  return {
    statusCode: 200,
    headers: {},
    payload: null,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
      return this;
    }
  };
}

test('Preview configuration accepts the development project and returns only public fields', () => {
  const config = atelierConfigHandler.getPublicSupabaseConfig(DEV_ENV);

  assert.deepEqual(config, {
    url: 'https://clddyqyewsimspmizlnc.supabase.co',
    publishableKey: 'sb_publishable_dev_test_key'
  });
  assert.deepEqual(Object.keys(config).sort(), ['publishableKey', 'url']);
});

test('Production configuration accepts a separate production project', () => {
  const config = atelierConfigHandler.getPublicSupabaseConfig({
    VERCEL_ENV: 'production',
    ATLAS_SUPABASE_ENV: 'production',
    ATLAS_SUPABASE_URL: 'https://ymouldtdcifoojhgjcox.supabase.co',
    ATLAS_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_prod_test_key'
  });

  assert.equal(config.url, 'https://ymouldtdcifoojhgjcox.supabase.co');
  assert.equal(config.publishableKey, 'sb_publishable_prod_test_key');
});

test('Preview refuses a production Supabase environment marker', () => {
  assert.throws(
    () => atelierConfigHandler.getPublicSupabaseConfig({
      ...DEV_ENV,
      ATLAS_SUPABASE_ENV: 'production'
    }),
    /does not match/
  );
});

test('Production refuses a development Supabase environment marker', () => {
  assert.throws(
    () => atelierConfigHandler.getPublicSupabaseConfig({
      ...DEV_ENV,
      VERCEL_ENV: 'production'
    }),
    /does not match/
  );
});

test('Missing environment variables fail closed', () => {
  assert.throws(
    () => atelierConfigHandler.getPublicSupabaseConfig({
      VERCEL_ENV: 'production',
      ATLAS_SUPABASE_ENV: 'production'
    }),
    /missing/
  );
});

test('Secret keys and non-HTTPS or non-Supabase URLs are rejected', () => {
  assert.throws(
    () => atelierConfigHandler.getPublicSupabaseConfig({
      ...DEV_ENV,
      ATLAS_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_do_not_expose'
    }),
    /Publishable/
  );
  assert.throws(
    () => atelierConfigHandler.getPublicSupabaseConfig({
      ...DEV_ENV,
      ATLAS_SUPABASE_URL: 'http://localhost:54321'
    }),
    /allowed project URL/
  );
});

test('The HTTP handler exposes a cache-disabled public config only on GET', () => {
  const response = createResponse();
  const previousEnv = {
    VERCEL_ENV: process.env.VERCEL_ENV,
    ATLAS_SUPABASE_ENV: process.env.ATLAS_SUPABASE_ENV,
    ATLAS_SUPABASE_URL: process.env.ATLAS_SUPABASE_URL,
    ATLAS_SUPABASE_PUBLISHABLE_KEY: process.env.ATLAS_SUPABASE_PUBLISHABLE_KEY
  };

  Object.assign(process.env, DEV_ENV);
  try {
    atelierConfigHandler({ method: 'GET' }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers['Cache-Control'], 'no-store, max-age=0');
    assert.equal(response.headers['X-Content-Type-Options'], 'nosniff');
    assert.deepEqual(Object.keys(response.payload).sort(), ['publishableKey', 'url']);
  } finally {
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }

  const wrongMethodResponse = createResponse();
  atelierConfigHandler({ method: 'POST' }, wrongMethodResponse);
  assert.equal(wrongMethodResponse.statusCode, 405);
  assert.deepEqual(wrongMethodResponse.payload, { error: 'method_not_allowed' });
});

test('The HTTP handler does not reveal details when production configuration is missing', () => {
  const response = createResponse();
  const previousEnv = {
    VERCEL_ENV: process.env.VERCEL_ENV,
    ATLAS_SUPABASE_ENV: process.env.ATLAS_SUPABASE_ENV,
    ATLAS_SUPABASE_URL: process.env.ATLAS_SUPABASE_URL,
    ATLAS_SUPABASE_PUBLISHABLE_KEY: process.env.ATLAS_SUPABASE_PUBLISHABLE_KEY
  };

  process.env.VERCEL_ENV = 'production';
  process.env.ATLAS_SUPABASE_ENV = 'production';
  delete process.env.ATLAS_SUPABASE_URL;
  delete process.env.ATLAS_SUPABASE_PUBLISHABLE_KEY;

  try {
    atelierConfigHandler({ method: 'GET' }, response);
    assert.equal(response.statusCode, 503);
    assert.deepEqual(response.payload, { error: 'supabase_configuration_unavailable' });
  } finally {
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
