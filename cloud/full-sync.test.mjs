import assert from 'node:assert/strict';
import {createCloudSnapshotSync,validateSnapshot} from './full-sync.mjs';
const householdId='test-household';
let row={household_id:householdId,revision:1,snapshot:{__receipt:'receipt-v2',__items:[],__removed:[],__contributed:50000,E1:{done:true,mode:'total',value:'1199'}}};
const listeners=[];
let network=true;
function client(){
  let filter={},newData=null;
  const query={
    select(){return query},eq(k,v){filter[k]=v;return query},
    update(data){newData=data;return query},
    async maybeSingle(){
      if(!network)return {error:Error('Unavailable')};
      if(filter.household_id!==householdId)return {data:null};
      if(!newData)return {data:structuredClone(row)};
      if(filter.revision!==row.revision)return {data:null};
      row={...row,snapshot:structuredClone(newData.snapshot),revision:row.revision+1};
      for(const l of listeners)l({new:structuredClone(row)});
      return {data:structuredClone(row)};
    }
  };
  return {from(){filter={};newData=null;return query},channel(){return {on(event,config,cb){listeners.push(cb);return this},subscribe(){return this}}},async removeChannel(){}};
}
let a,b;
const one=createCloudSnapshotSync({client:client(),householdId,applyRemote:v=>a=v});
const two=createCloudSnapshotSync({client:client(),householdId,applyRemote:v=>b=v});
await one.start();await two.start();
assert.equal(a.__contributed,50000);assert.equal(b.E1.value,'1199');
const revision=one.getCurrent().revision;
const next=structuredClone(a);
next.__contributed=55000;
next.__items.push({id:'X-bread',name:'Bread',unit:'loaves',units:2,budget:200,quantity:'2 loaves'});
next['X-bread']={done:true,mode:'total',value:'240'};
next.__removed=['E1'];
await one.save(next,revision);
assert.deepEqual(a,b);
assert.equal(b.__contributed,55000);
assert.equal(b['X-bread'].value,'240');
assert.deepEqual(b.__removed,['E1']);
await assert.rejects(two.save(next,revision),/changed on another device/);
const three=createCloudSnapshotSync({client:client(),householdId,applyRemote:v=>assert.deepEqual(v,b)});
await three.start();
network=false;
await assert.rejects(one.save({...a,__contributed:60000}),/Unavailable/);
assert.equal(row.snapshot.__contributed,55000);
assert.throws(()=>validateSnapshot({...a,__contributed:-1}),/Invalid/);
console.log('PASS cloud-only snapshot simulation: contribution, extra item, actual price, archives, second and third device, stale update rejection, failed network save');
