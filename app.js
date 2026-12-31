"use strict";
const ITEMS=CATEGORIES.flatMap(c=>c.items);
const BY_ID=Object.fromEntries(ITEMS.map(i=>[i.id,i]));
const BUYABLE=ITEMS.filter(i=>!i.provided);
const CASH_BUDGET=BUYABLE.reduce((sum,i)=>sum+i.budget,0);
const STORAGE_KEY="wathinwa-shopping-2026-v1";
const byId=id=>document.getElementById(id);
const currency=new Intl.NumberFormat("en-KE",{maximumFractionDigits:2});
const money=n=>"KSh "+currency.format(n);
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const fixedUnitText=item=>{
  const u=item.unit;
  const label=item.units===1||u==="kg"||u==="kg shelled"?u:u==="bunch"?"bunches":u+"s";
  return item.units+" "+label;
};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const validAmount=v=>v!==""&&v!==null&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=0;
function normalize(raw){
  const out={};
  if(!raw||typeof raw!=="object")return out;
  for(const item of BUYABLE){
    const x=raw[item.id];
    if(!x||typeof x!=="object")continue;
    out[item.id]={done:x.done===true,mode:x.mode==="unit"?"unit":"total",value:validAmount(x.value)?String(x.value):""};
  }
  return out;
}
let storageOK=true;
let state={};
const RECEIPT_VERSION="kenol-2026-12-31";
const savedState=()=>JSON.stringify({...state,__receipt:RECEIPT_VERSION});
function importReceipt(raw){
  const next=normalize(raw);
  if(raw?.__receipt===RECEIPT_VERSION)return next;
  // Receipt totals are authoritative for these items; retain all other saved purchases.
  for(const [id,[total]] of Object.entries(KENOL_RECEIPT))
    next[id]={done:true,mode:"total",value:String(total)};
  next.F5={done:false,mode:"total",value:""};
  return next;
}
try{
  const raw=JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}");
  state=importReceipt(raw);
  if(raw?.__receipt!==RECEIPT_VERSION){
    if(Object.keys(raw||{}).length)localStorage.setItem(STORAGE_KEY+"-before-kenol-receipt",JSON.stringify(raw));
    localStorage.setItem(STORAGE_KEY,savedState());
  }
}catch(e){
  if(!Object.keys(state).length)state=importReceipt({});
  storageOK=false;
}

