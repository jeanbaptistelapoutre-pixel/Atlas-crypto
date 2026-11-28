(() => {
  'use strict';
  const STORAGE_KEY='atlas-atelier-binance-rate-limit-v1';
  const MINUTE=60*1000,HOUR=60*MINUTE,DAY=24*HOUR;
  let memoryState=null;
  function readState() {
    const now=Date.now();
    try {
      const raw=localStorage.getItem(STORAGE_KEY);
      if(raw===null){if(memoryState&&now-memoryState.updatedAt<7*DAY)return {...memoryState};memoryState=null;return null;}
      const parsed=JSON.parse(raw);
      const valid=parsed&&parsed.version===1&&Number.isSafeInteger(parsed.retryAt)&&Number.isSafeInteger(parsed.updatedAt)&&Number.isInteger(parsed.status)&&(parsed.status===418||parsed.status===429)&&Number.isInteger(parsed.count)&&parsed.count>=1&&parsed.count<=32;
      if(!valid||now-parsed.updatedAt>=7*DAY){localStorage.removeItem(STORAGE_KEY);memoryState=null;return null;}
      memoryState={version:1,retryAt:parsed.retryAt,updatedAt:parsed.updatedAt,status:parsed.status,count:parsed.count};return {...memoryState};
    } catch {if(memoryState&&now-memoryState.updatedAt<7*DAY)return {...memoryState};memoryState=null;return null;}
  }
  function record(error) {
    const now=Date.now(),previous=readState(),status=error?.status===418?418:429;
    const count=Math.min(Math.max(previous?.count||0,memoryState?.count||0)+1,32);
    const retryAfter=Number(error?.retryAfterMs),hasRetryAfter=error?.retryAfterMs!==null&&error?.retryAfterMs!==undefined&&Number.isFinite(retryAfter)&&retryAfter>=0;
    const minimum=status===418?2*MINUTE:MINUTE;
    // If CORS hides Retry-After, prefer a conservative pause over repeatedly hitting an IP limit.
    const fallback=status===418?3*DAY:Math.min(5*MINUTE*(2**Math.min(count-1,3)),HOUR);
    const retryAt=Math.max(previous?.retryAt||0,now+Math.max(minimum,hasRetryAfter?retryAfter:fallback));
    const state={version:1,retryAt,updatedAt:now,status,count};memoryState=state;
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}catch(error){console.warn('Atelier : le délai de reprise Binance ne peut pas être conservé entre les sessions.',error);}
    return {...state};
  }
  function onSuccess(){const state=readState();if(state&&state.retryAt>Date.now())return state;try{localStorage.removeItem(STORAGE_KEY);}catch{}memoryState=null;return null;}
  window.AtlasBinanceRateLimit={getState:readState,record,onSuccess,storageKey:STORAGE_KEY};
})();
