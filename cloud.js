"use strict";
// Publishable and legacy anon keys are deliberately public. No elevated credentials.
const WATHINWA_CLOUD_URL = "https://vkpotvdyexozbtzrhyvt.supabase.co";
const WATHINWA_CLOUD_KEY = "sb_publishable_M9MUu-hnHujaJVxTmao49g_GS-XOOIM";
const WATHINWA_REALTIME_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZrcG90dmR5ZXhvemJ0enJoeXZ0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg3Mzc0MTgsImV4cCI6MjExNDMxMzQxOH0.oTqB34coG-BYvLeGSEYlEhrEIA8nTrlgWbxor2Zxn5k";
const cloudCopy = value => JSON.parse(JSON.stringify(value));
const cloudComparable = value => value && typeof value==="object" ? Array.isArray(value)?value.map(cloudComparable):Object.fromEntries(Object.keys(value).sort().map(k=>[k,cloudComparable(value[k])])) : value;
const cloudEqual = (a,b) => JSON.stringify(cloudComparable(a))===JSON.stringify(cloudComparable(b));
function cloudMerge(base,local,remote){
  const merged=cloudCopy(remote), conflicts=[];
  for(const key of new Set([...Object.keys(base),...Object.keys(local)])){
    if(cloudEqual(base[key],local[key]))continue;
    if(!cloudEqual(base[key],remote[key])&&!cloudEqual(local[key],remote[key])){conflicts.push(key);continue}
    if(local[key]===undefined)delete merged[key];else merged[key]=cloudCopy(local[key]);
  }
  return {merged,conflicts};
}
function cloudValid(s){
  return !!s && typeof s==="object" && typeof s.__receipt==="string" && Array.isArray(s.__items) && Array.isArray(s.__removed) && Number.isFinite(s.__contributed);
}
function makeCloudStore({onRemote,onStatus}){
  const root=WATHINWA_CLOUD_URL+"/rest/v1/wathinwa_live";
  let current=null,desired=null,base=null,writing=false,timer=null,connected=false,changedDuringSave=false,socket=null,heartbeat=null,realtime=false,ref=0;
  const headers={apikey:WATHINWA_CLOUD_KEY,"Content-Type":"application/json"};
  const status=(type,message)=>onStatus({type,message,revision:current?.revision,realtime});
  async function request(method,snapshot,revision){
    const endpoint=root+"?id=eq.1&select=id,snapshot,revision,updated_at"+(revision!==undefined?"&revision=eq."+revision:"");
    const res=await fetch(endpoint,{method,headers:{...headers,...(method==="PATCH"?{Prefer:"return=representation"}:{})},body:method==="PATCH"?JSON.stringify({snapshot}):undefined,cache:"no-store",signal:AbortSignal.timeout(12000)});
    if(!res.ok)throw Error("Cloud request failed ("+res.status+").");
    const rows=await res.json();if(rows.length>1)throw Error("Unexpected cloud record.");
    return rows[0]||null;
  }
  function verify(row){if(!row||row.id!==1||!Number.isSafeInteger(Number(row.revision))||!cloudValid(row.snapshot))throw Error("Shared record unavailable.");return {...row,revision:Number(row.revision)}}
  function receive(row){
    row=verify(row);if(current&&row.revision<current.revision)return;
    const updated=!current||row.revision!==current.revision;
    connected=true;
    current=row;
    if(!desired&&!writing){if(updated)onRemote(cloudCopy(row.snapshot));status("synced","All changes saved in Supabase")}
    else status("saving","Saving changes…");
  }
  async function refresh(){
    try{receive(await request("GET"));if(desired&&!writing)schedule(0)}
    catch(e){connected=false;status("offline",desired?"Changes not yet saved — reconnecting…":"Cloud unavailable — reconnecting…")}
  }
  function schedule(ms=200){clearTimeout(timer);timer=setTimeout(flush,ms)}
  async function flush(){
    if(writing||!desired||!current||!connected)return;
    writing=true;changedDuringSave=false;status("saving","Saving changes…");
    const wanted=cloudCopy(desired), original=cloudCopy(base);
    try{
      // Merge only independent top-level changes; conflicting edits are not silently overwritten.
      const latest=verify(await request("GET"));current=latest;
      const {merged,conflicts}=cloudMerge(original,wanted,latest.snapshot);
      if(conflicts.length){
        desired=null;base=null;onRemote(cloudCopy(latest.snapshot));status("conflict","Another device changed the same item. Review the latest list and retry.");return;
      }
      let row=latest;
      if(!cloudEqual(merged,latest.snapshot)){
        const result=await request("PATCH",merged,latest.revision);
        if(!result){writing=false;schedule(30);return}
        row=verify(result);
      }
      current=row;connected=true;
      if(changedDuringSave&&desired){
        // Preserve edits that occurred in the current tab while the request was running.
        const pending=cloudMerge(wanted,desired,row.snapshot);
        if(pending.conflicts.length){desired=null;base=null;onRemote(cloudCopy(row.snapshot));status("conflict","Another device changed the same item. Review and retry.");return}
        desired=pending.merged;base=cloudCopy(row.snapshot);
        onRemote(cloudCopy(desired));status("saving","Saving remaining changes…");schedule(0);
      }else{desired=null;base=null;if(!cloudEqual(wanted,row.snapshot))onRemote(cloudCopy(row.snapshot));status("synced","All changes saved in Supabase")}
    }catch(e){connected=false;status("offline","Changes not yet saved — reconnecting…")}
    finally{writing=false}
  }
  function connectRealtime(){
    if(typeof WebSocket!=="function")return;
    if(socket&&[0,1].includes(socket.readyState))return;
    try{
      const topic="realtime:wathinwa-live";
      socket=new WebSocket(WATHINWA_CLOUD_URL.replace("https:","wss:")+"/realtime/v1/websocket?apikey="+encodeURIComponent(WATHINWA_REALTIME_KEY)+"&vsn=1.0.0");
      socket.onopen=()=>{
        socket.send(JSON.stringify({topic,event:"phx_join",ref:String(++ref),payload:{config:{broadcast:{ack:false,self:false},presence:{enabled:false},postgres_changes:[{event:"UPDATE",schema:"public",table:"wathinwa_live",filter:"id=eq.1"}],private:false},access_token:WATHINWA_REALTIME_KEY}}));
        heartbeat=setInterval(()=>{if(socket.readyState===1)socket.send(JSON.stringify({topic:"phoenix",event:"heartbeat",payload:{},ref:String(++ref)}))},24000);
      };
      socket.onmessage=e=>{try{const msg=JSON.parse(e.data);
        if(msg.topic===topic&&msg.event==="phx_reply"&&msg.payload?.status==="ok"){realtime=true;void refresh()}
        if(msg.event==="postgres_changes")void refresh();
      }catch{}};
      socket.onclose=()=>{clearInterval(heartbeat);realtime=false;socket=null};
      socket.onerror=()=>{realtime=false};
    }catch{}
  }
  return {
    async start(){await refresh();connectRealtime();setInterval(()=>{if(!document.hidden){void refresh();if(!realtime)connectRealtime()}},4000);window.addEventListener("focus",()=>{void refresh();connectRealtime()});window.addEventListener("online",()=>{void refresh();connectRealtime()})},
    save(snapshot){if(!current||!cloudValid(snapshot))return false;if(!desired)base=cloudCopy(current.snapshot);desired=cloudCopy(snapshot);if(writing)changedDuringSave=true;status("saving","Saving changes…");schedule();return true},
    getRecord(){return current?cloudCopy(current.snapshot):null},
    pending(){return !!desired||writing},
    refresh,
  };
}