/* Shared shopping state. The private link's token never goes to GitHub or local logs. */
const SHARE_KEY=STORAGE_KEY+"-shared-token";
const PENDING_KEY=STORAGE_KEY+"-shared-pending";
const EMPTY_RECORD={done:false,mode:"total",value:""};
let shareToken="",pending={},syncing=false,cloudReady=false,cloudError="",syncTimer;
try{
  const supplied=new URLSearchParams(location.hash.slice(1)).get("share");
  if(supplied&&/^[A-Za-z0-9_-]{24,128}$/.test(supplied)){
    shareToken=supplied;
    if(localStorage.getItem(SHARE_KEY)!==supplied)localStorage.removeItem(PENDING_KEY);
    localStorage.setItem(SHARE_KEY,supplied);
  }else shareToken=localStorage.getItem(SHARE_KEY)||"";
  if(shareToken)pending=normalize(JSON.parse(localStorage.getItem(PENDING_KEY)||"{}"));
}catch{}
let lastSaved=normalize(state);
const recordFor=(records,id)=>records[id]||EMPTY_RECORD;
function queueChanges(){
  for(const item of BUYABLE){
    const next=recordFor(state,item.id),before=recordFor(lastSaved,item.id);
    if(JSON.stringify(next)!==JSON.stringify(before))pending[item.id]={...next};
  }
  lastSaved=normalize(state);
  try{localStorage.setItem(PENDING_KEY,JSON.stringify(pending));}catch{}
  clearTimeout(syncTimer);
  syncTimer=setTimeout(syncCloud,350);
}
function cacheState(){
  try{localStorage.setItem(STORAGE_KEY,savedState());storageOK=true;}catch{storageOK=false;}
}
function adoptShared(remote){
  const next={...normalize(remote),...pending};
  const changed=JSON.stringify(next)!==JSON.stringify(state);
  state=next;lastSaved=normalize(state);cacheState();
  if(changed){
    // Do not interrupt a price field, confirmation dialog or active hold.
    if(document.activeElement?.matches(".price-input")||guard.open||hold){
      refreshSummary();deferredRender=true;
    }else render();
  }
}
let deferredRender=false;
async function syncCloud(){
  if(!shareToken||syncing||document.hidden)return;
  syncing=true;updateStorage();
  const sent={...pending};
  try{
    const headers={"Authorization":"Bearer "+shareToken,"Content-Type":"application/json"};
    let res;
    if(Object.keys(sent).length||!cloudReady){
      res=await fetch("api/shopping",{method:"POST",headers,body:JSON.stringify({seed:normalize(state),changes:sent}),cache:"no-store"});
    }else res=await fetch("api/shopping",{headers,cache:"no-store"});
    if(!res.ok)throw new Error(res.status===401?"Invalid family link":"Not connected");
    const result=await res.json();
    if(!result.state || typeof result.state!=="object")throw new Error("No shared data");
    for(const id of Object.keys(sent)){
      if(JSON.stringify(pending[id])===JSON.stringify(sent[id]))delete pending[id];
    }
    try{localStorage.setItem(PENDING_KEY,JSON.stringify(pending));}catch{}
    cloudReady=true;cloudError="";adoptShared(result.state);
  }catch(e){cloudError=e.message==="Invalid family link"?"Invalid family link":"Offline — changes kept on this phone";}
  finally{syncing=false;updateStorage();if(Object.keys(pending).length&&!cloudError){clearTimeout(syncTimer);syncTimer=setTimeout(syncCloud,350);}}
}
function flushDeferred(){
  if(deferredRender&&!document.activeElement?.matches(".price-input")&&!guard.open&&!hold){deferredRender=false;render();}
}

let filter="all", query="", kenol=false;
const STORE_ITEMS=BUYABLE.filter(i=>KENOL[i.id]);
const inScope=i=>!kenol||Boolean(KENOL[i.id]);
const localPhoto=i=>"photos/"+i.id+".webp";
const photo=i=>CATALOG_PHOTOS[i.id]||localPhoto(i);
const displayName=i=>i.id==="F5"?"Drinking water (maji)":i.name;
const pack=i=>i.quantity;

