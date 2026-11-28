/* Loads only the public Supabase configuration for the active Vercel environment.
   The server endpoint never returns a secret or service_role key. */
(() => {
  'use strict';

  window.ATLAS_SUPABASE_CONFIG_READY = fetch('/api/atelier-config', {
    method: 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { Accept: 'application/json' }
  }).then(async (response) => {
    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error('La configuration du service de connexion est illisible.');
    }

    if (!response.ok) {
      throw new Error('La configuration Supabase de cet environnement est indisponible.');
    }

    if (
      !payload ||
      typeof payload.url !== 'string' ||
      typeof payload.publishableKey !== 'string'
    ) {
      throw new Error('La configuration Supabase reçue est invalide.');
    }

    let projectUrl;
    try {
      projectUrl = new URL(payload.url);
    } catch {
      throw new Error('L’URL Supabase reçue est invalide.');
    }

    if (
      projectUrl.protocol !== 'https:' ||
      !projectUrl.hostname.endsWith('.supabase.co') ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(payload.publishableKey)
    ) {
      throw new Error('La configuration Supabase reçue n’est pas autorisée.');
    }

    window.ATLAS_SUPABASE_CONFIG = Object.freeze({
      url: projectUrl.origin,
      publishableKey: payload.publishableKey
    });

    return window.ATLAS_SUPABASE_CONFIG;
  });
})();
