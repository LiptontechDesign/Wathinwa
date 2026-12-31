import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {timingSafeEqual} from "node:crypto";
let blob=null,version=0,conflict=null;
class BlobPreconditionFailedError extends Error {}
async function get(){return blob?{statusCode:200,stream:new Response(blob.body).body,blob:{etag:blob.etag}}:null;}
async function put(p,body,opts){
  if(conflict){blob={body:JSON.stringify(conflict),etag:String(++version)};conflict=null;}
  if(opts.ifMatch&&opts.ifMatch!==blob?.etag)throw new BlobPreconditionFailedError();
  if(!opts.allowOverwrite&&blob)throw new Error("Blob already exists");
  blob={body,etag:String(++version)};
}
const src=readFileSync(new URL("../api/shopping.mjs",import.meta.url),"utf8").replace(/^import .*;\n/gm,"").replace(/export async function/g,"async function")+"\n globalThis.handlers={GET,POST};";
const ctx={get,put,BlobPreconditionFailedError,timingSafeEqual,Buffer,Response,Request,process:{env:{WATHINWA_SHARE_TOKEN:"abcdefghijklmnopqrstuvwx12345678"}}};
vm.createContext(ctx);vm.runInContext(src,ctx);
const {GET,POST}=ctx.handlers;
const headers={"Authorization":"Bearer "+ctx.process.env.WATHINWA_SHARE_TOKEN,"Content-Type":"application/json"};
const rec=(value,done=true)=>({done,mode:"total",value:String(value)});
const req=(method,body,auth=true)=>new Request("https://example.com/api/shopping",{method,headers:auth?headers:{},...(body?{body:JSON.stringify(body)}:{})});
assert.equal((await GET(req("GET",null,false))).status,401);
assert.equal((await POST(req("POST",{changes:{B1:rec(10)}},false))).status,401);
assert.deepEqual(await (await GET(req("GET"))).json(),{state:null});
assert.deepEqual(await (await POST(req("POST",{seed:{A1:rec(100)}}))).json(),{state:{A1:rec(100)}});
assert.deepEqual(await (await POST(req("POST",{seed:{B1:rec(1)}}))).json(),{state:{A1:rec(100)}});
assert.deepEqual(await (await POST(req("POST",{changes:{B1:rec(20)}}))).json(),{state:{A1:rec(100),B1:rec(20)}});
conflict={A1:rec(100),B1:rec(20),B2:rec(30)};
assert.deepEqual(await (await POST(req("POST",{changes:{C1:rec(40)}}))).json(),{state:{A1:rec(100),B1:rec(20),B2:rec(30),C1:rec(40)}});
assert.equal((await POST(req("POST",{changes:{X1:rec(1)}}))).status,400);
assert.deepEqual(await (await GET(req("GET"))).json(),{state:{A1:rec(100),B1:rec(20),B2:rec(30),C1:rec(40)}});
console.log("PASS: private-link auth, first-phone seed, cross-phone read, per-item merge, concurrent write retry, invalid item rejection.");