const get=item=>state[item.id]||{done:false,mode:"total",value:""};
const totalFor=(item,record=get(item))=>validAmount(record.value)?round(Number(record.value)*(record.mode==="unit"?item.units:1)):null;
const done=item=>item.provided||get(item).done;
function stats(){
  const bought=BUYABLE.filter(i=>get(i).done);
  const priced=bought.filter(i=>totalFor(i)!==null);
  return {bought:bought.length,unpriced:bought.length-priced.length,spent:round(priced.reduce((s,i)=>s+totalFor(i),0))};
}
function persist(){
  try{localStorage.setItem(STORAGE_KEY,savedState());storageOK=true}
  catch(e){storageOK=false}
  if(shareToken)queueChanges();
  updateStorage();
}
function updateStorage(){
  if(shareToken){
    const pendingCount=Object.keys(pending).length;
    const label=cloudError||(pendingCount||syncing?"Syncing…":cloudReady?"Shared · up to date":"Connecting…");
    byId("save-state").textContent=cloudError|| (cloudReady&&!pendingCount&&!syncing?"Shared shopping progress is up to date.":label);
    byId("bottom-save").textContent=label;
    for(const id of ["save-state","bottom-save"])byId(id).classList.toggle("warn",!!cloudError);
    return;
  }
  byId("save-state").textContent=storageOK?"Your progress is saved on this device.":"Storage is unavailable. Export your shopping record before leaving.";
  byId("bottom-save").textContent=storageOK?"Saved on device":"Not saved";
  byId("save-state").classList.toggle("warn",!storageOK);
  byId("bottom-save").classList.toggle("warn",!storageOK);
}
function refreshSummary(){
  const s=stats(), pct=Math.round(100*s.bought/BUYABLE.length), remaining=round(CASH_BUDGET-s.spent);
  byId("spent").textContent=money(s.spent);
  byId("remaining").textContent=money(Math.abs(remaining));
  byId("remaining").classList.toggle("over",remaining<0);
  byId("balance-label").textContent=remaining<0?"Over cash budget":"Cash remaining";
  byId("progress-label").textContent=s.bought+" of "+BUYABLE.length+" items bought";
  byId("pct").textContent=pct+"%";
  byId("progress-fill").style.width=pct+"%";
  document.querySelector(".progress-track").setAttribute("aria-valuenow",String(s.bought));
  byId("unpriced-count").hidden=s.unpriced===0;
  byId("unpriced-count").textContent=s.unpriced+" bought without a price";
  const picked=STORE_ITEMS.filter(i=>get(i).done);
  const count=kenol?picked.length:s.bought;
  const size=kenol?STORE_ITEMS.length:BUYABLE.length;
  byId("left").textContent=(STORE_ITEMS.length-picked.length)+" left";
  byId("all-count").textContent=kenol?size:ITEMS.length;
  byId("pending-count").textContent=size-count;
  byId("done-count").textContent=count;
  byId("receipt-summary").hidden=!kenol;
  byId("scope").textContent=kenol?"Carrefour Kenol":"Shopping list";
  byId("subtotal-label").textContent=kenol?"Carrefour spent":"Overall spent";
  byId("bottom-spent").textContent=money(kenol?picked.reduce((n,i)=>n+(totalFor(i)??0),0):s.spent);
  byId("bottom-count").textContent=count+" / "+size+" bought";
}
const tick='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg>';
function match(item){
  if(!inScope(item))return false;
  if(filter==="pending"&&done(item))return false;
  if(filter==="done"&&(item.provided||!get(item).done))return false;
  return !query||(item.name+" "+displayName(item)+" "+pack(item)+" "+(KENOL[item.id]||"")+" "+(KENOL_RECEIPT[item.id]?.[1]||"")).toLowerCase().includes(query);
}
function rowHTML(item){
  const rec=get(item), paid=totalFor(item,rec), checked=done(item);
  const status=item.provided?"":rec.done&&paid===null?" · Price needed":!rec.done&&paid!==null?" · Price entered":"";
  const label=esc(displayName(item));
  const maker=(kenol||KENOL_RECEIPT[item.id])?'<span class="maker">'+esc(KENOL[item.id])+'</span>':"";
  const reference=RECEIPT_REFERENCE_ONLY.has(item.id)?'<span class="reference-photo">Reference photo</span>':"";
  const receipt=KENOL_RECEIPT[item.id];
  const breakdown=receipt&&rec.done&&paid===receipt[0]?'<div class="receipt-detail">'+esc(receipt[1])+'</div>':"";
  let right;
  if(item.provided){
    right='<div class="provided-tag">Provided</div><div class="provided-money">No cash cost</div>';
  }else if(rec.done){
    right='<strong class="paid">'+(paid===null?"Price needed":money(paid))+'</strong>'+
      '<button type="button" class="edit" data-action="edit" aria-label="Edit price for '+label+'"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4"/></svg>'+(paid===null?"Add price":"Edit price")+'</button>';
  }else{
    right=(rec.mode==="unit"?'<div class="unit-label">Price per '+esc(item.unit)+'</div>':'<div class="unit-label">Total paid</div>')+
    '<label class="price-input-wrap"><span class="currency">KSh</span><input class="price-input" type="number" step="any" min="0" inputmode="decimal" autocomplete="off" aria-label="'+(rec.mode==="unit"?"Actual price per "+esc(item.unit):"Actual total paid")+' for '+label+'" value="'+esc(rec.value)+'" placeholder="0"></label>'+
    (rec.mode==="unit"?'<div class="mode-detail">'+esc(fixedUnitText(item))+' · <span class="actual-total">'+(paid===null?"Total —":money(paid))+'</span></div>':'')+
    '<button type="button" class="price-mode" data-action="mode">'+(rec.mode==="unit"?"Use total price":"Use unit price")+'</button>';
  }
  return '<article class="item'+(checked?" done":"")+(item.provided?" provided":"")+'" data-item="'+item.id+'"><div class="row">'+
    '<button class="check" type="button" '+(item.provided?'disabled aria-label="Already provided"':'role="checkbox" aria-checked="'+rec.done+'" aria-label="Mark '+label+' '+(rec.done?"as pending. Hold for 1.5 seconds or press Enter to confirm":"bought")+'" data-action="toggle"')+'><span>'+tick+'</span></button>'+
    '<button class="product-photo" type="button" data-action="photo" aria-label="View photo of '+label+'"><img loading="lazy" src="'+esc(photo(item))+'" alt=""></button>'+
    '<div class="item-info" '+(item.provided?'':'data-action="toggle"')+'><p class="name">'+label+'</p>'+maker+'<p class="qty">'+esc(pack(item))+'</p>'+breakdown+reference+'<div class="budget'+(rec.done&&!item.provided&&paid===null?" missing":"")+'">Est. '+money(item.budget)+esc(status)+'</div></div>'+
    '<div class="price-box">'+right+'</div></div></article>';
}
function render(){
  stopHold();
  const displayed=CATEGORIES.map(cat=>({...cat,items:cat.items.filter(match)})).filter(c=>c.items.length);
  byId("list").innerHTML=displayed.map(cat=>{
    const full=CATEGORIES.find(c=>c.id===cat.id);
    const budget=full.items.filter(i=>!i.provided&&inScope(i)).reduce((a,i)=>a+i.budget,0);
    return '<section class="category" data-category="'+cat.id+'"><div class="category-head"><h2>'+esc(cat.name)+'</h2><div class="cat-price">'+money(budget)+'<small>Cash estimate</small></div></div>'+cat.items.map(rowHTML).join("")+'</section>';
  }).join("");
  byId("empty").hidden=displayed.length>0;
  if(!displayed.length){
    const heading=query?"No matching items":filter==="pending"?(kenol?"Carrefour shopping complete!":"All shopping complete!"):filter==="done"?"Nothing bought yet":"Nothing to show";
    byId("empty-title").textContent=heading;
    byId("empty-text").textContent=query?"Try another product or local name.":filter==="pending"?"Every item has been checked off.":filter==="done"?"Tap a checkbox to mark an item as bought.":"";
  }
  refreshSummary();
  updateStorage();
}
function setFilter(next){
  filter=next;
  for(const b of document.querySelectorAll(".tab")){
    b.classList.toggle("active",b.dataset.filter===next);
    b.setAttribute("aria-pressed",String(b.dataset.filter===next));
  }
  render();
}
let timer;
function toast(message){
  const t=byId("toast");
  t.textContent=message;t.classList.add("show");
  clearTimeout(timer);timer=setTimeout(()=>t.classList.remove("show"),2300);
}
function updateRow(item, row){
  const rec=get(item), paid=totalFor(item,rec);
  const b=row.querySelector(".budget");
  b.textContent="Est. "+money(item.budget)+(rec.done&&paid===null?" · Price needed":!rec.done&&paid!==null?" · Price entered":"");
  b.classList.toggle("missing",rec.done&&paid===null);
  const computed=row.querySelector(".actual-total");
  if(computed)computed.textContent=paid===null?"Total —":"Total "+money(paid);
}
byId("list").addEventListener("click",e=>{
  const action=e.target.closest("[data-action]");
  if(!action)return;
  const row=action.closest("[data-item]"), item=BY_ID[row.dataset.item];
  if(item && action.dataset.action==="photo"){
    byId("photo-large").onerror=function(){this.onerror=null;this.src=localPhoto(item)};
    byId("photo-large").src=photo(item);
    byId("credit").textContent=RECEIPT_REFERENCE_ONLY.has(item.id)?"Reference photo source ↗":KENOL[item.id]?"View on Carrefour Kenya ↗":"Photo source ↗";
    byId("photo-note").textContent=RECEIPT_REFERENCE_ONLY.has(item.id)?"Illustrative photo; actual brand is shown above.":"Packaging may vary.";
    byId("photo-title").textContent=(KENOL[item.id]?KENOL[item.id]+" · ":"")+displayName(item);
    byId("photo-qty").textContent=pack(item)+(item.provided?" · Already provided":"");
    byId("credit").href=PHOTO_SOURCES[item.id];
    byId("preview").showModal();
    return;
  }
  if(!item||item.provided)return;
  const rec={...get(item)};
  if(action.dataset.action==="toggle"){
    if(rec.done){
      if(e.detail===0 && action.classList.contains("check")) openGuard("undo",item);
      else toast("Hold anywhere on this item for 1.5 seconds to unmark.");
      return;
    }
    rec.done=true;state[item.id]=rec;persist();
    if(filter==="all"){row.outerHTML=rowHTML(item);refreshSummary()}
    else render();
    toast(totalFor(item,rec)===null?"Bought — enter the actual price when ready.":"Item bought and price recorded.");
  }else if(action.dataset.action==="edit"){
    openGuard("edit",item);
  }else if(action.dataset.action==="mode"){
    const next=rec.mode==="total"?"unit":"total";
    const paid=totalFor(item,rec);
    rec.mode=next;
    rec.value=paid===null?"":String(next==="unit"?Math.round(paid/item.units*100000000)/100000000:paid);
    state[item.id]=rec;persist();
    row.outerHTML=rowHTML(item);refreshSummary();
  }
});
byId("list").addEventListener("input",e=>{
  if(!e.target.matches(".price-input"))return;
  const row=e.target.closest("[data-item]"),item=BY_ID[row.dataset.item];
  const val=e.target.value;
  if(val!==""&&!validAmount(val)){e.target.setCustomValidity("Enter a non-negative price.");return}
  e.target.setCustomValidity("");
  state[item.id]={...get(item),value:val};
  persist();updateRow(item,row);refreshSummary();
});
byId("list").addEventListener("change",e=>{
  if(e.target.matches(".price-input")&&e.target.value!==""&&!validAmount(e.target.value)){
    e.target.value=get(BY_ID[e.target.closest("[data-item]").dataset.item]).value;e.target.setCustomValidity("");
  }
});
for(const el of document.querySelectorAll(".tab"))el.addEventListener("click",()=>setFilter(el.dataset.filter));
byId("search").addEventListener("input",e=>{query=e.target.value.trim().toLowerCase();render()});
byId("clear-filter").addEventListener("click",()=>{query="";byId("search").value="";setFilter("all")});
function csvCell(value){return '"'+String(value??"").replace(/"/g,'""')+'"'}
byId("export").addEventListener("click",()=>{
  document.querySelector(".options").open=false;
  const rows=[["Category","Item","Quantity","Original budget (KSh)","Estimated cash cost (KSh)","Status","Actual price input mode","Actual price input (KSh)","Actual total paid (KSh)"]];
  for(const cat of CATEGORIES)for(const item of cat.items){
    const rec=get(item),paid=totalFor(item,rec);
    rows.push([cat.name,displayName(item),pack(item),item.budget,item.provided?0:item.budget,item.provided?"Provided":rec.done?"Bought":"To buy",item.provided?"":rec.mode,item.provided?"":rec.value,item.provided?0:rec.done?paid??"":""]);
  }
  const s=stats();rows.push(["","","","44660",CASH_BUDGET,"TOTAL","","",s.spent]);
  const csv="\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"}));
  const a=document.createElement("a");a.href=url;a.download="Wathinwa_Shopping_Record.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
});
window.addEventListener("storage",e=>{
  if(e.key===BACKUP){syncBackup();return}
  if(e.key!==STORAGE_KEY||shareToken)return;
  if(guard.open){guard.close();toast("List updated in another tab. Please try again.")}
  try{state=importReceipt(JSON.parse(e.newValue||"{}"));render()}catch{}
});

