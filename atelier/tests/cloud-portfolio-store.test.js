'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function loadCloud({localPortfolio=null,remote=null,failSave=null,failDelete=null,failClear=null}={}) {
  let local=localPortfolio,remoteRecord=remote,version=remote?.version||0;
  const calls=[];
  const store={
    setUser:userId=>{store.userId=userId;},load:()=>local,
    save:value=>{local=JSON.parse(JSON.stringify(value));},
    clear:()=>{if(failClear)throw failClear;local=null;},
    getLoadIssue:()=>null,
    parseBackup:text=>{const parsed=JSON.parse(text);if(!parsed||parsed.schemaVersion!==1||!Array.isArray(parsed.transactions))throw new Error('invalid backup');return parsed;}
  };
  const client={async rpc(name,args){
    calls.push({name,args:JSON.parse(JSON.stringify(args))});
    if(name==='get_my_portfolio')return {data:remoteRecord,error:null};
    if(name==='save_my_portfolio'){
      if(failSave)return {data:null,error:failSave};
      if(args.p_expected_version!==version)return {data:null,error:{code:'40001',message:'portfolio_version_conflict'}};
      version++;remoteRecord={payload:args.p_payload,version,updated_at:'2026-11-28T12:00:00Z'};
      return {data:{version,updated_at:remoteRecord.updated_at},error:null};
    }
    if(name==='delete_my_portfolio'){
      if(failDelete)return {data:null,error:failDelete};
      if(remoteRecord?.deleted===true) {
        return {data:{deleted:true,version,updated_at:remoteRecord.updated_at},error:null};
      }
      if(args.p_expected_version!==version)return {data:null,error:{code:'40001',message:'portfolio_version_conflict'}};
      version++;
      remoteRecord={deleted:true,version,updated_at:'2026-11-30T22:30:00Z'};
      return {data:{deleted:true,version,updated_at:remoteRecord.updated_at},error:null};
    }
    return {data:null,error:{message:'unknown rpc'}};
  }};
  const window={AtlasPortfolioStore:store};
  const context=vm.createContext({window,console,Promise,Error,Number,JSON,String});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','cloud-portfolio-store.js'),'utf8'),context);
  return {api:window.AtlasCloudPortfolioStore,store,client,calls,window,getLocal:()=>local,getRemote:()=>remoteRecord};
}
const account='11111111-1111-4111-8111-111111111111';
const sample={schemaVersion:1,createdAt:'2026-11-28T12:00:00.000Z',transactions:[],cashMicro:'10000000000'};

test('migrates an existing local portfolio to the first authenticated cloud account',async()=>{
  const loaded=loadCloud({localPortfolio:sample});
  const result=await loaded.api.initialize(loaded.client,account);
  assert.equal(result.source,'local-migrated');assert.equal(result.version,1);
  assert.equal(loaded.getRemote().payload.cashMicro,'10000000000');
  assert.equal(loaded.calls.find(call=>call.name==='save_my_portfolio').args.p_expected_version,0);
});
test('loads the cloud portfolio as the source of truth when it exists',async()=>{
  const remote={payload:{...sample,cashMicro:'5000000000'},version:4,updated_at:'2026-11-28T12:00:00Z'};
  const loaded=loadCloud({localPortfolio:sample,remote});
  const result=await loaded.api.initialize(loaded.client,account);
  assert.equal(result.source,'cloud');assert.equal(result.version,4);
  assert.equal(loaded.getLocal().cashMicro,'5000000000');
});
test('increments cloud version and updates the local recovery copy after saving',async()=>{
  const loaded=loadCloud();await loaded.api.initialize(loaded.client,account);
  const result=await loaded.api.save(sample);
  assert.equal(result.version,1);assert.equal(loaded.getLocal().cashMicro,'10000000000');
  assert.equal(loaded.getRemote().version,1);
});
test('rejects a concurrent write rather than silently overwriting a newer cloud portfolio',async()=>{
  const loaded=loadCloud();await loaded.api.initialize(loaded.client,account);
  loaded.client.rpc=async(name,args)=>name==='save_my_portfolio'
    ?{data:null,error:{code:'40001',message:'portfolio_version_conflict'}}
    :{data:null,error:{message:'unexpected rpc'}};
  await assert.rejects(()=>loaded.api.save(sample),/modifié depuis un autre appareil/);
  assert.equal(loaded.getLocal(),null);
});
test('does not change the local recovery copy when a cloud write fails',async()=>{
  const loaded=loadCloud({localPortfolio:sample,failSave:{code:'XX000',message:'database unavailable'}});
  await assert.rejects(()=>loaded.api.initialize(loaded.client,account),/synchronisation avec votre compte Atelier a échoué/);
  assert.equal(loaded.getLocal().cashMicro,'10000000000');
});

