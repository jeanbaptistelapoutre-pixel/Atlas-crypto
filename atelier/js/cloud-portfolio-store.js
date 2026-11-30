(() => {
  'use strict';
  const PORTFOLIO_KEY='spot-main';
  let activeSession=null;

  function friendlyError(error) {
    const raw=String(error?.message||error?.details||'');
    if(error instanceof Error&&/^(Ce portefeuille|La sauvegarde en ligne|Votre session|La synchronisation|La session du compte)/.test(raw))return error;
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

  function createSession(supabaseClient,authenticatedUserId) {
    return {
      client:supabaseClient,
      userId:authenticatedUserId,
      version:0,
      updatedAt:null,
      ready:false,
      queue:Promise.resolve(),
      initializing:null,
      localCopyWarning:null
    };
  }

  function isActive(session) {
    return activeSession===session;
  }

  function ensureActive(session) {
    if(!isActive(session)) {
      throw new Error('La session du compte a changé pendant la synchronisation. Aucune copie locale du compte précédent n’a été appliquée au compte actuel. Rechargez la page.');
    }
  }

  function enqueue(session,operation) {
    const task=session.queue.then(operation,operation);
    session.queue=task.catch(()=>undefined);
    return task;
  }

  function validateRemoteRecord(record) {
    if(!record||typeof record!=='object'||!record.payload)throw new Error('La sauvegarde en ligne reçue est incomplète.');
    const parsed=window.AtlasPortfolioStore.parseBackup(JSON.stringify(record.payload));
    const remoteVersion=Number(record.version);
    if(!Number.isSafeInteger(remoteVersion)||remoteVersion<1)throw new Error('La version de la sauvegarde en ligne est invalide.');
    return {portfolio:parsed,version:remoteVersion,updatedAt:record.updated_at||null};
  }

  function validateRemoteDeletion(record) {
    if(!record||record.deleted!==true)throw new Error('Le marqueur de suppression du portefeuille est invalide.');
    const remoteVersion=Number(record.version);
    if(!Number.isSafeInteger(remoteVersion)||remoteVersion<1)throw new Error('La version du marqueur de suppression est invalide.');
    return {version:remoteVersion,updatedAt:record.updated_at||null};
  }

  async function rpc(session,name,args) {
    ensureActive(session);
    if(!session.client||!session.userId)throw new Error('Votre session Atelier n’est pas prête.');
    const {data,error}=await session.client.rpc(name,args);
    if(error)throw friendlyError(error);
    return data;
  }

  async function writePortfolio(session,portfolio) {
    ensureActive(session);
    const data=await rpc(session,'save_my_portfolio',{
      p_payload:portfolio,
      p_expected_version:session.version,
      p_portfolio_key:PORTFOLIO_KEY
    });
    const nextVersion=Number(data?.version);
    if(!Number.isSafeInteger(nextVersion)||nextVersion<1) {
      throw new Error('La base de données n’a pas confirmé la nouvelle version du portefeuille.');
    }
    session.version=nextVersion;
    session.updatedAt=data.updated_at||null;
    if(isActive(session)) {
      window.AtlasInitialPortfolio=portfolio;
      try {
        window.AtlasPortfolioStore.save(portfolio);
        session.localCopyWarning=null;
      } catch(error) {
        session.localCopyWarning=error instanceof Error?error.message:'La copie locale de secours n’a pas pu être enregistrée.';
      }
    } else {
      // The cloud request used the original authenticated client, but a switched
      // account must never receive the previous account's local recovery copy.
      session.localCopyWarning='La session du compte a changé ; la copie locale n’a pas été modifiée.';
    }
    return {
      version:session.version,
      updatedAt:session.updatedAt,
      localSaved:!session.localCopyWarning,
      localWarning:session.localCopyWarning
    };
  }

  async function initialize(supabaseClient,authenticatedUserId) {
    if(typeof authenticatedUserId!=='string'||!authenticatedUserId) {
      throw new Error('Impossible d’identifier votre compte Atelier.');
    }
    if(activeSession&&activeSession.userId===authenticatedUserId&&activeSession.client===supabaseClient) {
      if(activeSession.ready) {
        return {
          portfolio:Object.prototype.hasOwnProperty.call(window,'AtlasInitialPortfolio')
            ?window.AtlasInitialPortfolio
            :window.AtlasPortfolioStore.load(),
          source:'already-loaded',
          version:activeSession.version,
          updatedAt:activeSession.updatedAt
        };
      }
      if(activeSession.initializing)return activeSession.initializing;
    }

    const session=createSession(supabaseClient,authenticatedUserId);
    activeSession=session;
    try {
      window.AtlasPortfolioStore.setUser(authenticatedUserId);
    } catch(error) {
      session.ready=false;
      throw error;
    }

    session.initializing=(async()=>{
      try {
        ensureActive(session);
        const record=await rpc(session,'get_my_portfolio',{p_portfolio_key:PORTFOLIO_KEY});
        ensureActive(session);
        if(record) {
          if(record.deleted===true) {
            const deleted=validateRemoteDeletion(record);
            ensureActive(session);
            session.version=deleted.version;
            session.updatedAt=deleted.updatedAt;
            window.AtlasInitialPortfolio=null;
            try {
              window.AtlasPortfolioStore.clear();
              session.localCopyWarning=null;
            } catch(error) {
              session.localCopyWarning=error instanceof Error
                ?error.message
                :'La copie locale de secours n’a pas pu être nettoyée après la suppression cloud.';
            }
            ensureActive(session);
            session.ready=true;
            return {
              portfolio:null,
              source:'cloud-deleted',
              version:session.version,
              updatedAt:session.updatedAt,
              localSaved:!session.localCopyWarning,
              localWarning:session.localCopyWarning
            };
          }
          const remote=validateRemoteRecord(record);
          ensureActive(session);
          session.version=remote.version;
          session.updatedAt=remote.updatedAt;
          window.AtlasInitialPortfolio=remote.portfolio;
          try {
            window.AtlasPortfolioStore.save(remote.portfolio);
            session.localCopyWarning=null;
          } catch(error) {
            session.localCopyWarning=error instanceof Error?error.message:'La copie locale de secours n’a pas pu être enregistrée.';
          }
          ensureActive(session);
          session.ready=true;
          return {
            portfolio:remote.portfolio,
            source:'cloud',
            version:session.version,
            updatedAt:session.updatedAt,
            localSaved:!session.localCopyWarning
          };
        }

        session.version=0;
        session.updatedAt=null;
        ensureActive(session);
        const localPortfolio=window.AtlasPortfolioStore.load();
        const localIssue=window.AtlasPortfolioStore.getLoadIssue();
        if(localPortfolio) {
          const saved=await writePortfolio(session,localPortfolio);
          ensureActive(session);
          session.ready=true;
          return {
            portfolio:localPortfolio,
            source:'local-migrated',
            version:saved.version,
            updatedAt:saved.updatedAt,
            localSaved:saved.localSaved
          };
        }
        if(localIssue)session.localCopyWarning=localIssue;
        window.AtlasInitialPortfolio=null;
        ensureActive(session);
        session.ready=true;
        return {
          portfolio:null,
          source:'empty',
          version:0,
          updatedAt:null,
          localSaved:!localIssue
        };
      } catch(error) {
        session.ready=false;
        if(!isActive(session))throw new Error('La session du compte a changé pendant le chargement du portefeuille. Rechargez la page avant de continuer.');
        const message=String(error?.message||'');
        if(message.startsWith('Le stockage local')||message.startsWith('Identifiant de compte'))throw error;
        throw friendlyError(error);
      } finally {
        session.initializing=null;
      }
    })();
    return session.initializing;
  }

  function save(portfolio) {
    const session=activeSession;
    if(!session||!session.ready) {
      return Promise.reject(new Error('La synchronisation du portefeuille n’est pas prête. Rechargez la page et reconnectez-vous.'));
    }
    try {
      window.AtlasPortfolioStore.parseBackup(JSON.stringify(portfolio));
    } catch(error) {
      return Promise.reject(error);
    }
    return enqueue(session,async()=>{
      ensureActive(session);
      const result=await writePortfolio(session,portfolio);
      ensureActive(session);
      return result;
    });
  }

  function remove() {
    const session=activeSession;
    if(!session||!session.ready) {
      return Promise.reject(new Error('La synchronisation du portefeuille n’est pas prête. Rechargez la page et reconnectez-vous.'));
    }
    return enqueue(session,async()=>{
      ensureActive(session);
      const deletion=await rpc(session,'delete_my_portfolio',{
        p_expected_version:session.version,
        p_portfolio_key:PORTFOLIO_KEY
      });
      if(deletion?.deleted!==true) {
        throw new Error('Supabase n’a pas confirmé la suppression du portefeuille.');
      }
      const deletionVersion=Number(deletion.version);
      if(!Number.isSafeInteger(deletionVersion)||deletionVersion<1) {
        throw new Error('La version du marqueur de suppression est invalide.');
      }
      // Keep the tombstone version: creating a new portfolio must explicitly
      // reactivate this row instead of racing a stale local backup into a new row.
      session.version=deletionVersion;
      session.updatedAt=deletion.updated_at||null;
      if(!isActive(session)) {
        return {
          deleted:true,
          localCleared:false,
          localWarning:'La session du compte a changé ; la copie locale actuelle n’a pas été supprimée.'
        };
      }
      window.AtlasInitialPortfolio=null;
      try {
        window.AtlasPortfolioStore.clear();
        session.localCopyWarning=null;
      } catch(error) {
        // Cloud deletion is already committed. A failed best-effort local
        // cleanup must not make the user believe the cloud portfolio remains.
        session.localCopyWarning=error instanceof Error
          ?error.message
          :"La copie locale de secours n’a pas pu être supprimée.";
      }
      return {
        deleted:true,
        localCleared:!session.localCopyWarning,
        localWarning:session.localCopyWarning
      };
    });
  }

  window.AtlasCloudPortfolioStore={
    initialize,
    save,
    remove,
    isReady:()=>Boolean(activeSession?.ready&&isActive(activeSession)),
    getState:()=>activeSession?({
      userId:activeSession.userId,
      version:activeSession.version,
      updatedAt:activeSession.updatedAt,
      localCopyWarning:activeSession.localCopyWarning
    }):({userId:null,version:0,updatedAt:null,localCopyWarning:null})
  };
})();