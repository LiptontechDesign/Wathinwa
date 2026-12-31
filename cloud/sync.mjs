// Supabase Realtime transport for an authenticated, member-authorised household.
// No secret or service role key belongs in this client.
const normalize = r => ({
  done: r?.done === true,
  mode: r?.mode === "unit" ? "unit" : "total",
  value: r?.value == null || r.value === "" ? "" : String(Number(r.value))
});
const fromRow = r => normalize({done:r.bought,mode:r.mode,value:r.value});
const equal = (a,b) => {
  a=normalize(a); b=normalize(b);
  return a.done===b.done && a.mode===b.mode && a.value===b.value;
};
export function createShoppingSync({ client, householdId, userId, storage, applyRemote, status, allowedIds }) {
  if (!householdId || !userId) throw new Error("Authenticated household membership is required.");
  const allowed = new Set(allowedIds);
  const key = "wathinwa-cloud-outbox:" + householdId + ":" + userId;
  let queue = {};
  try {
    const raw = JSON.parse(storage.getItem(key)||"{}");
    for (const [id,p] of Object.entries(raw)) {
      if(allowed.has(id) && p && p.record && Number.isInteger(p.base)) queue[id]={record:normalize(p.record),base:p.base};
    }
  } catch {}
  const server = new Map();
  const conflicts = new Set();
  let channel, active=false, ready=false, flushing=false, retryTimer;
  const saveQueue = () => {
    storage.setItem(key, JSON.stringify(queue));
    return storage.getItem(key) === JSON.stringify(queue);
  };
  const publish = (connection="online", message="") => status({connection,pending:Object.keys(queue).length,conflicts:[...conflicts],message});
  const persistQueue=()=>{
    try { if (!saveQueue()) throw new Error(); }
    catch { publish("offline","Changes are held in this tab; local storage could not be verified."); }
  };
  const accept = row => {
    if(!row || !allowed.has(row.item_id))return;
    const id=row.item_id, prior=server.get(id);
    if(prior && Number(prior.revision)>Number(row.revision))return;
    server.set(id,row);
    if(queue[id]) {
      if(equal(queue[id].record,fromRow(row))) {
        delete queue[id]; conflicts.delete(id); persistQueue(); applyRemote(id,fromRow(row));
      } else if(Number(row.revision)!==queue[id].base) conflicts.add(id);
    } else { conflicts.delete(id); applyRemote(id,fromRow(row)); }
  };
  const load = async () => {
    const {data,error}=await client.from("wathinwa_items").select("household_id,item_id,bought,mode,value,revision,updated_at").eq("household_id",householdId);
    if(error)throw error;
    if (!data.length) throw new Error("This account has no access to the family checklist.");
    for(const row of data)accept(row);
    ready=true;
  };
  const schedule = () => {
    clearTimeout(retryTimer);
    if(active)retryTimer=setTimeout(async()=>{
      try { await load(); await flush(); }
      catch (e) { publish("offline",e.message); schedule(); }
    },4000);
  };
  async function flush(){
    if(!active || !ready || flushing)return;
    flushing=true;
    try{
      for(const id of Object.keys(queue)){
        if(!active || conflicts.has(id))continue;
        const pending=queue[id], row=server.get(id);
        if(!row || Number(row.revision)!==pending.base){conflicts.add(id);continue;}
        const r=pending.record;
        const {data,error}=await client.from("wathinwa_items")
          .update({bought:r.done,mode:r.mode,value:r.value===""?null:Number(r.value)})
          .eq("household_id",householdId).eq("item_id",id).eq("revision",pending.base)
          .select("household_id,item_id,bought,mode,value,revision,updated_at").maybeSingle();
        if(error)throw error;
        if(!data){ conflicts.add(id); await load(); continue; }
        // Preserve an edit made while the earlier request was in flight.
        const later=queue[id];
        server.set(id,data);
        if(later && equal(later.record,r)){delete queue[id]; conflicts.delete(id); applyRemote(id,fromRow(data));}
        else if(later){later.base=Number(data.revision); conflicts.delete(id);}
        persistQueue();
      }
      publish("online");
    }catch(e){publish("offline",e.message);schedule();}
    finally{
      flushing=false;
      // A new entry may have appeared while an earlier request was in flight.
      if(active && Object.keys(queue).some(id=>!conflicts.has(id)))schedule();
    }
  }
  return {
    // Save the existing local list separately before start. On first sign-in, offer
    // explicit import of nonmatching device records rather than overwriting cloud data.
    async start(){
      active=true;
      channel=client.channel("wathinwa:"+householdId)
        .on("postgres_changes",{event:"UPDATE",schema:"public",table:"wathinwa_items",filter:"household_id=eq."+householdId},payload=>{
          accept(payload.new); publish("online"); void flush();
        }).subscribe(state=>{
          if(state==="SUBSCRIBED")void load().then(()=>flush()).catch(e=>{publish("offline",e.message);schedule()});
          else if(state==="CHANNEL_ERROR"||state==="TIMED_OUT"||state==="CLOSED"){publish("offline","Reconnecting");schedule();}
        });
      try{await load();await flush();}catch(e){publish("offline",e.message);schedule();}
    },
    async stop(){ active=false;ready=false;clearTimeout(retryTimer);if(channel)await client.removeChannel(channel); },
    // Call only for user actions, never remote callbacks. Coalesce by item.
    record(id,record){
      if(!allowed.has(id))return;
      const base=queue[id]?.base??Number(server.get(id)?.revision);
      if(!Number.isInteger(base)){
        publish("offline","Connect once before sending changes; keep the local record.");
        return;
      }
      queue[id]={record:normalize(record),base};persistQueue();publish("online");void flush();
    },
    // UI must ask the user to choose if both devices changed the same item.
    resolve(id,choice){
      if(!conflicts.has(id)||!server.has(id))return;
      if(choice==="cloud"){delete queue[id];applyRemote(id,fromRow(server.get(id)));}
      else if(choice==="device"){queue[id].base=Number(server.get(id).revision);}
      else return;
      conflicts.delete(id);persistQueue();void flush();
    },
    getCloudRecords(){return Object.fromEntries([...server].map(([id,row])=>[id,fromRow(row)]));},
    async reconnect(){try{await load();await flush()}catch(e){publish("offline",e.message);schedule();}}
  };
}