test('deletes the cloud portfolio through a versioned tombstone and clears the local copy',async()=>{
  const remote={payload:sample,version:3,updated_at:'2026-11-28T12:00:00Z'};
  const loaded=loadCloud({localPortfolio:sample,remote});
  await loaded.api.initialize(loaded.client,account);
  const result=await loaded.api.remove();
  assert.equal(result.deleted,true);
  assert.deepEqual(loaded.getRemote(),{deleted:true,version:4,updated_at:'2026-11-30T22:30:00Z'});
  assert.equal(loaded.getLocal(),null);
  assert.equal(loaded.api.getState().version,4);
});
test('confirms cloud deletion when local cleanup fails and reports the recoverable-copy warning',async()=>{
  const remote={payload:sample,version:3,updated_at:'2026-11-28T12:00:00Z'};
  const loaded=loadCloud({
    localPortfolio:sample,
    remote,
    failClear:new Error('Storage access denied')
  });
  await loaded.api.initialize(loaded.client,account);
  const result=await loaded.api.remove();
  assert.equal(result.deleted,true);
  assert.equal(result.localCleared,false);
  assert.match(result.localWarning,/Storage access denied/);
  assert.equal(loaded.getRemote().deleted,true);
  assert.equal(loaded.getLocal().cashMicro,'10000000000');
  assert.equal(loaded.api.getState().version,4);
  assert.match(loaded.api.getState().localCopyWarning,/Storage access denied/);
});

test('a cloud deletion tombstone blocks an old local backup on another device',async()=>{
  const staleLocal={...sample,cashMicro:'7500000000'};
  const remoteDeletion={deleted:true,version:9,updated_at:'2026-11-30T22:30:00Z'};
  const loaded=loadCloud({localPortfolio:staleLocal,remote:remoteDeletion,failClear:new Error('Storage access denied')});
  const result=await loaded.api.initialize(loaded.client,account);
  assert.equal(result.source,'cloud-deleted');
  assert.equal(result.portfolio,null);
  assert.equal(result.version,9);
  assert.equal(loaded.getLocal().cashMicro,'7500000000','failed local cleanup leaves the backup physically present');
  assert.equal(loaded.getRemote().deleted,true);
  assert.equal(loaded.calls.some(call=>call.name==='save_my_portfolio'),false);
  assert.equal(loaded.window.AtlasInitialPortfolio,null);
  const reopened=await loaded.api.initialize(loaded.client,account);
  assert.equal(reopened.source,'already-loaded');
  assert.equal(reopened.portfolio,null,'an explicit null must not fall through to the stale local backup');
});

test('a new portfolio explicitly reactivates a deleted cloud row with its tombstone version',async()=>{
  const remoteDeletion={deleted:true,version:9,updated_at:'2026-11-30T22:30:00Z'};
  const loaded=loadCloud({remote:remoteDeletion});
  const opened=await loaded.api.initialize(loaded.client,account);
  assert.equal(opened.source,'cloud-deleted');
  const recreated={...sample,cashMicro:'25000000000'};
  const saved=await loaded.api.save(recreated);
  assert.equal(saved.version,10);
  assert.equal(loaded.getRemote().deleted,undefined);
  assert.equal(loaded.getRemote().version,10);
  assert.equal(loaded.getRemote().payload.cashMicro,'25000000000');
  assert.equal(loaded.getLocal().cashMicro,'25000000000');
});

