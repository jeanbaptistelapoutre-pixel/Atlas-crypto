'use strict';

const URL_ENV = 'ATLAS_SUPABASE_URL';
const KEY_ENV = 'ATLAS_SUPABASE_PUBLISHABLE_KEY';
const ENVIRONMENT_ENV = 'ATLAS_SUPABASE_ENV';

function expectedSupabaseEnvironment(env) {
  if (env.VERCEL_ENV === 'production') return 'production';
  if (env.VERCEL_ENV === 'preview' || env.VERCEL_ENV === 'development') return 'development';
  return env.NODE_ENV === 'production' ? 'production' : 'development';
}

function getPublicSupabaseConfig(env = process.env) {
  const expectedEnvironment = expectedSupabaseEnvironment(env);
  const configuredEnvironment = String(env[ENVIRONMENT_ENV] || '').trim();

  if (configuredEnvironment !== expectedEnvironment) {
    throw new Error('Supabase environment does not match the deployment environment.');
  }

  const rawUrl = String(env[URL_ENV] || '').trim();
  const publishableKey = String(env[KEY_ENV] || '').trim();

  if (!rawUrl || !publishableKey) {
    throw new Error('Supabase public environment variables are missing.');
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    throw new Error('Supabase URL is invalid.');
  }

  if (
    parsedUrl.protocol !== 'https:' ||
    !parsedUrl.hostname.endsWith('.supabase.co') ||
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.pathname !== '/' ||
    parsedUrl.search ||
    parsedUrl.hash
  ) {
    throw new Error('Supabase URL is not an allowed project URL.');
  }

  // This project intentionally uses one DEV Supabase project for every
  // Preview and one separate PROD project. A deployment marker alone is not
  // sufficient protection against a wrongly copied URL environment variable.
  const expectedProjectRef = expectedEnvironment === 'production'
    ? 'ymouldtdcifoojhgjcox'
    : 'clddyqyewsimspmizlnc';
  if (parsedUrl.hostname !== expectedProjectRef + '.supabase.co') {
    throw new Error('Supabase project does not match the deployment environment.');
  }

  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey)) {
    throw new Error('Only a Supabase Publishable key can be exposed to the browser.');
  }

  return Object.freeze({
    url: parsedUrl.origin,
    publishableKey
  });
}

function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (!req || req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  try {
    return res.status(200).json(getPublicSupabaseConfig());
  } catch {
    return res.status(503).json({ error: 'supabase_configuration_unavailable' });
  }
}

module.exports = handler;
module.exports.getPublicSupabaseConfig = getPublicSupabaseConfig;
