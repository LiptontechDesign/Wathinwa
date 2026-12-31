// Full-record cloud-only transport. No localStorage, browser database or service key.
// Requires Supabase Auth, membership and a server-provisioned household snapshot.
const copy=data=>JSON.parse(JSON.stringify(data));
const idPattern=/^(?:[A-H][0-9]{1,2}|X-[a-z0-9-]{1,80})$/;
export function validateSnapshot(raw){
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||
    typeof raw.__receipt!=="string"||!Array.isArray(raw.__items)||!Array.isArray(raw.__removed)||
    !Number.isFinite(raw.__contributed)||raw.__contributed<0||raw.__contributed>1e9||
    raw.__items.length>300||raw.__removed.some(id=>!idPattern.test(id)))throw Error("Invalid shopping record.");
  const known=new Set();
  for(const item of raw.__items){
    if(!item||!/^X-[a-z0-9-]{1,80}$/.test(item.id)||known.has(item.id)||typeof item.name!=="string"||!item.name.trim()||item.name.length>100||
      typeof item.unit!=="string"||!item.unit.trim()||item.unit.length>40||
      !Number.isFinite(item.units)||item.units<=0||item.units>100000||
      !Number.isFinite(item.budget)||item.budget<0)throw Error("Invalid added item.");
    known.add(item.id);
  }
  for(const [id,record] of Object.entries(raw)){
    if(id.startsWith("__"))continue;
    if(!idPattern.test(id)||!record||typeof record.done!=="boolean"||!["unit","total"].includes(record.mode)||
      (record.value!==""&&(!Number.isFinite(Number(record.value))||Number(record.value)<0)))throw Error("Invalid purchase record.");
  }
  const serialized=JSON.stringify(raw);
  if(new TextEncoder().encode(serialized).length>1e6)throw Error("Shopping record is too large.");
  return JSON.parse(serialized);
}
export function createCloudSnapshotSync({client,householdId,applyRemote,onStatus=()=>{}}){
  if(!client||!householdId)throw Error("An authenticated household is required.");
  let current=null,channel=null,active=false,saving=false,ready=false;
  const status=(connection,message="")=>onStatus({connection,message,revision:current?.revision??null});
  function accept(row){
    if(!row||row.household_id!==householdId||!Number.isInteger(Number(row.revision)))return;
    if(current&&Number(row.revision)<=Number(current.revision))return;
    const snapshot=validateSnapshot(row.snapshot);
    current={revision:Number(row.revision),snapshot};
    applyRemote(copy(snapshot),current.revision);
  }
  async function load(){
    const {data,error}=await client.from("wathinwa_snapshots")
      .select("household_id,snapshot,revision,updated_at").eq("household_id",householdId).maybeSingle();
    if(error)throw error;
    if(!data)throw Error("Cloud record does not exist or access has not been granted.");
    accept(data);ready=true;status("synced");
  }
  return {
    async start(){
      active=true;status("connecting");
      try{
        await load();
        channel=client.channel("wathinwa-full-state:"+householdId)
          .on("postgres_changes",{event:"UPDATE",schema:"public",table:"wathinwa_snapshots",filter:"household_id=eq."+householdId},e=>{
            try{accept(e.new);status("synced");}catch(err){ready=false;status("error",err.message);}
          }).subscribe(value=>{
            if(value==="SUBSCRIBED")void load().catch(e=>{ready=false;status("offline",e.message);});
            else if(["CHANNEL_ERROR","TIMED_OUT","CLOSED"].includes(value)){ready=false;status("offline","Cloud connection interrupted.");}
          });
      }catch(e){ready=false;status("offline",e.message);throw e;}
    },
    async refresh(){try{await load();}catch(e){ready=false;status("offline",e.message);throw e;}},
    async save(proposed,expectedRevision=current?.revision){
      if(!active||!ready||!current)throw Error("Cloud unavailable. Reconnect before making changes.");
      if(saving)throw Error("A cloud update is already in progress.");
      if(expectedRevision!==current.revision)throw Error("The record changed on another device. Review the latest version before retrying.");
      const snapshot=validateSnapshot(proposed);
      saving=true;status("saving");
      try{
        const {data,error}=await client.from("wathinwa_snapshots").update({snapshot})
          .eq("household_id",householdId).eq("revision",expectedRevision)
          .select("household_id,snapshot,revision,updated_at").maybeSingle();
        if(error)throw error;
        if(!data){await load();throw Error("Another device changed the record. Review the latest version and retry.");}
        accept(data);status("synced");return copy(current);
      }catch(e){status("error",e.message);throw e;}
      finally{saving=false;}
    },
    getCurrent(){return current?copy(current):null;},
    async stop(){active=false;ready=false;if(channel)await client.removeChannel(channel);status("offline");}
  };
}
