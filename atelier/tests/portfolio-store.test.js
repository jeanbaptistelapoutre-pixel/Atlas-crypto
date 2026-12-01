'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const assets=[
  {symbol:'BTC',pair:'BTCUSDC'},
  {symbol:'ETH',pair:'ETHUSDC'}
];
const engineSource=fs.readFileSync(path.join(__dirname,'..','js','portfolio-engine.js'),'utf8');
const storeSource=fs.readFileSync(path.join(__dirname,'..','js','portfolio-store.js'),'utf8');
const cloudStoreSource=fs.readFileSync(path.join(__dirname,'..','js','cloud-portfolio-store.js'),'utf8');

function createLockManager() {
  const queues=new Map();
  return {
    request(name,options,callback) {
      const previous=queues.get(name)||Promise.resolve();
      let release;
      const gate=new Promise(resolve=>{release=resolve;});
      const queued=previous.then(()=>gate);
      queues.set(name,queued);
      return previous.then(()=>callback({name,mode:options?.mode||'exclusive'})).finally(()=>{
        release();
        if(queues.get(name)===queued)queues.delete(name);
      });
    }
  };
}

function loadStore({seed={},failRead=false,failWrite=false,failRemove=false,values:sharedValues,locks=createLockManager()}={}) {
  const values=sharedValues||new Map(Object.entries(seed));
  const localStorage={
    getItem(key) {
      if(failRead)throw new Error('Storage access denied');
      return values.has(key)?values.get(key):null;
    },
    setItem(key,value) {
      if(failWrite)throw new Error('QuotaExceededError');
      values.set(key,String(value));
    },
    removeItem(key) {
      if(failRemove)throw new Error('Storage access denied');
      values.delete(key);
    }
  };
  const context=vm.createContext({window:{AtlasMarketData:{assets}},localStorage,console,navigator:locks?{locks}:{}});
  vm.runInContext(engineSource,context,{filename:'portfolio-engine.js'});
  vm.runInContext(storeSource,context,{filename:'portfolio-store.js'});
  return {
    engine:context.window.AtlasPortfolioEngine,
    store:context.window.AtlasPortfolioStore,
    context,
    values
  };
}

test('saves and reloads a valid portfolio without changing its ledger',()=>{
  const loaded=loadStore();
  const portfolio=loaded.engine.createPortfolio('2500');
  loaded.store.save(portfolio);
  const restored=loaded.store.load();
  assert.equal(JSON.stringify(restored),JSON.stringify(portfolio));
  assert.equal(loaded.store.getLoadIssue(),null);
});

test('does not delete or overwrite unreadable local data when JSON is corrupted',()=>{
  const raw='{not valid JSON';
  const loaded=loadStore({seed:{'atlas-atelier-portfolio-v1':raw}});
  assert.equal(loaded.store.load(),null);
  assert.match(loaded.store.getLoadIssue(),/fichier local est illisible/);
  assert.equal(loaded.store.isStorageUnavailable(),false);
  assert.equal(loaded.values.get('atlas-atelier-portfolio-v1'),raw);
});

test('reports blocked localStorage reads without silently deleting data',()=>{
  const raw='preserve-me';
  const loaded=loadStore({seed:{'atlas-atelier-portfolio-v1':raw},failRead:true});
  assert.equal(loaded.store.load(),null);
  assert.match(loaded.store.getLoadIssue(),/stockage local est inaccessible/);
  assert.equal(loaded.store.isStorageUnavailable(),true);
  assert.equal(loaded.values.get('atlas-atelier-portfolio-v1'),raw);
});

test('a failed quota write leaves the previous saved portfolio unchanged',()=>{
  const loaded=loadStore();
  const previous=loaded.engine.createPortfolio('1000');
  loaded.store.save(previous);
  const original=loaded.values.get('atlas-atelier-portfolio-v1');
  const blocked=loadStore({seed:{'atlas-atelier-portfolio-v1':original},failWrite:true});
  assert.throws(()=>blocked.store.save(previous),/ne peut pas enregistrer/);
  assert.equal(blocked.values.get('atlas-atelier-portfolio-v1'),original);
  assert.equal(JSON.stringify(blocked.store.load()),JSON.stringify(previous));
});