test('deletes even when the cloud row never existed, creating a shared tombstone',async()=>{
  const loaded=loadCloud({localPortfolio:null,remote:null});
  await loaded.api.initialize(loaded.client,account);
  const result=await loaded.api.remove();
  assert.equal(result.deleted,true);
  assert.deepEqual(loaded.getRemote(),{deleted:true,version:1,updated_at:'2026-11-30T22:30:00Z'});
  assert.equal(loaded.api.getState().version,1);
});

test('preserves the local portfolio when cloud deletion fails or conflicts',async()=>{
  const remote={payload:sample,version:3,updated_at:'2026-11-28T12:00:00Z'};
  const loaded=loadCloud({localPortfolio:sample,remote,failDelete:{code:'40001',message:'portfolio_version_conflict'}});
  await loaded.api.initialize(loaded.client,account);
  await assert.rejects(()=>loaded.api.remove(),/modifié depuis un autre appareil/);
  assert.equal(loaded.getLocal().cashMicro,'10000000000');
  assert.equal(loaded.getRemote().version,3);
  assert.equal(loaded.api.getState().version,3);
});
test('serializes consecutive saves and advances the cloud version for each write',async()=>{
  const loaded=loadCloud();
  await loaded.api.initialize(loaded.client,account);
  const second={...sample,cashMicro:'9000000000'};
  const [firstResult,secondResult]=await Promise.all([
    loaded.api.save(sample),
    loaded.api.save(second)
  ]);
  assert.equal(firstResult.version,1);
  assert.equal(secondResult.version,2);
  assert.equal(loaded.getRemote().version,2);
  assert.equal(loaded.getRemote().payload.cashMicro,'9000000000');
  assert.equal(loaded.getLocal().cashMicro,'9000000000');
});
test('uses the authenticated RPC context instead of sending a client-supplied owner id',async()=>{
  const loaded=loadCloud();
  await loaded.api.initialize(loaded.client,account);
  await loaded.api.save(sample);
  for(const call of loaded.calls) {
    assert.equal(Object.hasOwn(call.args,'user_id'),false);
    assert.equal(Object.hasOwn(call.args,'p_user_id'),false);
    assert.equal(Object.hasOwn(call.args,'owner_id'),false);
  }
  assert.equal(loaded.calls.find(call=>call.name==='get_my_portfolio').args.p_portfolio_key,'spot-main');
});

function loadMultiAccountCloud({portfolioByUser,remoteByUser,clientFactory}={}) {
  let selectedUser=null;
  const local=new Map(Object.entries(portfolioByUser||{}));
  const remote=new Map(Object.entries(remoteByUser||{}));
  const store={
    setUser:userId=>{selectedUser=userId;},
    load:()=>local.get(selectedUser)||null,
    save:value=>{local.set(selectedUser,JSON.parse(JSON.stringify(value)));},
    clear:()=>{local.delete(selectedUser);},
    getLoadIssue:()=>null,
    parseBackup:text=>{
      const parsed=JSON.parse(text);
      if(!parsed||parsed.schemaVersion!==1||!Array.isArray(parsed.transactions))throw new Error('invalid backup');
      return parsed;
    }
  };
  const clients={};
  for(const userId of Object.keys({...portfolioByUser,...remoteByUser})) {
    clients[userId]=clientFactory(userId,remote,local);
  }
  const context=vm.createContext({window:{AtlasPortfolioStore:store},console,Promise,Error,Number,JSON,String});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','js','cloud-portfolio-store.js'),'utf8'),context);
  return {
    api:context.window.AtlasCloudPortfolioStore,
    store,
    clients,
    getSelectedUser:()=>selectedUser,
    getLocal:userId=>local.get(userId),
    getRemote:userId=>remote.get(userId)
  };
}

