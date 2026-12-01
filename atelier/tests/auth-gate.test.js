'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const accountA='11111111-1111-4111-8111-111111111111';
const accountB='22222222-2222-4222-8222-222222222222';

function loadAuthGate({ signOutError = null, rejectSignOut = false } = {}) {
  const ids=[
    'atelier-auth-gate','atelier-app-shell','auth-form','auth-recovery-form',
    'auth-email','auth-password','auth-submit','auth-toggle','auth-forgot',
    'auth-message','auth-title','auth-subtitle','auth-switch-label',
    'atelier-user-email','atelier-signout','auth-kicker','auth-new-password',
    'auth-confirm-password'
  ];
  const elements=new Map();
  for(const id of ids) elements.set(id,{
    id,hidden:false,disabled:false,textContent:'',value:'',dataset:{},handlers:{},
    addEventListener(type,handler){this.handlers[type]=handler;},
    focus(){}
  });
  const document={
    getElementById(id){
      if(!elements.has(id))elements.set(id,{id,hidden:false,disabled:false,textContent:'',value:'',dataset:{},handlers:{},addEventListener(type,handler){this.handlers[type]=handler;},focus(){}});
      return elements.get(id);
    },
    createElement(tag){return {tag,async:false};},
    body:{appendChild(script){queueMicrotask(()=>script.onload?.());}}
  };
  let authListener=null;
  const initCalls=[];
  const sessionA={user:{id:accountA,email:'a@example.test'}};
  const client={auth:{
    onAuthStateChange(callback){authListener=callback;return {data:{subscription:{unsubscribe(){}}}};},
    async getSession(){return {data:{session:sessionA},error:null};},
    async signOut(){if(rejectSignOut)throw new Error('network unavailable');return {error:signOutError};},
    async updateUser(){return {error:null};}
  }};
  let reloadCount=0;
  const assignedUsers=[];
  const window={
    ATLAS_SUPABASE_CONFIG_READY:Promise.resolve({url:'https://example.supabase.co',publishableKey:'sb_publishable_test_key'}),
    supabase:{createClient(){return client;}},
    AtlasPortfolioStore:{setUser(id){assignedUsers.push(id);},load(){return null;}},
    AtlasCloudPortfolioStore:{async initialize(_client,id){await window.AtlasPortfolioStore.setUser(id);initCalls.push(id);return {portfolio:null};}},
    location:{origin:'https://example.test',pathname:'/atelier/',reload(){reloadCount++;}},
    addEventListener(){}
  };
  const context=vm.createContext({window,document,Promise,String,Error,console});
  const source=fs.readFileSync(path.join(__dirname,'..','js','auth-gate.js'),'utf8');
  vm.runInContext(source,context,{filename:'auth-gate.js'});
  return {elements,fireAuthEvent:(event,session)=>authListener(event,session),initCalls,assignedUsers,getReloadCount:()=>reloadCount};
}

async function waitForInitialApp() {
  await new Promise(resolve=>setImmediate(resolve));
  await new Promise(resolve=>setImmediate(resolve));
  await new Promise(resolve=>setImmediate(resolve));
}

test('reloads after sign-out so the previous account runtime cannot be reused',async()=>{
  const loaded=loadAuthGate();
  await waitForInitialApp();
  assert.deepEqual(loaded.initCalls,[accountA]);
  assert.equal(loaded.elements.get('atelier-app-shell').hidden,false);
  loaded.fireAuthEvent('SIGNED_OUT',null);
  assert.equal(loaded.getReloadCount(),1);
});

test('reloads before opening a different account in the same page runtime',async()=>{
  const loaded=loadAuthGate();
  await waitForInitialApp();
  assert.deepEqual(loaded.assignedUsers,[accountA]);
  assert.equal(loaded.elements.get('atelier-app-shell').hidden,false);
  loaded.fireAuthEvent('SIGNED_IN',{user:{id:accountB,email:'b@example.test'}});
  assert.equal(loaded.getReloadCount(),1);
  assert.deepEqual(loaded.assignedUsers,[accountA]);
  assert.deepEqual(loaded.initCalls,[accountA]);
});


test('restores the sign-out control when Supabase returns an error',async()=>{
  const loaded=loadAuthGate({signOutError:{message:'network unavailable'}});
  await waitForInitialApp();
  const button=loaded.elements.get('atelier-signout');
  await button.handlers.click();
  assert.equal(button.disabled,false);
  assert.equal(button.textContent,'Déconnexion');
  assert.equal(loaded.elements.get('auth-message').textContent,'La déconnexion n’a pas abouti. Réessayez.');
  assert.equal(loaded.getReloadCount(),0);
});

test('restores the sign-out control when the Supabase sign-out request rejects',async()=>{
  const loaded=loadAuthGate({rejectSignOut:true});
  await waitForInitialApp();
  const button=loaded.elements.get('atelier-signout');
  await button.handlers.click();
  assert.equal(button.disabled,false);
  assert.equal(button.textContent,'Déconnexion');
  assert.equal(loaded.elements.get('auth-message').textContent,'La déconnexion n’a pas abouti. Réessayez.');
  assert.equal(loaded.getReloadCount(),0);
});