const list=byId("list"), guard=byId("guard"), BACKUP=STORAGE_KEY+"-backup";
const panel=byId("hold-panel");
list.addEventListener("error",e=>{
  const img=e.target;
  if(img.tagName!=="IMG"||img.dataset.fallback)return;
  const item=BY_ID[img.closest("[data-item]").dataset.item];
  if(item&&CATALOG_PHOTOS[item.id]){
    img.dataset.fallback="true";img.src=localPhoto(item);
  }
},true);
function chooseStore(next){
  if(next===kenol)return;
  kenol=next;
  byId("full").setAttribute("aria-pressed",String(!next));
  byId("kenol").setAttribute("aria-pressed",String(next));
  query="";byId("search").value="";
  setFilter("all");
  const filters=document.querySelector(".filters");
  if(filters.getBoundingClientRect().top<=1)filters.scrollIntoView({block:"start"});
}
byId("full").onclick=()=>chooseStore(false);
byId("kenol").onclick=()=>chooseStore(true);
let hold=null, blockClick=false;
list.addEventListener("click",e=>{
  if(blockClick && e.detail>0){
    e.preventDefault();e.stopImmediatePropagation();
    blockClick=false;
  }
},true);
function stopHold(){
  if(!hold)return;
  clearTimeout(hold.timer);
  clearTimeout(hold.preview);
  panel.hidden=true;
  hold.row.classList.remove("holding");
  hold=null;
}
function unmark(item){
  state[item.id]={...get(item),done:false};
  persist();render();
  toast(totalFor(item)===null?"Moved back to To buy.":"Moved back to To buy. Price kept.");
}
list.addEventListener("pointerdown",e=>{
  stopHold();
  blockClick=false;
  const row=e.target.closest(".item.done:not(.provided)");
  if(!row||!e.isPrimary||e.button!==0)return;
  const item=BY_ID[row.dataset.item];
  if(!item||!get(item).done)return;
  // Keep ordinary taps targeted at the photo, checkbox or price button.
  e.target.setPointerCapture(e.pointerId);
  const preview=setTimeout(()=>{
    blockClick=true;
    row.classList.add("holding");
    byId("toast").classList.remove("show");
    byId("hold-title").textContent=displayName(item);
    panel.classList.toggle("below",e.clientY<Math.min(190,window.innerHeight/2));
    panel.hidden=false;
  },180);
  const timer=setTimeout(()=>{
    stopHold();
    if(!row.isConnected||document.hidden||!get(item).done)return;
    unmark(item);
    navigator.vibrate?.(35);
  },1500);
  hold={timer,preview,row,id:e.pointerId,x:e.clientX,y:e.clientY};
});
list.addEventListener("pointermove",e=>{
  if(hold&&e.pointerId===hold.id&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>12)stopHold();
});
list.addEventListener("contextmenu",e=>{
  if(e.target.closest(".item.done:not(.provided)"))e.preventDefault();
});
for(const type of ["pointerup","pointercancel","lostpointercapture","scroll","pagehide"])
  window.addEventListener(type,stopHold,true);
