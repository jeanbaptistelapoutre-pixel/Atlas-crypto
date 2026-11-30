(() => {
  'use strict';
  const PORTFOLIO_KEY='spot-main';
  let client=null,userId=null,version=0,updatedAt=null,ready=false,queue=Promise.resolve(),initializing=null,lastLocalCopyWarning=null;

  function friendlyError(error) {
    const raw=String(error?.message||error?.details||'');
    if(error instanceof Error&&/^(Ce portefeuille|La sauvegarde en ligne|Votre session|La synchronisation)/.test(raw))return error;
    const code=String(error?.code||'');
    if(code==='40001'||raw.toLowerCase().includes('portfolio_version_conflict')) {
      return new Error('Ce portefeuille a été modifié depuis un autre appareil ou onglet. Rechargez la page pour récupérer la version en ligne avant de continuer.');
    }
    if(raw.toLowerCase().includes('function')&&raw.toLowerCase().includes('does not exist')) {
      return new Error('La sauvegarde en ligne n’est pas encore installée dans Supabase. Exécutez la nouvelle migration SQL fournie par Atlas, puis rechargez cette page.');
    }
    if(raw.toLowerCase().includes('jwt')||raw.toLowerCase().includes('not authenticated')) {
      return new Error('Votre session a expiré. Reconnectez-vous pour synchroniser le portefeuille.');
    }
    return new Error('La synchronisation avec votre compte Atelier a échoué. Votre portefeuille en ligne n’a pas été remplacé. Réessayez après vérification de votre connexion.');
  }
  function validateRemoteRecord(record) {
    if(!record||typeof record!=='object'||!record.payload)throw new Error('La sauvegarde en ligne reçue est incomplète.');
    const parsed=window.AtlasPortfolioStore.parseBackup(JSON.stringify(record.payload));
    const remoteVersion=Number(record.version);
    if(!Number.isSafeInteger(remoteVersion)||remoteVersion<1)throw new Error('La version de la sauvegarde en ligne est invalide.');
    return {portfolio:parsed,version:remoteVersion,updatedAt:record.updated_at||null};
  }
  function enqueue(operation) {
    const task=queue.then(operation,operation);
    queue=task.catch(()=>undefined);
    return task;
  }
  async function rpc(name,args) {
    const {data,error}=await client.rpc(name,args);
    if(error)throw friendlyError(error);
    return data;
  }
  async function writePortfolio(portfolio) {
    const data=await rpc('save_my_portfolio',{
      p_payload:portfolio,p_expected_version:version,p_portfolio_key:PORTFOLIO_KEY
    });
    const nextVersion=Number(data?.version);
    if(!Number.isSafeInteger(nextVersion)||nextVersion<1)throw new Error('La base de données n’a pas confirmé la nouvelle version du portefeuille.');
    version=nextVersion;
    updatedAt=data.updated_at||null;
    lastLocalCopyWarning=null;
    try { window.AtlasPortfolioStore.save(portfolio); }
    catch(error) { lastLocalCopyWarning=error.message; }
    return {version,updatedAt,localSaved:!lastLocalCopyWarning,localWarning:lastLocalCopyWarning};
  }
  async function initialize(supabaseClient,authenticatedUserId) {
    if(ready&&userId===authenticatedUserId)return {
      portfolio:window.AtlasInitialPortfolio??window.AtlasPortfolioStore.load(),
      source:'already-loaded',version,updatedAt
    };
    if(initializing&&userId===authenticatedUserId)return initializing;
    if(typeof authenticatedUserId!=='string'||!authenticatedUserId)throw new Error('Impossible d’identifier votre compte Atelier.');
    userId=authenticatedUserId;
    client=supabaseClient;
    ready=false;
    initializing=(async()=>{
      try {
        window.AtlasPortfolioStore.setUser(userId);
        const record=await rpc('get_my_portfolio',{p_portfolio_key:PORTFOLIO_KEY});
        if(record) {
          const remote=validateRemoteRecord(record);
          version=remote.version;
          updatedAt=remote.updatedAt;
          lastLocalCopyWarning=null;
          try { window.AtlasPortfolioStore.save(remote.portfolio); }
          catch(error) { lastLocalCopyWarning=error.message; }
          ready=true;
          return {portfolio:remote.portfolio,source:'cloud',version,updatedAt,localSaved:!lastLocalCopyWarning};
        }
        version=0;
        updatedAt=null;
        const localPortfolio=window.AtlasPortfolioStore.load();
        const localIssue=window.AtlasPortfolioStore.getLoadIssue();
        if(localPortfolio) {
          const saved=await writePortfolio(localPortfolio);
          ready=true;
          return {portfolio:localPortfolio,source:'local-migrated',version:saved.version,updatedAt:saved.updatedAt,localSaved:saved.localSaved};
        }
        if(localIssue)lastLocalCopyWarning=localIssue;
        ready=true;
        return {portfolio:null,source:'empty',version:0,updatedAt:null,localSaved:!localIssue};
      } catch(error) {
        ready=false;
        const message=String(error?.message||'');
        if(message.startsWith('Le stockage local')||message.startsWith('Identifiant de compte'))throw error;
        throw friendlyError(error);
      } finally { initializing=null; }
    })();
    return initializing;
  }
  function save(portfolio) {
    if(!ready||!client||!userId)return Promise.reject(new Error('La synchronisation du portefeuille n’est pas prête. Rechargez la page et reconnectez-vous.'));
    try { window.AtlasPortfolioStore.parseBackup(JSON.stringify(portfolio)); }
    catch(error) { return Promise.reject(error); }
    return enqueue(()=>writePortfolio(portfolio));
  }
  function remove() {
    if(!ready||!client||!userId)return Promise.reject(new Error('La synchronisation du portefeuille n’est pas prête. Rechargez la page et reconnectez-vous.'));
    return enqueue(async()=>{
      if(version>0)await rpc('delete_my_portfolio',{p_expected_version:version,p_portfolio_key:PORTFOLIO_KEY});
      version=0;updatedAt=null;
      try {
        window.AtlasPortfolioStore.clear();
        lastLocalCopyWarning=null;
      } catch(error) {
        // Cloud deletion is already committed. A failed best-effort local
        // cleanup must not make the user believe the cloud portfolio remains.
        lastLocalCopyWarning=error instanceof Error
          ? error.message
          : "La copie locale de secours n’a pas pu être supprimée.";
      }
      return {
        deleted:true,
        localCleared:!lastLocalCopyWarning,
        localWarning:lastLocalCopyWarning
      };
    });
  }
  window.AtlasCloudPortfolioStore={
    initialize,save,remove,isReady:()=>ready,
    getState:()=>({userId,version,updatedAt,localCopyWarning:lastLocalCopyWarning})
  };
})();
