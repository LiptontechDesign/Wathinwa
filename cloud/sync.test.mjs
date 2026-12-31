import assert from "node:assert/strict";
import {createShoppingSync} from "./sync.mjs";
const wait = () => new Promise(resolve=>setTimeout(resolve,15));
const rows=new Map([["D3",{household_id:"family",item_id:"D3",revision:1,bought:false,mode:"total",value:null}],["F1",{household_id:"family",item_id:"F1",revision:1,bought:true,mode:"total",value:840}]]);
const subscriptions=new Set(); let online=true;
const createClient=()=>({
  from(){ let patch,id,rev;return {
    select(){return this},
    update(p){patch=p;return this},
    eq(k,v){if(k==="item_id")id=v;if(k==="revision")rev=v;return this},
    then(resolve){resolve(online?{data:[...rows.values()].map(r=>({...r})),error:null}:{error:new Error("Offline")})},
    async maybeSingle(){
      if(!online)return{error:new Error("Offline")};
      let old=rows.get(id);if(old.revision!==rev)return{data:null};
      let row={...old,...patch,revision:old.revision+1};rows.set(id,row);
      for(const sub of subscriptions) sub({new:{...row}});
      return{data:{...row},error:null};
    }
  }},
  channel(){return{on(type,filter,fn){this.fn=fn;return this},subscribe(fn){subscriptions.add(this.fn);fn("SUBSCRIBED");return this}}},
  async removeChannel(channel){subscriptions.delete(channel.fn)}
});
function newDevice(user,mem=new Map()){
  let local={}, status={};
  const sync=createShoppingSync({client:createClient(),householdId:"family",userId:user,allowedIds:["D3","F1"],storage:{getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)},applyRemote:(id,r)=>{local[id]=r},status:s=>{status=s}});
  return {sync,mem,local:()=>local,status:()=>status};
}
const a=newDevice("alice"), b=newDevice("bob");
await a.sync.start();await b.sync.start();
assert.equal(a.local().F1.value,"840");assert.equal(b.local().F1.done,true);
a.sync.record("D3",{done:true,mode:"unit",value:"180"});await wait();
assert.equal(b.local().D3.value,"180");
assert.equal(a.status().pending,0);
online=false;
a.sync.record("D3",{done:true,mode:"unit",value:"185"});await wait();
assert.equal(a.status().pending,1);
await a.sync.stop();
online=true;
b.sync.record("D3",{done:true,mode:"unit",value:"190"});await wait();
const resumed=newDevice("alice",a.mem);
await resumed.sync.start();await wait();
assert.deepEqual(resumed.status().conflicts,["D3"]);
assert.equal(rows.get("D3").value,190);
resumed.sync.resolve("D3","device");await wait();
assert.equal(rows.get("D3").value,185);
assert.equal(b.local().D3.value,"185");
await resumed.sync.stop();await b.sync.stop();
console.log("PASS: two devices, receipt load, realtime update, offline queue reload, conflict detected and deliberately resolved");
