'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const route=require('../../api/atelier-config.js');

function validEnv(overrides={}) {
  return {
    VERCEL_ENV:'preview',
    ATLAS_SUPABASE_ENV:'development',
    ATLAS_SUPABASE_URL:'https://clddyqyewsimspmizlnc.supabase.co',
    ATLAS_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_public_test_key_123',
    SUPABASE_SERVICE_ROLE_KEY:'server_secret_must_never_be_returned',
    SUPABASE_SECRET_KEYS:'{"default":"sb_secret_must_never_be_returned"}',
    ...overrides
  };
}

function mockResponse() {
  return {
    headers:{},
    statusCode:0,
    body:null,
    setHeader(name,value){this.headers[name]=value;return this;},
    status(code){this.statusCode=code;return this;},
    json(value){this.body=value;return this;}
  };
}

test('public Supabase config returns only the URL and publishable key for Preview DEV',()=>{
  const config=route.getPublicSupabaseConfig(validEnv());
  assert.deepEqual(Object.keys(config).sort(),['publishableKey','url']);
  assert.equal(config.url,'https://clddyqyewsimspmizlnc.supabase.co');
  assert.equal(config.publishableKey,'sb_publishable_public_test_key_123');
  assert.equal(JSON.stringify(config).includes('server_secret'),false);
  assert.equal(JSON.stringify(config).includes('sb_secret_'),false);
});

test('public Supabase config accepts Production only with Production environment marker',()=>{
  const config=route.getPublicSupabaseConfig(validEnv({
    VERCEL_ENV:'production',
    ATLAS_SUPABASE_ENV:'production',
    ATLAS_SUPABASE_URL:'https://ymouldtdcifoojhgjcox.supabase.co'
  }));
  assert.equal(config.url,'https://ymouldtdcifoojhgjcox.supabase.co');
});

test('refuses any mismatch between deployment environment and configured Supabase environment',()=>{
  assert.throws(()=>route.getPublicSupabaseConfig(validEnv({
    VERCEL_ENV:'production',
    ATLAS_SUPABASE_ENV:'development'
  })),/does not match/);
  assert.throws(()=>route.getPublicSupabaseConfig(validEnv({
    VERCEL_ENV:'preview',
    ATLAS_SUPABASE_ENV:'production'
  })),/does not match/);
});

test('refuses Preview pointing to Atlas Production or Production pointing to Atlas DEV',()=>{
  assert.throws(()=>route.getPublicSupabaseConfig(validEnv({
    ATLAS_SUPABASE_URL:'https://ymouldtdcifoojhgjcox.supabase.co'
  })),/does not match the deployment environment/);
  assert.throws(()=>route.getPublicSupabaseConfig(validEnv({
    VERCEL_ENV:'production',
    ATLAS_SUPABASE_ENV:'production',
    ATLAS_SUPABASE_URL:'https://clddyqyewsimspmizlnc.supabase.co'
  })),/does not match the deployment environment/);
});

test('rejects non-project URLs, credentials, paths, query strings and non-HTTPS endpoints',()=>{
  for(const url of [
    'http://atelier-atlas-dev.supabase.co',
    'https://user:password@atelier-atlas-dev.supabase.co',
    'https://atelier-atlas-dev.supabase.co/rest/v1',
    'https://atelier-atlas-dev.supabase.co?apikey=secret',
    'https://atelier-atlas-dev.supabase.co.evil.example',
    'https://evil.example/atelier-atlas-dev.supabase.co'
  ]) {
    assert.throws(()=>route.getPublicSupabaseConfig(validEnv({ATLAS_SUPABASE_URL:url})),undefined,url);
  }
});

test('rejects service-role, secret and legacy anonymous keys for browser exposure',()=>{
  for(const key of [
    'sb_secret_do_not_expose',
    'service_role_secret',
    'eyJhbGciOiJIUzI1NiJ9.legacy_anon_key',
    'invalid-key'
  ]) {
    assert.throws(()=>route.getPublicSupabaseConfig(validEnv({ATLAS_SUPABASE_PUBLISHABLE_KEY:key})),/Publishable/);
  }
});

test('GET handler sends no-store headers and only the validated public fields',()=>{
  const previous=process.env;
  const env=validEnv();
  process.env={...previous,...env};
  try {
    const req={method:'GET'};
    const res=mockResponse();
    route(req,res);
    assert.equal(res.statusCode,200);
    assert.equal(res.headers['Cache-Control'],'no-store, max-age=0');
    assert.equal(res.headers['X-Content-Type-Options'],'nosniff');
    assert.deepEqual(Object.keys(res.body).sort(),['publishableKey','url']);
    assert.equal(JSON.stringify(res.body).includes('server_secret'),false);
  } finally {
    process.env=previous;
  }
});

test('non-GET requests are rejected and advertise GET only',()=>{
  const res=mockResponse();
  route({method:'POST'},res);
  assert.equal(res.statusCode,405);
  assert.equal(res.headers.Allow,'GET');
  assert.deepEqual(res.body,{error:'method_not_allowed'});
});

test('configuration failures return a generic 503 without leaking environment values',()=>{
  const previous=process.env;
  process.env={...previous,...validEnv({
    ATLAS_SUPABASE_ENV:'production',
    SUPABASE_SERVICE_ROLE_KEY:'top-secret-never-return-this'
  })};
  try {
    const res=mockResponse();
    route({method:'GET'},res);
    assert.equal(res.statusCode,503);
    assert.deepEqual(res.body,{error:'supabase_configuration_unavailable'});
    assert.equal(JSON.stringify(res.body).includes('top-secret'),false);
  } finally {
    process.env=previous;
  }
});