test('valid backup parsing has no storage side effect until the caller saves it',()=>{
  const existing=loadStore();
  const current=existing.engine.createPortfolio('1000');
  const imported=existing.engine.createPortfolio('2500');
  existing.store.save(current);
  const before=existing.values.get('atlas-atelier-portfolio-v1');
  const parsed=existing.store.parseBackup(JSON.stringify(imported));
  assert.equal(JSON.stringify(parsed),JSON.stringify(imported));
  assert.equal(existing.values.get('atlas-atelier-portfolio-v1'),before);
});

test('rejects malformed, oversized and structurally invalid backups',()=>{
  const loaded=loadStore();
  const valid=loaded.engine.createPortfolio('1000');
  assert.throws(()=>loaded.store.parseBackup('{bad JSON'),/JSON valide/);
  assert.throws(()=>loaded.store.parseBackup(' '.repeat(5_000_001)),/trop volumineux/);
  const invalid={...valid,assets:{FAKE:{quantityUnits:'1',costBasisMicro:'1'}}};
  assert.throws(()=>loaded.store.parseBackup(JSON.stringify(invalid)),/sauvegarde de portefeuille Atlas valide/);
  assert.equal(loaded.values.size,0);
});

test('clear removes only the portfolio key and resets the storage warning',()=>{
  const loaded=loadStore({seed:{'atlas-atelier-portfolio-v1':'old','unrelated-key':'keep'}});
  loaded.store.load();
  loaded.store.clear();
  assert.equal(loaded.values.has('atlas-atelier-portfolio-v1'),false);
  assert.equal(loaded.values.get('atlas-atelier-portfolio-v1:cloud-deleted'),'1');
  assert.equal(loaded.values.get('unrelated-key'),'keep');
  assert.equal(loaded.store.getLoadIssue(),null);
});


test('a cloud deletion tombstone prevents a stale local portfolio from being resurrected when removeItem fails',async()=>{
  const account='11111111-1111-4111-8111-111111111111';
  const loaded=loadStore({failRemove:true});
  await loaded.store.setUser(account);
  const portfolio=loaded.engine.createPortfolio('2500');
  loaded.store.save(portfolio);
  const key=loaded.store.getStorageKey();
  assert.throws(()=>loaded.store.clear(),/Storage access denied/);
  assert.equal(loaded.values.get(key+':cloud-deleted'),'1');
  assert.equal(loaded.values.has(key),true);
  assert.equal(loaded.store.load(),null);
  assert.equal(loaded.store.getLoadIssue(),null);
});

test('distinguishes blocked localStorage from a corrupt local portfolio',async()=>{
  const account='11111111-1111-4111-8111-111111111111';
  const blocked=loadStore({failRead:true});
  await blocked.store.setUser(account);
  blocked.store.load();
  assert.equal(blocked.store.isStorageUnavailable(),true);
  assert.match(blocked.store.getLoadIssue(),/stockage local est inaccessible/i);

  const key='atlas-atelier-portfolio-v1:'+account;
  const corrupt=loadStore({seed:{[key]:'not-valid-json'}});
  await corrupt.store.setUser(account);
  corrupt.store.load();
  assert.equal(corrupt.store.isStorageUnavailable(),false);
  assert.match(corrupt.store.getLoadIssue(),/illisible/i);
});

test('does not migrate a legacy local portfolio after its deletion tombstone was recorded',async()=>{
  const account='11111111-1111-4111-8111-111111111111';
  const loaded=loadStore({seed:{
    'atlas-atelier-portfolio-v1':'old-legacy-portfolio',
    'atlas-atelier-portfolio-v1:cloud-deleted':'1'
  }});
  await loaded.store.setUser(account);
  assert.equal(loaded.store.load(),null);
  assert.equal(loaded.values.has('atlas-atelier-portfolio-v1:'+account),false);
  assert.equal(loaded.store.getLoadIssue(),null);
});

test('removes the stale local portfolio when quota prevents writing the deletion marker',async()=>{
  const account='11111111-1111-4111-8111-111111111111';
  const base=loadStore();
  const portfolio=base.engine.createPortfolio('2500');
  const key='atlas-atelier-portfolio-v1:'+account;
  const loaded=loadStore({seed:{[key]:JSON.stringify(portfolio)},failWrite:true});
  await loaded.store.setUser(account);
  loaded.store.clear();
  assert.equal(loaded.values.has(key),false);
  assert.equal(loaded.store.load(),null);
  assert.equal(loaded.store.getLoadIssue(),null);
});

