(async () => {
  'use strict';

  const gate = document.getElementById('atelier-auth-gate');
  const appShell = document.getElementById('atelier-app-shell');
  const form = document.getElementById('auth-form');
  const recoveryForm = document.getElementById('auth-recovery-form');
  const emailInput = document.getElementById('auth-email');
  const passwordInput = document.getElementById('auth-password');
  const submitButton = document.getElementById('auth-submit');
  const toggleButton = document.getElementById('auth-toggle');
  const forgotButton = document.getElementById('auth-forgot');
  const message = document.getElementById('auth-message');
  const title = document.getElementById('auth-title');
  const subtitle = document.getElementById('auth-subtitle');
  const switchLabel = document.getElementById('auth-switch-label');
  const userEmail = document.getElementById('atelier-user-email');
  const signoutButton = document.getElementById('atelier-signout');

  let mode = 'signin';
  let busy = false;
  let appScriptPromise = null;
  let recoveryMode = false;

  function setMessage(text, kind = 'info') {
    message.textContent = text;
    message.dataset.kind = kind;
    message.hidden = !text;
  }

  function setBusy(value) {
    busy = value;
    submitButton.disabled = value;
    toggleButton.disabled = value;
    forgotButton.disabled = value;
    submitButton.textContent = value ? 'Veuillez patienter…' :
      (mode === 'signup' ? 'Créer mon compte →' : 'Se connecter →');
  }

  function showGate() {
    appShell.hidden = true;
    gate.hidden = false;
    recoveryMode = false;
    recoveryForm.hidden = true;
    form.hidden = false;
    updateModeUI();
  }

  function updateModeUI() {
    const isSignup = mode === 'signup';
    document.getElementById('auth-kicker').textContent = isSignup ? 'REJOINDRE L’ATELIER' : 'BIENVENUE DANS L’ATELIER';
    title.textContent = isSignup ? 'Créer mon compte' : 'Connexion';
    subtitle.textContent = isSignup
      ? 'Créez votre espace personnel pour retrouver vos entraînements.'
      : 'Connectez-vous pour retrouver votre espace personnel.';
    submitButton.textContent = isSignup ? 'Créer mon compte →' : 'Se connecter →';
    passwordInput.autocomplete = isSignup ? 'new-password' : 'current-password';
    forgotButton.hidden = isSignup;
    switchLabel.textContent = isSignup ? 'Vous avez déjà un compte ?' : 'Vous n’avez pas encore de compte ?';
    toggleButton.textContent = isSignup ? 'Se connecter' : 'Créer un compte';
  }

  function loadPortfolioApp() {
    if (appScriptPromise) return appScriptPromise;
    appScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'js/app.js';
      script.async = true;
      script.onload = resolve;
      script.onerror = () => reject(new Error('Impossible de charger l’interface de l’Atelier.'));
      document.body.appendChild(script);
    });
    return appScriptPromise;
  }

  let openingUserId=null;
  let openingPromise=null;
  let openedUserId=null;
  let activeUserId=null;

  async function showApp(session) {
    if(!session||!session.user){showGate();return;}
    const authenticatedUserId=session.user.id;
    // app.js keeps the active portfolio in memory; never reuse that runtime for another account.
    // Reloading also cancels an in-flight initialization before another user can enter the app.
    if(activeUserId&&activeUserId!==authenticatedUserId) {
      window.location.reload();
      return;
    }
    activeUserId=authenticatedUserId;
    if(openedUserId===authenticatedUserId&&appScriptPromise)return;
    if(openingPromise&&openingUserId===authenticatedUserId)return openingPromise;
    openingUserId=authenticatedUserId;
    openingPromise=(async()=>{
      gate.hidden=false;
      appShell.hidden=true;
      setMessage('Préparation de votre espace et récupération de votre portefeuille…','info');
      try {
        const localStore=window.AtlasPortfolioStore;
        const cloudStore=window.AtlasCloudPortfolioStore;
        if(!localStore||!cloudStore)throw new Error('Le service de sauvegarde Atelier ne peut pas être chargé. Rechargez la page.');
        localStore.setUser(authenticatedUserId);
        const sync=await cloudStore.initialize(client,authenticatedUserId);
        window.AtlasInitialPortfolio=sync.portfolio;
        userEmail.textContent=session.user.email||'Compte connecté';
        await loadPortfolioApp();
        gate.hidden=true;
        appShell.hidden=false;
        openedUserId=authenticatedUserId;
      } catch(error) {
        gate.hidden=false;
        appShell.hidden=true;
        setMessage(error.message||'Impossible de préparer votre espace Atelier.','error');
      } finally { openingPromise=null;openingUserId=null; }
    })();
    return openingPromise;
  }

  function authErrorMessage(error) {
    const raw = String(error && error.message || '').toLowerCase();
    if (raw.includes('invalid login credentials')) return 'Adresse e-mail ou mot de passe incorrect.';
    if (raw.includes('user already registered')) return 'Un compte existe déjà avec cette adresse e-mail. Essayez de vous connecter.';
    if (raw.includes('email not confirmed')) return 'Votre adresse e-mail n’est pas encore confirmée. Consultez votre boîte de réception.';
    if (raw.includes('password should be at least')) return 'Choisissez un mot de passe plus long.';
    if (raw.includes('rate limit')) return 'Trop de tentatives. Patientez un peu avant de réessayer.';
    return 'La demande n’a pas abouti. Vérifiez les informations saisies et réessayez.';
  }

  function getRedirectUrl() {
    return window.location.origin + window.location.pathname;
  }

  function showRecovery() {
    recoveryMode = true;
    gate.hidden = false;
    appShell.hidden = true;
    form.hidden = true;
    recoveryForm.hidden = false;
    title.textContent = 'Nouveau mot de passe';
    subtitle.textContent = 'Choisissez un nouveau mot de passe pour votre compte.';
    document.getElementById('auth-kicker').textContent = 'SÉCURISATION DU COMPTE';
    switchLabel.textContent = 'Vous avez retrouvé votre compte ?';
    toggleButton.textContent = 'Retour à la connexion';
    forgotButton.hidden = true;
    setMessage('Le lien de récupération est valide. Définissez votre nouveau mot de passe.', 'info');
  }

  let config;
  try {
    if (!window.ATLAS_SUPABASE_CONFIG_READY) {
      throw new Error('Supabase configuration loader is unavailable.');
    }
    config = await window.ATLAS_SUPABASE_CONFIG_READY;
  } catch (error) {
    gate.hidden = false;
    appShell.hidden = true;
    setMessage('Le service de connexion est temporairement indisponible. Réessayez plus tard.', 'error');
    console.error('Unable to load the Atelier Supabase configuration.', error);
    return;
  }

  const sdk = window.supabase;
  if (!config || !config.url || !config.publishableKey || !sdk || typeof sdk.createClient !== 'function') {
    gate.hidden = false;
    appShell.hidden = true;
    setMessage('Le service de connexion ne peut pas être chargé. Vérifiez votre connexion puis rechargez la page.', 'error');
    return;
  }

  const client = sdk.createClient(config.url, config.publishableKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true
    }
  });
  window.AtlasSupabaseClient = client;

  toggleButton.addEventListener('click', () => {
    if (recoveryMode) {
      mode = 'signin';
      recoveryMode = false;
      recoveryForm.hidden = true;
      form.hidden = false;
    } else {
      mode = mode === 'signin' ? 'signup' : 'signin';
    }
    setMessage('');
    updateModeUI();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (!email || !password) {
      setMessage('Renseignez votre adresse e-mail et votre mot de passe.', 'error');
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setMessage('Le mot de passe doit contenir au moins 8 caractères.', 'error');
      return;
    }

    setBusy(true);
    setMessage('');
    try {
      if (mode === 'signup') {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: getRedirectUrl() }
        });
        if (error) throw error;
        if (data.session) {
          await showApp(data.session);
        } else {
          setMessage('Votre demande a été enregistrée. Consultez votre boîte e-mail pour confirmer votre adresse avant de vous connecter.', 'success');
        }
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await showApp(data.session);
      }
    } catch (error) {
      setMessage(authErrorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  });

  forgotButton.addEventListener('click', async () => {
    if (busy) return;
    const email = emailInput.value.trim();
    if (!email) {
      setMessage('Saisissez votre adresse e-mail avant de demander un lien de récupération.', 'error');
      emailInput.focus();
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: getRedirectUrl()
      });
      if (error) throw error;
      setMessage('Si un compte correspond à cette adresse, un e-mail de récupération va être envoyé.', 'success');
    } catch (error) {
      setMessage(authErrorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  });

  recoveryForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    const newPassword = document.getElementById('auth-new-password').value;
    const confirmation = document.getElementById('auth-confirm-password').value;
    if (newPassword.length < 8) {
      setMessage('Le nouveau mot de passe doit contenir au moins 8 caractères.', 'error');
      return;
    }
    if (newPassword !== confirmation) {
      setMessage('Les deux mots de passe ne correspondent pas.', 'error');
      return;
    }
    setBusy(true);
    try {
      const { error } = await client.auth.updateUser({ password: newPassword });
      if (error) throw error;
      await client.auth.signOut();
      mode = 'signin';
      recoveryMode = false;
      recoveryForm.hidden = true;
      form.hidden = false;
      updateModeUI();
      setMessage('Mot de passe modifié. Vous pouvez maintenant vous connecter.', 'success');
    } catch (error) {
      setMessage(authErrorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  });

  signoutButton.addEventListener('click', async () => {
    if (busy) return;
    signoutButton.disabled = true;
    signoutButton.textContent = 'Déconnexion…';
    try {
      const { error } = await client.auth.signOut();
      if (error) throw error;
      window.location.reload();
    } catch {
      signoutButton.disabled = false;
      signoutButton.textContent = 'Déconnexion';
      setMessage('La déconnexion n’a pas abouti. Réessayez.', 'error');
    }
  });

  const { data: authListener } = client.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      showRecovery();
      return;
    }
    if (session) {
      void showApp(session);
    } else if (event === 'SIGNED_OUT') {
      // Clear the in-memory app runtime and account-scoped stores before another login.
      window.location.reload();
    }
  });

  window.addEventListener('pagehide', () => authListener.subscription.unsubscribe(), { once: true });

  client.auth.getSession().then(({ data, error }) => {
    if (error) {
      showGate();
      setMessage('La session ne peut pas être vérifiée. Rechargez la page ou reconnectez-vous.', 'error');
      return;
    }
    if (data.session) {
      void showApp(data.session);
    } else {
      showGate();
    }
  }).catch(() => {
    showGate();
    setMessage('Impossible de vérifier la session. Vérifiez votre connexion puis réessayez.', 'error');
  });

  updateModeUI();
})();
