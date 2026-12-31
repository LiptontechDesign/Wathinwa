import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { timingSafeEqual } from "node:crypto";
const PATH = "wathinwa/family-shopping.json";
const IDS = new Set(["A1","B1","B2","B3","B4","B5","B6","B7","B8","B9","B10","B11","B12","B13","C1","C2","D1","D2","D3","D4","E1","E2","E3","E4","E5","F1","F2","F3","F4","F5","G1","G2","G3","G5","H1","H2","H3"]);
const reply = (value, status=200) => Response.json(value,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
function authorized(req){
  const expected=process.env.WATHINWA_SHARE_TOKEN;
  if(!expected || expected.length<24) return false;
  const actual=req.headers.get("authorization")||"";
  const a=Buffer.from(actual),b=Buffer.from("Bearer "+expected);
  return a.length===b.length && timingSafeEqual(a,b);
}
function checked(input){
  if(!input || typeof input!=="object" || Array.isArray(input))throw new Error("Invalid shopping data");
  const result={};
  for(const [id,rec] of Object.entries(input)){
    if(!IDS.has(id)||!rec||typeof rec!=="object"||typeof rec.done!=="boolean"||!["total","unit"].includes(rec.mode)||typeof rec.value!=="string"||rec.value.length>32|| (rec.value!==""&&(!/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(rec.value)||!Number.isFinite(Number(rec.value))||Number(rec.value)<0||Number(rec.value)>1000000)))throw new Error("Invalid item");
    result[id]={done:rec.done,mode:rec.mode,value:rec.value};
  }
  return result;
}
async function current(){
  const blob=await get(PATH,{access:"private",useCache:false});
  if(!blob)return null;
  if(blob.statusCode!==200||!blob.stream)throw new Error("Read failed");
  return {state:checked(await new Response(blob.stream).json()),etag:blob.blob.etag};
}
export async function GET(req){
  if(!authorized(req))return reply({error:"Invalid family link"},401);
  try {const old=await current();return reply({state:old?.state??null});}
  catch{return reply({error:"Shared storage unavailable"},503);}
}
export async function POST(req){
  if(!authorized(req))return reply({error:"Invalid family link"},401);
  let seed,changes;
  try{
    const raw=await req.text();
    if(raw.length>20000)return reply({error:"Request too large"},413);
    const body=JSON.parse(raw);
    seed=checked(body.seed??{});
    changes=checked(body.changes??{});
  }catch{return reply({error:"Invalid shopping data"},400);}
  try{
    for(let n=0;n<5;n++){
      const old=await current();
      const state={...(old?.state??seed),...changes};
      if(old&&!Object.keys(changes).length)return reply({state:old.state});
      try{
        await put(PATH,JSON.stringify(state),{access:"private",contentType:"application/json",addRandomSuffix:false,...(old?{allowOverwrite:true,ifMatch:old.etag}:{allowOverwrite:false})});
        return reply({state});
      }catch(e){
        if(e instanceof BlobPreconditionFailedError || String(e?.message||'').toLowerCase().includes('already exists'))continue;
        throw e;
      }
    }
    return reply({error:"Concurrent update; retry"},409);
  }catch{return reply({error:"Shared storage unavailable"},503);}
}