test('a later successful local save supersedes a previous cloud-deletion tombstone',async()=>{
  const account='11111111-1111-4111-8111-111111111111';
  const loaded=loadStore();
  await loaded.store.setUser(account);
  const first=loaded.engine.createPortfolio('1000');
  loaded.store.save(first);
  loaded.store.clear();
  assert.equal(loaded.store.load(),null);
  const next=loaded.engine.createPortfolio('2500');
  loaded.store.save(next);
  assert.equal(loaded.values.get(loaded.store.getStorageKey()+':cloud-deleted'),'0');
  assert.equal(JSON.stringify(loaded.store.load()),JSON.stringify(next));
});

test('scopes local portfolio storage to the authenticated account and migrates the legacy key once',async()=>{
  const loaded=loadStore();
  const accountA='11111111-1111-4111-8111-111111111111';
  const accountB='22222222-2222-4222-8222-222222222222';
  const portfolio=loaded.engine.createPortfolio('2500');
  loaded.store.save(portfolio);
  await loaded.store.setUser(accountA);
  assert.equal(loaded.store.getStorageKey(),'atlas-atelier-portfolio-v1:'+accountA);
  assert.equal(JSON.stringify(loaded.store.load()),JSON.stringify(portfolio));
  assert.equal(loaded.values.has('atlas-atelier-portfolio-v1'),false);
  await loaded.store.setUser(accountB);
  assert.equal(loaded.store.load(),null);
  assert.equal(loaded.store.getLoadIssue(),null);
});


test('does not migrate a partially moved legacy backup into another account when legacy cleanup fails',async()=>{
  const accountA='11111111-1111-4111-8111-111111111111';
  const accountB='22222222-2222-4222-8222-222222222222';
  const base=loadStore();
  const portfolio=base.engine.createPortfolio('2500');
  const legacyKey='atlas-atelier-portfolio-v1';
  const ownerKey=legacyKey+':legacy-owner';
  const accountAKey=legacyKey+':'+accountA;
  const accountBKey=legacyKey+':'+accountB;
  const raw=JSON.stringify(portfolio);
  const loaded=loadStore({seed:{[legacyKey]:raw},failRemove:true});

  // The account-scoped copy and owner marker succeed, but removing the old key fails.
  await loaded.store.setUser(accountA);
  assert.equal(loaded.values.get(ownerKey),accountA);
  assert.equal(loaded.values.get(accountAKey),raw);
  assert.equal(loaded.values.get(legacyKey),raw);

  // A second account must not claim the same unscoped legacy data.
  await loaded.store.setUser(accountB);
  assert.equal(loaded.store.getStorageKey(),accountBKey);
  assert.equal(loaded.store.load(),null);
  assert.equal(loaded.values.has(accountBKey),false);
  assert.equal(loaded.values.get(ownerKey),accountA);

  // The original account can still recover its migrated copy.
  await loaded.store.setUser(accountA);
  assert.equal(JSON.stringify(loaded.store.load()),JSON.stringify(portfolio));
});


test('serializes simultaneous legacy backup claims across tabs so only one account receives the data',async()=>{
  const accountA='11111111-1111-4111-8111-111111111111';
  const accountB='22222222-2222-4222-8222-222222222222';
  const legacyKey='atlas-atelier-portfolio-v1';
  const ownerKey=legacyKey+':legacy-owner';
  const accountAKey=legacyKey+':'+accountA;
  const accountBKey=legacyKey+':'+accountB;
  const base=loadStore();
  const portfolio=base.engine.createPortfolio('2500');
  const raw=JSON.stringify(portfolio);
  const sharedValues=new Map([[legacyKey,raw]]);
  const locks=createLockManager();
  const tabA=loadStore({values:sharedValues,locks});
  const tabB=loadStore({values:sharedValues,locks});

  await Promise.all([
    tabA.store.setUser(accountA),
    tabB.store.setUser(accountB)
  ]);

  assert.equal(sharedValues.get(ownerKey),accountA,'the first lock holder claims the legacy backup');
  assert.equal(sharedValues.get(accountAKey),raw,'the claimed account receives the legacy copy');
  assert.equal(sharedValues.has(accountBKey),false,'a competing account never receives the same legacy copy');
  assert.equal(sharedValues.has(legacyKey),false,'the original unscoped key is removed after successful migration');
  assert.equal(JSON.stringify(tabA.store.load()),JSON.stringify(portfolio));
  assert.equal(tabB.store.load(),null);
});


