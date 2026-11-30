(() => {
  'use strict';
  const LEGACY_KEY='atlas-atelier-portfolio-v1';
  const DELETED_SUFFIX=':cloud-deleted';
  const LEGACY_OWNER_KEY=LEGACY_KEY+':legacy-owner';
  const LEGACY_QUARANTINE_OWNER='__atlas_legacy_manual_recovery_required__';
  let currentKey=LEGACY_KEY;
  const deletionMarkerKey=()=>currentKey+DELETED_SUFFIX;
  let lastLoadIssue=null;
  let localStorageUnavailable=false;
  let legacyMigrationBlocked=false;
  let userSelectionGeneration=0;

  async function setUser(userId) {
    if(typeof userId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
      throw new Error('Identifiant de compte invalide. Reconnectez-vous pour accéder à votre portefeuille.');
    }
    const normalizedUserId=userId.toLowerCase();
    const scopedKey=LEGACY_KEY+':'+normalizedUserId;
    const selection=++userSelectionGeneration;
    currentKey=scopedKey;
    legacyMigrationBlocked=false;
    lastLoadIssue=null;
    localStorageUnavailable=false;

    try {
      const scopedValue=localStorage.getItem(scopedKey);
      const scopedWasDeleted=localStorage.getItem(scopedKey+DELETED_SUFFIX)==='1';
      const legacyWasDeleted=localStorage.getItem(LEGACY_KEY+DELETED_SUFFIX)==='1';
      const legacyValue=localStorage.getItem(LEGACY_KEY);
      if(!scopedWasDeleted&&!legacyWasDeleted&&scopedValue===null&&legacyValue!==null) {
        const locks=typeof navigator!=='undefined'?navigator.locks:null;
        if(!locks||typeof locks.request!=='function') {
          // A stable quarantine sentinel prevents a later browser/account from
          // claiming this unscoped backup after an earlier unsupported browser
          // left it untouched. The same sentinel is safe for concurrent tabs.
          try {
            if(localStorage.getItem(LEGACY_OWNER_KEY)===null) {
              localStorage.setItem(LEGACY_OWNER_KEY,LEGACY_QUARANTINE_OWNER);
            }
          } catch {}
          legacyMigrationBlocked=true;
          lastLoadIssue='Une ancienne sauvegarde locale est présente. Son import automatique est suspendu car ce navigateur ne fournit pas de verrou inter-onglets fiable. Les données sont conservées en quarantaine et aucun compte ne peut les récupérer automatiquement.';
          return currentKey;
        }

        let quarantinedLegacy=false;
        try {
          await locks.request('atlas-portfolio-legacy-migration-v1',{mode:'exclusive'},async()=>{
            if(selection!==userSelectionGeneration)return;
            // Re-read every key only after acquiring the origin-wide lock. A
            // different tab may have claimed or moved this legacy backup while
            // this tab was waiting.
            const latestScopedValue=localStorage.getItem(scopedKey);
            const latestScopedWasDeleted=localStorage.getItem(scopedKey+DELETED_SUFFIX)==='1';
            const latestLegacyWasDeleted=localStorage.getItem(LEGACY_KEY+DELETED_SUFFIX)==='1';
            const latestLegacyValue=localStorage.getItem(LEGACY_KEY);
            if(latestScopedWasDeleted||latestLegacyWasDeleted||latestScopedValue!==null||latestLegacyValue===null)return;

            let legacyOwner=localStorage.getItem(LEGACY_OWNER_KEY);
            if(legacyOwner===null) {
              localStorage.setItem(LEGACY_OWNER_KEY,normalizedUserId);
              legacyOwner=localStorage.getItem(LEGACY_OWNER_KEY);
            }
            if(legacyOwner===LEGACY_QUARANTINE_OWNER) {
              quarantinedLegacy=true;
              return;
            }
            if(legacyOwner!==normalizedUserId)return;

            localStorage.setItem(scopedKey,latestLegacyValue);
            // Verify ownership again before removing the source key. The Web
            // Lock serializes cooperating Atlas tabs; this check also fails
            // closed if another implementation changed the owner marker.
            if(localStorage.getItem(LEGACY_OWNER_KEY)!==normalizedUserId) {
              localStorage.removeItem(scopedKey);
              return;
            }
            localStorage.removeItem(LEGACY_KEY);
          });
        } catch(error) {
          if(selection!==userSelectionGeneration)return currentKey;
          legacyMigrationBlocked=true;
          lastLoadIssue='L’ancienne sauvegarde locale n’a pas pu être migrée de façon exclusive. Les données sont conservées et aucune copie n’a été attribuée à un autre compte. Rechargez la page puis réessayez.';
          return currentKey;
        }
        if(quarantinedLegacy) {
          legacyMigrationBlocked=true;
          lastLoadIssue='Une ancienne sauvegarde locale est en quarantaine et ne peut pas être attribuée automatiquement à ce compte. Les données restent intactes ; une récupération manuelle est requise.';
          return currentKey;
        }
      }
      if(selection!==userSelectionGeneration)return currentKey;
      lastLoadIssue=null;
      localStorageUnavailable=false;
      return currentKey;
    } catch(error) {
      if(selection!==userSelectionGeneration)return currentKey;
      // Local storage is only a recovery copy: do not block cloud initialization
      // when the browser denies access to it.
      currentKey=scopedKey;
      localStorageUnavailable=true;
      lastLoadIssue='Le stockage local est inaccessible. Le portefeuille sera chargé depuis votre compte en ligne, mais la copie de secours du navigateur ne peut pas être préparée.';
      return currentKey;
    }
  }

  function isValidPortfolio(portfolio) {
    const assets=window.AtlasMarketData?.assets;
    if(!Array.isArray(assets)||!assets.length)return false;
    return window.AtlasPortfolioEngine.safePortfolio(portfolio,assets.map(asset=>asset.symbol));
  }
  function load() {
    if(!legacyMigrationBlocked)lastLoadIssue=null;
    localStorageUnavailable=false;
    let raw;
    try {
      if(localStorage.getItem(deletionMarkerKey())==='1')return null;
      raw=localStorage.getItem(currentKey);
    } catch(error) {
      localStorageUnavailable=true;
      lastLoadIssue='Le stockage local est inaccessible. Le portefeuille peut être utilisé depuis le cloud, mais la copie de secours du navigateur ne peut pas être lue.';
      console.warn('Atelier : stockage local inaccessible.',error);
      return null;
    }
    if(raw===null)return null;
    let data;
    try { data=JSON.parse(raw); }
    catch(error) {
      lastLoadIssue='Un portefeuille est bien présent dans ce navigateur, mais son fichier local est illisible. Les données existantes n’ont pas été supprimées. Importez une sauvegarde valide ou récupérez la version cloud.';
      console.warn('Atelier : portefeuille local illisible.',error);
      return null;
    }
    if(!isValidPortfolio(data)) {
      lastLoadIssue='Un portefeuille est bien présent dans ce navigateur, mais ses données ne passent pas les contrôles de cohérence. Elles n’ont pas été supprimées. Importez une sauvegarde valide avant de repartir de zéro.';
      return null;
    }
    return data;
  }
  function getLoadIssue() { return lastLoadIssue; }
  function isStorageUnavailable() { return localStorageUnavailable; }
  function save(portfolio) {
    if(!isValidPortfolio(portfolio))throw new Error('Les données du portefeuille ne sont pas valides.');
    try {
      localStorage.setItem(currentKey,JSON.stringify(portfolio));
      // A successful new save supersedes a previous deletion marker.
      localStorage.setItem(deletionMarkerKey(),'0');
      lastLoadIssue=null;
      legacyMigrationBlocked=false;
      localStorageUnavailable=false;
    } catch(error) {
      localStorageUnavailable=true;
      throw new Error('Le navigateur ne peut pas enregistrer la copie de secours du portefeuille. La version en ligne reste la référence.');
    }
  }
  function clear() {
    // Persist the tombstone first: if removeItem is blocked after a successful
    // cloud deletion, a stale local portfolio must not be migrated back later.
    let markerWritten=false;
    try {
      localStorage.setItem(deletionMarkerKey(),'1');
      markerWritten=true;
    } catch {
      // Quota exhaustion can block setItem while removeItem would still free
      // space. Always attempt the actual deletion independently.
    }
    try {
      localStorage.removeItem(currentKey);
      lastLoadIssue=null;
      legacyMigrationBlocked=false;
      localStorageUnavailable=false;
    } catch(error) {
      localStorageUnavailable=true;
      if(!markerWritten) {
        throw new Error('La copie locale n’a pas pu être supprimée et son marqueur de suppression n’a pas pu être enregistré. Vérifiez le stockage du navigateur.');
      }
      throw error;
    }
  }
  function parseBackup(text) {
    if(typeof text!=='string'||text.length>5_000_000)throw new Error('Le fichier de sauvegarde est trop volumineux ou invalide.');
    let parsed;
    try { parsed=JSON.parse(text); }
    catch { throw new Error('Le fichier sélectionné ne contient pas un JSON valide.'); }
    if(!isValidPortfolio(parsed))throw new Error('Ce fichier ne contient pas une sauvegarde de portefeuille Atlas valide.');
    return parsed;
  }
  window.AtlasPortfolioStore={
    load,save,clear,parseBackup,getLoadIssue,isStorageUnavailable,setUser,
    getStorageKey:()=>currentKey,
    storageKey:LEGACY_KEY
  };
})();