window.addEventListener("blur",stopHold);
document.addEventListener("visibilitychange",stopHold);

let operation,selected,mode;
const amount=byId("amount"), word=byId("word"), apply=byId("apply");
function updateDraft(){
  const unit=mode==="unit";
  document.querySelector('label[for="amount"]').textContent=unit?"KSh per "+selected.unit:"Total paid (KSh)";
  byId("switch-mode").textContent=unit?"Use total price":"Use unit price";
  const total=totalFor(selected,{mode,value:amount.value});
  byId("computed").textContent=total===null?"Enter the amount paid.":"Total "+money(total);
  apply.disabled=total===null;
}
amount.oninput=updateDraft;
byId("switch-mode").onclick=()=>{
  const paid=totalFor(selected,{mode,value:amount.value});
  mode=mode==="unit"?"total":"unit";
  amount.value=paid===null?"":mode==="unit"?Math.round(paid/selected.units*1e8)/1e8:paid;
  updateDraft();
};
function openGuard(kind,item){
  stopHold();
  operation=kind;selected=item;
  const edit=kind==="edit",reset=kind==="reset";
  byId("editing").hidden=!edit;
  amount.disabled=!edit;
  byId("reset-label").hidden=!reset;
  word.value="";word.disabled=!reset;
  apply.disabled=reset;
  apply.classList.toggle("danger",reset);
  const [title,info,submit]={
    edit:["Edit price",item?displayName(item)+" · "+pack(item):"","Save price"],
    undo:["Move back to To buy?",item?.name+" will keep its recorded price.","Unmark"],
    reset:["Reset shopping progress?","This clears ticks and prices. A copy will replace the previous backup on this device.","Reset list"],
    restore:["Restore the last reset?","This replaces current progress with the saved copy.","Restore"]
  }[kind];
  byId("guard-title").textContent=title;
  byId("guard-info").textContent=info;
  apply.textContent=submit;
  if(edit){
    const rec=get(item);
    mode=rec.mode;amount.value=rec.value;updateDraft();
  }
  guard.showModal();
  if(edit){amount.focus();amount.select()}
  if(reset)word.focus();
}
word.oninput=()=>apply.disabled=word.value!=="RESET";
byId("cancel").onclick=()=>guard.close();
function backup(){
  try{return normalize(JSON.parse(localStorage.getItem(BACKUP)||"{}"))}catch{return {}}
}
function hasProgress(data){
  return Object.values(data).some(r=>r.done||r.value!=="");
}
function syncBackup(){byId("restore").hidden=!hasProgress(backup())}
for(const kind of ["restore","reset"])byId(kind).onclick=()=>{
  document.querySelector(".options").open=false;
  if(kind==="reset"&&!hasProgress(state))return toast("The list is already clear.");
  openGuard(kind);
};
byId("guard-form").onsubmit=e=>{
  e.preventDefault();
  if(apply.disabled)return;
  if(operation==="edit"){
    if(!validAmount(amount.value))return;
    state[selected.id]={done:true,value:amount.value,mode};
    persist();render();toast(storageOK?"Price saved.":"Price changed in this tab only.");
  }else if(operation==="undo"){
    unmark(selected);
  }else{
    const reset=operation==="reset";
    if(reset&&word.value!=="RESET")return;
    const next=reset?{}:backup();
    guard.close();
    if(!reset&&!hasProgress(next))return toast("No backup available.");
    try{
      if(hasProgress(state))localStorage.setItem(BACKUP,JSON.stringify(state));
      localStorage.setItem(STORAGE_KEY,JSON.stringify({...next,__receipt:RECEIPT_VERSION}));
    }catch{return toast("Storage unavailable. Your current list is unchanged.")}
    state=next;storageOK=true;
    if(shareToken)queueChanges();
    query="";byId("search").value="";setFilter("all");syncBackup();
    toast(reset?"List reset. Restore from the menu.":"Progress restored.");
  }
  guard.close();
};
syncBackup();
render();
if(shareToken){
  syncCloud();
  setInterval(()=>{flushDeferred();syncCloud()},15000);
  window.addEventListener("focus",syncCloud);
  window.addEventListener("online",syncCloud);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)syncCloud()});
  document.addEventListener("focusout",()=>setTimeout(flushDeferred,100));
  guard.addEventListener("close",()=>setTimeout(flushDeferred,100));
}