test('a later account selection cancels a stale legacy migration waiting for the inter-tab lock',async()=>{
  const accountA='11111111-1111-4111-8111-111111111111';
  const accountB='22222222-2222-4222-8222-222222222222';
  const legacyKey='atlas-atelier-portfolio-v1';
  const ownerKey=legacyKey+':legacy-owner';
  const accountAKey=legacyKey+':'+accountA;
  const accountBKey=legacyKey+':'+accountB;
  const base=loadStore();
  const raw=JSON.stringify(base.engine.createPortfolio('2500'));
  const sharedValues=new Map([[legacyKey,raw]]);
  const locks=createLockManager();
  let releaseBlock;
  const blocker=locks.request('atlas-portfolio-legacy-migration-v1',{mode:'exclusive'},()=>new Promise(resolve=>{releaseBlock=resolve;}));
  await Promise.resolve();
  const loaded=loadStore({values:sharedValues,locks});

  const openingA=loaded.store.setUser(accountA);
  const openingB=loaded.store.setUser(accountB);
  releaseBlock();
  await Promise.all([blocker,openingA,openingB]);

  assert.equal(sharedValues.get(ownerKey),accountB,'the latest selected account obtains the migration lock');
  assert.equal(sharedValues.has(accountAKey),false,'a stale waiting account cannot claim the legacy backup');
  assert.equal(sharedValues.get(accountBKey),raw);
  assert.equal(loaded.store.getStorageKey(),accountBKey);
});

test('does not auto-migrate a legacy backup when inter-tab locks are unavailable',async()=>{
  const account='11111111-1111-4111-8111-111111111111';
  const legacyKey='atlas-atelier-portfolio-v1';
  const portfolio=loadStore().engine.createPortfolio('2500');
  const raw=JSON.stringify(portfolio);
  const loaded=loadStore({seed:{[legacyKey]:raw},locks:null});

  await loaded.store.setUser(account);

  assert.equal(loaded.store.load(),null);
  assert.match(loaded.store.getLoadIssue(),/verrou inter-onglets fiable/i);
  assert.equal(loaded.values.get(legacyKey),raw,'the legacy data remains untouched');
  assert.equal(loaded.values.get(legacyKey+':legacy-owner'),'__atlas_legacy_manual_recovery_required__','a stable quarantine marker prevents later automatic reassignment');

  const laterBrowser=loadStore({values:loaded.values,locks:createLockManager()});
  const otherAccount='22222222-2222-4222-8222-222222222222';
  await laterBrowser.store.setUser(otherAccount);
  assert.equal(laterBrowser.store.load(),null);
  assert.match(laterBrowser.store.getLoadIssue(),/quarantaine/i);
  assert.equal(loaded.values.get(legacyKey),raw,'a later compatible browser still preserves the quarantined backup');
  assert.equal(loaded.values.has(legacyKey+':'+otherAccount),false,'the quarantined backup is never assigned to a later account');
});

test('does not import one account local portfolio into a different account',async()=>{
  const loaded=loadStore();
  const accountA='11111111-1111-4111-8111-111111111111';
  const accountB='22222222-2222-4222-8222-222222222222';
  const portfolio=loaded.engine.createPortfolio('2500');
  await loaded.store.setUser(accountA);loaded.store.save(portfolio);
  await loaded.store.setUser(accountB);
  assert.equal(loaded.store.load(),null);
  assert.equal(loaded.store.getStorageKey(),'atlas-atelier-portfolio-v1:'+accountB);
});

test('initializes from the cloud when localStorage is completely blocked',async()=>{
  const loaded=loadStore({failRead:true,failWrite:true,failRemove:true});
  const account='11111111-1111-4111-8111-111111111111';
  const expectedKey='atlas-atelier-portfolio-v1:'+account;
  const portfolio=loaded.engine.createPortfolio('2500');
  vm.runInContext(cloudStoreSource,loaded.context,{filename:'cloud-portfolio-store.js'});
  const client={async rpc(name) {
    if(name==='get_my_portfolio')return {data:{payload:portfolio,version:3,updated_at:'2026-11-29T15:00:00Z'},error:null};
    throw new Error('Unexpected RPC '+name);
  }};
  const result=await loaded.context.window.AtlasCloudPortfolioStore.initialize(client,account);
  assert.equal(loaded.store.getStorageKey(),expectedKey);
  assert.equal(result.source,'cloud');
  assert.equal(result.version,3);
  assert.equal(result.portfolio.cashMicro,'2500000000');
  assert.equal(result.localSaved,false);
  assert.match(loaded.context.window.AtlasCloudPortfolioStore.getState().localCopyWarning,/copie de secours/);
});