test('ignores a previous account initialization that finishes after another account becomes active',async()=>{
  const accountA='11111111-1111-4111-8111-111111111111';
  const accountB='22222222-2222-4222-8222-222222222222';
  const portfolioA={...sample,cashMicro:'8000000000'};
  const portfolioB={...sample,cashMicro:'3000000000'};
  let releaseA;
  const delayedA=new Promise(resolve=>{releaseA=resolve;});
  const callsA=[],callsB=[];
  const remoteA={payload:portfolioA,version:4,updated_at:'2026-11-28T12:00:00Z'};
  const remoteB={payload:portfolioB,version:7,updated_at:'2026-11-28T12:00:00Z'};
  const loaded=loadMultiAccountCloud({
    portfolioByUser:{[accountA]:portfolioA,[accountB]:portfolioB},
    remoteByUser:{[accountA]:remoteA,[accountB]:remoteB},
    clientFactory:userId=>( {
      async rpc(name,args) {
        (userId===accountA?callsA:callsB).push({name,args});
        if(name==='get_my_portfolio'&&userId===accountA) {
          await delayedA;
          return {data:remoteA,error:null};
        }
        if(name==='get_my_portfolio')return {data:remoteB,error:null};
        throw new Error('Unexpected RPC '+name);
      }
    })
  });
  const openingA=loaded.api.initialize(loaded.clients[accountA],accountA);
  await Promise.resolve();
  const openingB=await loaded.api.initialize(loaded.clients[accountB],accountB);
  assert.equal(openingB.portfolio.cashMicro,'3000000000');
  releaseA();
  await assert.rejects(()=>openingA,/session du compte a changé/i);
  assert.equal(loaded.api.getState().userId,accountB);
  assert.equal(loaded.getSelectedUser(),accountB);
  assert.equal(loaded.getLocal(accountB).cashMicro,'3000000000');
  assert.equal(callsA.filter(call=>call.name==='save_my_portfolio').length,0,'old initialization cannot migrate or overwrite local data after account switch');
  assert.equal(callsB.filter(call=>call.name==='save_my_portfolio').length,0,'loading an existing second account does not write');
});

test('a queued save remains bound to its original client and cannot overwrite the next account local copy',async()=>{
  const accountA='11111111-1111-4111-8111-111111111111';
  const accountB='22222222-2222-4222-8222-222222222222';
  const portfolioA={...sample,cashMicro:'8000000000'};
  const portfolioB={...sample,cashMicro:'3000000000'};
  const changedA={...portfolioA,cashMicro:'7000000000'};
  let releaseSaveA;
  const pendingSaveA=new Promise(resolve=>{releaseSaveA=resolve;});
  const callsA=[],callsB=[];
  const remoteA={payload:portfolioA,version:4,updated_at:'2026-11-28T12:00:00Z'};
  const remoteB={payload:portfolioB,version:7,updated_at:'2026-11-28T12:00:00Z'};
  const loaded=loadMultiAccountCloud({
    portfolioByUser:{[accountA]:portfolioA,[accountB]:portfolioB},
    remoteByUser:{[accountA]:remoteA,[accountB]:remoteB},
    clientFactory:userId=>( {
      async rpc(name,args) {
        (userId===accountA?callsA:callsB).push({name,args});
        if(name==='get_my_portfolio')return {data:userId===accountA?remoteA:remoteB,error:null};
        if(name==='save_my_portfolio'&&userId===accountA) {
          await pendingSaveA;
          return {data:{version:5,updated_at:'2026-11-30T21:00:00Z'},error:null};
        }
        if(name==='save_my_portfolio'&&userId===accountB) {
          return {data:{version:8,updated_at:'2026-11-30T21:00:00Z'},error:null};
        }
        throw new Error('Unexpected RPC '+name);
      }
    })
  });
  await loaded.api.initialize(loaded.clients[accountA],accountA);
  const savingA=loaded.api.save(changedA);
  await Promise.resolve();
  await Promise.resolve();
  const openingB=await loaded.api.initialize(loaded.clients[accountB],accountB);
  assert.equal(openingB.portfolio.cashMicro,'3000000000');
  releaseSaveA();
  await assert.rejects(()=>savingA,/session du compte a changé/i);
  assert.equal(callsA.filter(call=>call.name==='save_my_portfolio').length,1,'the in-flight save remains bound to account A client');
  assert.equal(callsB.filter(call=>call.name==='save_my_portfolio').length,0,'account B must never receive account A save');
  assert.equal(loaded.api.getState().userId,accountB);
  assert.equal(loaded.getSelectedUser(),accountB);
  assert.equal(loaded.getLocal(accountB).cashMicro,'3000000000','account B local recovery copy stays unchanged');
});
