"use strict";
const BASE_ITEMS=CATEGORIES.flatMap(c=>c.items);
const CASH_BUDGET=BASE_ITEMS.filter(i=>!i.provided).reduce((sum,i)=>sum+i.budget,0);
const INITIAL_CONTRIBUTIONS=50000, CONTRIBUTION_TARGET=70000;
let contributed=INITIAL_CONTRIBUTIONS;
let customItems=[], removedIds=new Set(), ITEMS, BY_ID, BUYABLE, STORE_ITEMS, ACTIVE_CATEGORIES;
function rebuildCatalog(){
  ACTIVE_CATEGORIES=[...CATEGORIES,{id:"X",name:"Additional items",items:customItems}];
  ITEMS=ACTIVE_CATEGORIES.flatMap(c=>c.items);
  BY_ID=Object.fromEntries(ITEMS.map(i=>[i.id,i]));
  BUYABLE=ITEMS.filter(i=>!i.provided&&!removedIds.has(i.id));
  STORE_ITEMS=BUYABLE.filter(i=>KENOL[i.id]||i.kenol);
}
const UNIT_DEFINITIONS={piece:"pieces",kg:"kg",g:"g",L:"L",ml:"ml",loaf:"loaves",packet:"packets",bottle:"bottles",carton:"cartons",crate:"crates",bunch:"bunches",bag:"bags",box:"boxes",jerrican:"jerricans",tin:"tins",jar:"jars",roll:"rolls",tray:"trays",dozen:"dozen",item:"items",cup:"cups",bucket:"buckets",pack:"packs",sack:"sacks",bundle:"bundles",head:"heads",bar:"bars",tub:"tubs"};
function canonicalUnit(input){
  const raw=String(input||"").trim().slice(0,40);
  for(const [one,many] of Object.entries(UNIT_DEFINITIONS))if([one.toLowerCase(),many.toLowerCase()].includes(raw.toLowerCase()))return one;
  return /[a-z]/i.test(raw)?raw:"";
}
function quantityText(units,unit){
  const one=canonicalUnit(unit)||"item";
  const label=units===1?one:(UNIT_DEFINITIONS[one]||(/s$/i.test(one)?one:/(ch|sh|x|z)$/i.test(one)?one+"es":/[^aeiou]y$/i.test(one)?one.slice(0,-1)+"ies":one+"s"));
  return new Intl.NumberFormat("en-KE",{maximumFractionDigits:4}).format(units)+" "+label;
}
function sanitizeCustom(x){
  if(!x||typeof x!=="object"||!/^X-[a-z0-9-]{1,80}$/.test(x.id))return null;
  const name=String(x.name||"").trim().slice(0,100), unit=canonicalUnit(x.unit)||"item", units=Number(x.units);
  if(!name||!unit||!Number.isFinite(units)||units<=0||units>100000)return null;
  const budget=Number.isFinite(Number(x.budget))&&Number(x.budget)>=0?Number(x.budget):0;
  return {id:x.id,name,unit,units,quantity:quantityText(units,unit),budget,provided:false,kenol:x.kenol===true};
}
function readCatalog(raw){
  customItems=Array.isArray(raw?.__items)?[...new Map(raw.__items.slice(0,300).map(sanitizeCustom).filter(Boolean).map(i=>[i.id,i])).values()]:[];
  const known=new Set([...BASE_ITEMS,...customItems].map(i=>i.id));
  removedIds=new Set(Array.isArray(raw?.__removed)?raw.__removed.filter(id=>known.has(id)):[]);
  rebuildCatalog();
}
readCatalog({});
const byId=id=>document.getElementById(id);
const currency=new Intl.NumberFormat("en-KE",{maximumFractionDigits:2});
const money=n=>"KSh "+currency.format(n);
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const fixedUnitText=item=>{
  const u=item.unit;
  if(item.id.startsWith("X-"))return quantityText(item.units,u);
  const label=item.units===1||u==="kg"||u==="kg shelled"?u:u==="bunch"?"bunches":u+"s";
  return item.units+" "+label;
};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const validAmount=v=>v!==""&&v!==null&&v!==undefined&&Number.isFinite(Number(v))&&Number(v)>=0;
function validContribution(v){return validAmount(v)&&Number(v)<=1000000000;}
function readContribution(raw){contributed=validContribution(raw?.__contributed)?round(Number(raw.__contributed)):INITIAL_CONTRIBUTIONS;}
function normalize(raw){
  const out={};
  if(!raw||typeof raw!=="object")return out;
  for(const item of ITEMS.filter(i=>!i.provided)){
    const x=raw[item.id];
    if(!x||typeof x!=="object")continue;
    out[item.id]={done:x.done===true,mode:x.mode==="unit"?"unit":"total",value:validAmount(x.value)?String(x.value):""};
  }
  return out;
}
let storageOK=false;
let state={}, cloudBackup={}, cloudReady=false, cloudMessage="Connecting to Supabase…", cloudType="connecting";
const RECEIPT_VERSION="kenol-2026-12-31-verified-v2";
function receiptSnapshot(raw){
  const next=normalize(raw);
  for(const [id,[total]] of Object.entries(KENOL_RECEIPT))
    next[id]={done:true,mode:"total",value:String(total)};
  return next;
}
function fullSnapshot(next=state){
  return {...next,__receipt:RECEIPT_VERSION,__items:customItems,__removed:[...removedIds],__contributed:contributed,__backup:cloudBackup};
}
function readFull(raw){
  readCatalog(raw);readContribution(raw);state=normalize(raw);cloudBackup=normalize(raw.__backup||{});
}
// Supabase is the sole source of shopping data. Never read or write old browser records.
state=receiptSnapshot({});
const cloudStore=makeCloudStore({onRemote:receiveCloud,onStatus:receiveCloudStatus});
function receiveCloud(snapshot){
  if(cloudReady && guard.open){guard.close();toast("Shared list changed. Please reopen the item before editing.")}
  if(cloudReady && byId("add-dialog").open && editingCustomId){byId("add-dialog").close();editingCustomId=null;toast("Shared list changed. Reopen the item to edit.")}
  readFull(snapshot);
  cloudReady=true;
  byId("cloud-loading").hidden=true;
  document.querySelector(".app").inert=false;
  render();syncBackup();
  if(byId("archive-dialog").open)renderArchive();

}
function receiveCloudStatus(status){
  cloudType=status.type;cloudMessage=status.message||"Connecting to Supabase…";
  storageOK=status.type==="synced";
  if(!cloudReady)byId("cloud-loading-message").textContent=cloudMessage;
  if(status.type==="conflict")toast(status.message);
  updateStorage();
}
let filter="all", query="", kenol=false;
const inScope=i=>!kenol||Boolean(KENOL[i.id]||i.kenol);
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
  if(!cloudStore.save(fullSnapshot()))toast("Cloud not yet connected. Please wait.");
  updateStorage();
}
function updateStorage(){
  byId("save-state").textContent=cloudMessage;
  byId("bottom-save").textContent=storageOK?"Cloud saved":cloudType==="saving"?"Saving…":cloudType==="conflict"?"Edit conflict":"Not synced";
  byId("sync-top").textContent=storageOK?"Synced across devices":cloudMessage;
  byId("sync-top").classList.toggle("warn",!storageOK);
  byId("save-state").classList.toggle("warn",!storageOK);
  byId("bottom-save").classList.toggle("warn",!storageOK);
}
function refreshSummary(){
  const s=stats(), pct=BUYABLE.length?Math.round(100*s.bought/BUYABLE.length):100, remaining=round(contributed-s.spent);
  byId("contributed").textContent=money(contributed);
  byId("spent").textContent=money(s.spent);
  byId("remaining").textContent=money(Math.abs(remaining));
  byId("remaining").classList.toggle("over",remaining<0);
  byId("balance-label").textContent=remaining<0?"Contribution shortfall":"Balance remaining";
  byId("collection-target").textContent="Target "+money(CONTRIBUTION_TARGET)+" · "+(contributed>=CONTRIBUTION_TARGET?"Reached":money(CONTRIBUTION_TARGET-contributed)+" outstanding");
  byId("progress-label").textContent=s.bought+" of "+BUYABLE.length+" items bought";
  byId("pct").textContent=pct+"%";
  byId("progress-fill").style.width=pct+"%";
  document.querySelector(".progress-track").setAttribute("aria-valuenow",String(s.bought));
  document.querySelector(".progress-track").setAttribute("aria-valuemax",String(BUYABLE.length));
  byId("unpriced-count").hidden=s.unpriced===0;
  byId("unpriced-count").textContent=s.unpriced+" bought without a price";
  const picked=STORE_ITEMS.filter(i=>get(i).done);
  const count=kenol?picked.length:s.bought;
  const size=kenol?STORE_ITEMS.length:BUYABLE.length;
  byId("left").textContent=(STORE_ITEMS.length-picked.length)+" left";
  byId("all-count").textContent=kenol?size:ITEMS.length-removedIds.size;
  byId("pending-count").textContent=size-count;
  byId("done-count").textContent=count;
  byId("receipt-summary").hidden=!kenol;
  byId("scope").textContent=kenol?"Carrefour Kenol":"Shopping list";
  byId("subtotal-label").textContent=kenol?"Carrefour spent":"Overall spent";
  byId("bottom-spent").textContent=money(kenol?picked.reduce((n,i)=>n+(totalFor(i)??0),0):s.spent);
  byId("bottom-count").textContent=count+" / "+size+" bought";
  refreshCategoryTotals();
  if(byId("summary-dialog").open)renderSpendingReport();
}
const tick='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg>';
function match(item){
  if(removedIds.has(item.id)||!inScope(item))return false;
  if(filter==="pending"&&done(item))return false;
  if(filter==="done"&&(item.provided||!get(item).done))return false;
  return !query||(item.name+" "+displayName(item)+" "+pack(item)+" "+(KENOL[item.id]||"")+" "+(KENOL_RECEIPT[item.id]?.[1]||"")).toLowerCase().includes(query);
}
function itemPriceLabel(item,rec=get(item)){
  if(item.provided)return "";
  const paid=totalFor(item,rec);
  if(rec.done){
    if(paid===null)return "Price not recorded";
    if(item.id.startsWith("X-")&&item.units!==1)return money(round(paid/item.units))+" per "+item.unit;
    return rec.mode==="unit"?"Actual unit price: "+money(Number(rec.value))+" / "+item.unit:"";
  }
  if(paid!==null)return "Price entered · not yet bought";
  return item.id.startsWith("X-")&&!item.budget?"Price not entered":"Est. "+money(item.budget);
}
function categoryTotalsHTML(items){
  const buyable=items.filter(i=>!i.provided);
  const purchased=buyable.filter(i=>get(i).done);
  const pending=buyable.filter(i=>!get(i).done);
  const actual=round(purchased.reduce((sum,i)=>sum+(totalFor(i)??0),0));
  const missing=purchased.filter(i=>totalFor(i)===null).length;
  const estimated=pending.reduce((sum,i)=>sum+(totalFor(i)??i.budget),0);
  const parts=[];
  if(purchased.length)parts.push('<div class="cat-paid">'+money(actual)+'<small>Actual paid'+(missing?' · '+missing+' unpriced':'')+'</small></div>');
  if(pending.length)parts.push('<div class="cat-est">'+money(estimated)+'<small>Pending estimate</small></div>');
  if(!buyable.length)parts.push('<div class="cat-paid">Provided<small>No cash cost</small></div>');
  return parts.join("");
}
function refreshCategoryTotals(){
  for(const section of document.querySelectorAll(".category")){
    const cat=ACTIVE_CATEGORIES.find(c=>c.id===section.dataset.category);
    if(cat){const target=section.querySelector(".cat-price");if(target)target.innerHTML=categoryTotalsHTML(cat.items.filter(match));}
  }
}
function rowHTML(item){
  const rec=get(item), paid=totalFor(item,rec), checked=done(item);

  const label=esc(displayName(item));
  const maker=KENOL[item.id]&&kenol&&!KENOL_RECEIPT[item.id]?'<span class="maker">'+esc(KENOL[item.id])+'</span>':"";
  const reference=RECEIPT_REFERENCE_ONLY.has(item.id)?'<span class="reference-photo">Reference photo</span>':"";
  const receipt=KENOL_RECEIPT[item.id];
  const breakdown=receipt&&rec.done&&paid===receipt[0]?'<div class="receipt-detail">'+esc(receipt[1])+'</div>':"";
  let right;
  if(item.provided){
    right='<div class="provided-tag">Provided</div><div class="provided-money">No cash cost</div>';
  }else if(rec.done){
    right='<div class="unit-label paid-label">Actual paid</div><strong class="paid">'+(paid===null?"Price needed":money(paid))+'</strong>'+
      '<button type="button" class="edit" data-action="edit" aria-label="Edit price for '+label+'"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4"/></svg>'+(paid===null?"Add price":"Edit price")+'</button>';
  }else{
    right=(rec.mode==="unit"?'<div class="unit-label">Price per '+esc(item.unit)+'</div>':'<div class="unit-label">Total paid</div>')+
    '<label class="price-input-wrap"><span class="currency">KSh</span><input class="price-input" type="number" step="any" min="0" inputmode="decimal" autocomplete="off" aria-label="'+(rec.mode==="unit"?"Actual price per "+esc(item.unit):"Actual total paid")+' for '+label+'" value="'+esc(rec.value)+'" placeholder="0"></label>'+
    (rec.mode==="unit"?'<div class="mode-detail">'+esc(fixedUnitText(item))+' · <span class="actual-total">'+(paid===null?"Total —":money(paid))+'</span></div>':'')+
    '<button type="button" class="price-mode" data-action="mode">'+(rec.mode==="unit"?"Use total price":"Use unit price")+'</button>';
  }
  return '<article class="item'+(checked?" done":"")+(item.provided?" provided":"")+'" data-item="'+item.id+'"><div class="row">'+
    '<button class="check" type="button" '+(item.provided?'disabled aria-label="Already provided"':'role="checkbox" aria-checked="'+rec.done+'" aria-label="Mark '+label+' '+(rec.done?"as pending. Hold for 1.5 seconds or press Enter to confirm":"bought")+'" data-action="toggle"')+'><span>'+tick+'</span></button>'+
    (item.id.startsWith("X-")?'<div class="product-photo custom-photo" aria-label="Additional item">＋</div>':'<button class="product-photo" type="button" data-action="photo" aria-label="View photo of '+label+'"><img loading="lazy" src="'+esc(photo(item))+'" alt=""></button>')+
    '<div class="item-info" '+(item.provided?'':'data-action="toggle"')+'><p class="name">'+label+'</p>'+maker+'<p class="qty">'+esc(pack(item))+'</p>'+breakdown+reference+'<div class="budget'+(rec.done&&!item.provided&&paid===null?" missing":"")+'">'+esc(itemPriceLabel(item,rec))+'</div></div>'+
    '<div class="price-box">'+right+(item.id.startsWith("X-")?'<button type="button" class="edit-custom" data-action="edit-custom" aria-label="Edit details for '+label+'">Edit item</button>':'')+'<button type="button" class="remove-item" data-action="remove" aria-label="Remove '+label+'">Remove</button></div></div></article>';
}
function render(){
  stopHold();
  const displayed=ACTIVE_CATEGORIES.map(cat=>({...cat,items:cat.items.filter(match)})).filter(c=>c.items.length);
  byId("list").innerHTML=displayed.map(cat=>{
    return '<section class="category" data-category="'+cat.id+'"><div class="category-head"><h2>'+esc(cat.name)+'</h2><div class="cat-price">'+categoryTotalsHTML(cat.items)+'</div></div>'+cat.items.map(rowHTML).join("")+'</section>';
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
  b.textContent=itemPriceLabel(item,rec);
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
    byId("photo-title").textContent=(KENOL[item.id]&&!KENOL_RECEIPT[item.id]?KENOL[item.id]+" · ":"")+displayName(item);
    byId("photo-qty").textContent=pack(item)+(item.provided?" · Already provided":"");
    byId("credit").href=PHOTO_SOURCES[item.id];
    byId("preview").showModal();
    return;
  }
  if(item&&action.dataset.action==="remove"){openGuard("remove",item);return;}
  if(item&&action.dataset.action==="edit-custom"){openItemForm(item);return;}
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
    toast(totalFor(item,rec)===null?"Bought — enter the actual price when ready.":"Item marked bought · syncing…");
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
  for(const cat of ACTIVE_CATEGORIES)for(const item of cat.items){
    const rec=get(item),paid=totalFor(item,rec);
    rows.push([cat.name,displayName(item),pack(item),item.budget,item.provided?0:item.budget,removedIds.has(item.id)?"Removed":item.provided?"Provided":rec.done?"Bought":"To buy",item.provided?"":rec.mode,item.provided?"":rec.value,item.provided||removedIds.has(item.id)?0:rec.done?paid??"":""]);
  }
  const s=stats();rows.push(["","","","44660",CASH_BUDGET,"TOTAL","","",s.spent]);
  rows.push([],["Contribution summary","Amount (KSh)"],["Total contributions received",contributed],["Actual shopping spent",s.spent],["Balance remaining",round(contributed-s.spent)]);
  const csv="\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"}));
  const a=document.createElement("a");a.href=url;a.download="Wathinwa_Shopping_Record.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
});
// Complete export, including items, archive, checked states, price modes, contributions and receipt version.
function transferRecord(){
  return {format:"wathinwa-shopping-transfer",version:1,exportedAt:new Date().toISOString(),record:fullSnapshot()};
}
byId("export-transfer").onclick=()=>{
  document.querySelector(".options").open=false;
  const blob=new Blob([JSON.stringify(transferRecord(),null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="Wathinwa_Complete_Shopping_Record.json";
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
};
window.addEventListener("beforeunload",e=>{if(cloudStore.pending()){e.preventDefault();e.returnValue="";}});
const list=byId("list"), guard=byId("guard");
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
  if(!row||!e.isPrimary||e.button!==0||e.target.closest(".remove-item,.edit,.edit-custom,.product-photo"))return;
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
  apply.classList.toggle("danger",reset||kind==="remove");
  const [title,info,submit]={
    edit:["Edit price",item?displayName(item)+" · "+pack(item):"","Save price"],
    undo:["Move back to To buy?",item?.name+" will keep its recorded price.","Unmark"],
    reset:["Reset shopping progress?","This clears ticks and prices for everyone. A recoverable copy is saved in the shared cloud record.","Reset list"],
    restore:["Restore the last reset?","This replaces current progress for everyone with the saved cloud copy.","Restore"],
    remove:["Remove item?",(item?displayName(item):"")+" will be moved to Removed items. Its price and tick will be kept for restoration, but excluded from current spending.","Remove item"],
    receipt:["Restore Carrefour receipt?","This sets the 15 purchased family items back to the receipt amounts (KSh 6,132). Water and purchases outside Carrefour stay unchanged.","Restore receipt"]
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
function backup(){return cloudCopy(cloudBackup)}
function hasProgress(data){
  return Object.values(data).some(r=>r.done||r.value!=="");
}
function syncBackup(){byId("restore").hidden=!hasProgress(backup())}
for(const kind of ["restore","reset"])byId(kind).onclick=()=>{
  document.querySelector(".options").open=false;
  if(kind==="reset"&&!hasProgress(state))return toast("The list is already clear.");
  openGuard(kind);
};
byId("receipt-restore").onclick=()=>{
  document.querySelector(".options").open=false;
  openGuard("receipt");
};
byId("guard-form").onsubmit=e=>{
  e.preventDefault();
  if(apply.disabled)return;
  if(operation==="edit"){
    if(!validAmount(amount.value))return;
    state[selected.id]={done:true,value:amount.value,mode};
    persist();render();toast("Price updated · syncing…");
  }else if(operation==="remove"){
    archiveItem(selected);
  }else if(operation==="undo"){
    unmark(selected);
  }else{
    const reset=operation==="reset";
    if(reset&&word.value!=="RESET")return;
    const restoringReceipt=operation==="receipt";
    const next=reset?{}:restoringReceipt?receiptSnapshot(state):backup();
    guard.close();
    if(!reset&&!hasProgress(next))return toast("No backup available.");
    if(hasProgress(state))cloudBackup=cloudCopy(state);
    state=next;persist();
    query="";byId("search").value="";setFilter("all");syncBackup();
    toast(reset?"List reset · syncing. Restore from the menu.":restoringReceipt?"Carrefour receipt restored · syncing…":"Progress restored · syncing…");
  }
  guard.close();
};
function archiveItem(item){
  if(!item||removedIds.has(item.id))return;
  removedIds.add(item.id);rebuildCatalog();persist();render();toast("Item removed. Restore it from the menu.");
}
function restoreItem(id){
  if(!removedIds.delete(id))return;
  rebuildCatalog();persist();render();renderArchive();toast("Item restored.");
}
function addItem(fields,idToEdit=null){
  if(!idToEdit&&customItems.length>=300)return null;
  if(!canonicalUnit(fields.unit))return null;
  const id=idToEdit||("X-"+(typeof crypto!=="undefined"&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)));
  const item=sanitizeCustom({...fields,id});
  if(!item)return null;
  if(idToEdit){
    const index=customItems.findIndex(i=>i.id===id);
    if(index<0)return null;
    customItems[index]=item;
  }else customItems.push(item);
  rebuildCatalog();
  state[id]={done:fields.done===true,mode:fields.mode==="unit"?"unit":"total",value:validAmount(fields.actual)?String(fields.actual):""};
  persist();return item;
}
function renderArchive(){
  const archived=ITEMS.filter(i=>removedIds.has(i.id));
  byId("archive-list").innerHTML=archived.length?archived.map(i=>'<div class="archive-row"><div><strong>'+esc(displayName(i))+'</strong><small>'+esc(pack(i))+(get(i).done&&totalFor(i)!==null?" · "+money(totalFor(i)):"")+'</small></div><button type="button" class="secondary" data-restore="'+i.id+'">Restore</button></div>').join(""):'<p>No removed items.</p>';
}
byId("removed-items").onclick=()=>{
  document.querySelector(".options").open=false;renderArchive();byId("archive-dialog").showModal();
};
byId("archive-list").addEventListener("click",e=>{const b=e.target.closest("[data-restore]");if(b)restoreItem(b.dataset.restore)});
let editingCustomId=null;
function selectedUnit(){
  return byId("new-unit").value==="other"?canonicalUnit(byId("new-other-unit").value):byId("new-unit").value;
}
function updateItemDraft(){
  const other=byId("new-unit").value==="other";
  byId("new-other-wrap").hidden=!other;byId("new-other-unit").required=other;
  const unit=selectedUnit(),units=Number(byId("new-units").value),mode=byId("new-price-mode").value;
  const amount=byId("new-actual").value;
  byId("new-actual-label").textContent=mode==="unit"?"Price per "+(unit||"unit")+" (KSh)":"Total price (KSh)";
  byId("new-other-unit").setCustomValidity(other&&byId("new-other-unit").value&&!unit?"Enter a unit name, such as pieces, not a price.":"");
  const preview=byId("new-preview");
  const qty=unit&&units>0?quantityText(units,unit):"Choose quantity and unit";
  if(validAmount(amount)&&units>0&&unit){
    const total=round(Number(amount)*(mode==="unit"?units:1));
    const per=mode==="unit"?Number(amount):total/units;
    preview.textContent=qty+" · "+money(round(per))+" per "+unit+" · Total "+money(total);
  }else preview.textContent=qty+" · Enter the actual price when known";
}
function openItemForm(item=null){
  editingCustomId=item?.id||null;
  byId("add-form").reset();
  byId("add-title").textContent=item?"Edit shopping item":"Add shopping item";
  byId("add-submit").textContent=item?"Save item":"Add item";
  byId("new-unit").value="piece";
  byId("new-price-mode").value="total";
  byId("new-units").value="1";
  byId("new-kenol").checked=kenol;
  if(item){
    const rec=get(item);const unit=canonicalUnit(item.unit);
    byId("new-name").value=item.name;byId("new-units").value=item.units;
    byId("new-unit").value=Object.hasOwn(UNIT_DEFINITIONS,unit)?unit:"other";
    byId("new-other-unit").value=Object.hasOwn(UNIT_DEFINITIONS,unit)?"":unit;
    byId("new-budget").value=item.budget||"";
    byId("new-actual").value=rec.value;byId("new-price-mode").value=rec.mode;
    byId("new-bought").checked=rec.done;byId("new-kenol").checked=item.kenol;
  }
  updateItemDraft();byId("add-dialog").showModal();
}
byId("add-item").onclick=()=>openItemForm();
for(const key of ["new-units","new-unit","new-other-unit","new-price-mode","new-actual"])byId(key).addEventListener("input",updateItemDraft);
byId("cancel-add").onclick=()=>byId("add-dialog").close();
byId("add-form").onsubmit=e=>{
  e.preventDefault();
  const unit=selectedUnit(),editing=editingCustomId;
  const item=addItem({name:byId("new-name").value,units:byId("new-units").value,unit,budget:byId("new-budget").value,actual:byId("new-actual").value,mode:byId("new-price-mode").value,done:byId("new-bought").checked,kenol:byId("new-kenol").checked},editing);
  if(!item)return toast("Enter a valid product name, quantity and unit.");
  editingCustomId=null;byId("add-dialog").close();query="";byId("search").value="";chooseStore(false);setFilter("all");
  toast(editing?"Item updated · syncing…":"Item added to the shopping list.");
};
function updateContributionDraft(){
  const value=byId("contribution-amount").value;
  if(!validContribution(value)){byId("contribution-preview").textContent="Enter the total contributions received.";byId("contributions-outstanding").textContent="—";return;}
  const total=round(Number(value)),balance=round(total-stats().spent);
  byId("contributions-outstanding").textContent=money(Math.max(0,CONTRIBUTION_TARGET-total));
  byId("contribution-preview").textContent=(balance<0?"Contribution shortfall: ":"Balance after shopping: ")+money(Math.abs(balance));
}
byId("edit-contributions").onclick=()=>{
  byId("contribution-amount").value=String(contributed);
  updateContributionDraft();byId("contributions-dialog").showModal();
};
byId("contribution-amount").oninput=updateContributionDraft;
byId("cancel-contributions").onclick=()=>byId("contributions-dialog").close();
byId("contributions-form").onsubmit=e=>{
  e.preventDefault();
  const value=byId("contribution-amount").value;
  if(!validContribution(value))return;
  contributed=round(Number(value));persist();refreshSummary();
  byId("contributions-dialog").close();
  toast("Contribution total updated · syncing…");
};
syncBackup();
render();

// A read-only report across every shopping location, regardless of active filters.
const REPORT_QTY={
  A2:"1 goat", B3:"1½ buckets", B6:"3 pieces (~3 kg)", B7:"8 bunches", B8:"5 bunches", B9:"5 bunches", B10:"4 bulbs", B11:"750 g", B12:"8–12 pieces", B13:"~100 g",
  C2:"4 pieces",D1:"3 kg",D2:"10–16 cobs",D4:"2 × 2 kg",E1:"5 L",E2:"2 × 500 g",E3:"4 × 70 g",E4:"100 g",E5:"100 g",
  F1:"12 × 500 ml",F2:"250 g",F3:"2 × 1 kg",F4:"3 × 24 bottles",F5:"5 × 12 bottles",
  G1:"4 × 100 sheets",G2:"30 cm × 30 m",G3:"45 cm × 30 m",G5:"4 packs (25 each)",H1:"592 ml",H2:"100 g",H3:"1 bunch each"
};
function reportName(item){
  if(item.id.startsWith("X-")||item.id==="G5")return displayName(item);
  return displayName(item).split(" (")[0];
}
function spendingReport(){
  const s=stats(), remaining=round(contributed-s.spent);
  const rows=BUYABLE.filter(i=>get(i).done).map(i=>({id:i.id,name:reportName(i),qty:REPORT_QTY[i.id]||pack(i),paid:totalFor(i)}));
  const date=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Nairobi",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date());
  return {rows,collected:contributed,spent:s.spent,balance:remaining,bought:s.bought,pending:BUYABLE.length-s.bought,unpriced:s.unpriced,date};
}
const reportBalanceLabel=r=>r.balance<0?"Shortfall":"Balance remaining";
const reportBalance=r=>money(Math.abs(r.balance));
const reportBought=r=>r.bought+" of "+(r.bought+r.pending)+" items bought";
const reportPending=r=>r.pending+" to buy";
const reportMissing=r=>r.unpriced?r.unpriced+" purchased "+(r.unpriced===1?"item is":"items are")+" missing a price.":"";
const reportAmount=row=>row.paid===null?"Not entered":currency.format(row.paid);
function renderSpendingReport(r=spendingReport()){
  byId("report-date").textContent="As at "+r.date+" EAT";
  byId("report-budget").textContent=money(r.collected);
  byId("report-balance-label").textContent=reportBalanceLabel(r);
  byId("report-balance").textContent=reportBalance(r);
  byId("report-balance").classList.toggle("over",r.balance<0);
  byId("report-bought").textContent=reportBought(r);
  byId("report-pending").textContent=reportPending(r);
  byId("report-rows").innerHTML=r.rows.length?r.rows.map(row=>'<tr><td>'+esc(row.name)+'</td><td>'+esc(row.qty)+'</td><td'+(row.paid===null?' class="unpriced"':'')+'>'+esc(reportAmount(row))+'</td></tr>').join(""):'<tr><td colspan="3">No purchased items recorded yet.</td></tr>';
  byId("report-total").textContent=money(r.spent);
  byId("report-warning").hidden=!r.unpriced;
  byId("report-warning").textContent=reportMissing(r);
}
byId("summary-button").onclick=()=>{
  renderSpendingReport();
  byId("summary-dialog").showModal();
  byId("summary-dialog").scrollTop=0;
};
byId("summary-close").onclick=()=>byId("summary-dialog").close();

// Print just the receipt at 80mm wide, with height calculated from its contents.
function prepareReceiptPrint(){
  renderSpendingReport();
  const root=byId("receipt-print");
  root.classList.add("receipt-measure");
  const sheet=byId("summary-sheet").cloneNode(true);
  sheet.removeAttribute("id");
  sheet.querySelectorAll("[id]").forEach(node=>node.removeAttribute("id"));
  root.replaceChildren(sheet);
  const height=Math.max(90,Math.min(1000,Math.ceil(sheet.getBoundingClientRect().height*25.4/96)+9));
  let style=byId("receipt-page-size");
  if(!style){style=document.createElement("style");style.id="receipt-page-size";document.head.appendChild(style);}
  style.textContent="@page { size: 80mm "+height+"mm; margin: 3mm; }";
  document.body.classList.add("printing-receipt");
}
function finishReceiptPrint(){
  const root=byId("receipt-print");
  root.replaceChildren();root.classList.remove("receipt-measure");
  byId("receipt-page-size")?.remove();
  document.body.classList.remove("printing-receipt");
}
byId("print-summary").onclick=()=>{
  try{prepareReceiptPrint();window.print();}
  catch(e){finishReceiptPrint();toast("Print unavailable. Save the receipt image instead.");}
};
window.addEventListener("beforeprint",()=>{if(byId("summary-dialog").open)prepareReceiptPrint()});
window.addEventListener("afterprint",finishReceiptPrint);

// Export the entire black-and-white receipt as one PNG directly on the device.
function reportImage(r){
  const W=560,pad=24,right=W-pad,ink="#151515",muted="#424242";
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
  const family="system-ui, -apple-system, BlinkMacSystemFont, sans-serif";
  const font=(size,weight=500)=>weight+" "+size+"px "+family;
  function wrap(str,maxWidth,size,weight=500){
    ctx.font=font(size,weight);
    const lines=[];let line="";
    for(const word of String(str).split(/\s+/)){
      if(!word)continue;
      if(ctx.measureText((line?line+" ":"")+word).width<=maxWidth){line+=(line?" ":"")+word;continue;}
      if(line){lines.push(line);line="";}
      if(ctx.measureText(word).width<=maxWidth){line=word;continue;}
      for(const c of word){if(line&&ctx.measureText(line+c).width>maxWidth){lines.push(line);line="";}line+=c;}
    }
    if(line||!lines.length)lines.push(line);
    return lines;
  }
  const rows=r.rows.map(row=>{
    const name=wrap(row.name,238,19,600),qty=wrap(row.qty,144,18),amount=wrap(reportAmount(row),110,18,650);
    return {name,qty,amount,h:Math.max(name.length,qty.length,amount.length)*23+9};
  });
  const warning=reportMissing(r);
  const warningLines=warning?wrap(warning,W-pad*2,18,650):[];
  const H=225+Math.max(40,rows.reduce((n,row)=>n+row.h,0))+165+
    (warningLines.length?warningLines.length*22+8:0)+16;
  const scale=Math.min(2.4,7800/H,1400/W);
  canvas.width=Math.ceil(W*scale);canvas.height=Math.ceil(H*scale);
  ctx.scale(scale,scale);ctx.textBaseline="top";
  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
  function dash(y){for(let x=pad;x<right;x+=12)rect(x,y,Math.min(7,right-x),1,muted);}
  function txt(str,x,y,size,weight=500,color=ink,align="left",maxWidth){
    ctx.fillStyle=color;ctx.font=font(size,weight);ctx.textAlign=align;
    if(maxWidth)ctx.fillText(str,x,y,maxWidth);else ctx.fillText(str,x,y);
  }
  function lineText(lines,x,y,size,weight,color,align="left",step=23){lines.forEach((l,i)=>txt(l,x,y+i*step,size,weight,color,align))}
  rect(0,0,W,H,"#fff");
  txt("WATHINWA",W/2,18,36,850,ink,"center");
  txt("Family celebration · Nyeri",W/2,66,19,500,muted,"center");
  txt("SHOPPING RECEIPT",W/2,99,22,800,ink,"center");
  txt("31 Dec 2026 – 1 Jan 2027",W/2,128,18,500,muted,"center");
  txt("As at "+r.date+" EAT",W/2,151,16,500,muted,"center");
  dash(178);
  txt("Item",pad,188,18,700,ink);
  txt("Qty",pad+248,188,18,700,ink);
  txt("Paid (KSh)",right,188,18,700,ink,"right");
  dash(216);
  let y=225;
  if(!rows.length){txt("No purchased items recorded yet.",pad,y,19,500,muted);y+=40;}
  else for(const row of rows){
    lineText(row.name,pad,y,19,600,ink);
    lineText(row.qty,pad+248,y,18,500,muted);
    lineText(row.amount,right,y,18,650,ink,"right");
    y+=row.h;
  }
  dash(y+3);txt("TOTAL PAID",pad,y+15,23,800,ink);
  txt(money(r.spent),right,y+10,31,850,ink,"right",W/2);
  y+=53;dash(y);
  txt("Total contributed",pad,y+12,18,600,ink);
  txt(money(r.collected),right,y+12,18,700,ink,"right",W/2);
  txt(reportBalanceLabel(r),pad,y+40,18,500,ink);
  txt(reportBalance(r),right,y+40,18,700,ink,"right",W/2);
  y+=70;dash(y);
  txt(reportBought(r),pad,y+10,17,650,ink);
  txt(reportPending(r),right,y+10,17,500,muted,"right");
  y+=39;
  if(warningLines.length){lineText(warningLines,pad,y,18,650,ink,"left",22);y+=warningLines.length*22+8;}
  dash(y+3);
  return canvas;
}
byId("save-summary").onclick=()=>{
  const button=byId("save-summary");
  button.disabled=true;
  try{
    const r=spendingReport();renderSpendingReport(r);
    reportImage(r).toBlob(blob=>{
      button.disabled=false;
      if(!blob){toast("Could not make an image. Please take a screenshot instead.");return;}
      const url=URL.createObjectURL(blob),a=document.createElement("a");
      a.href=url;a.download="Wathinwa_Shopping_Receipt.png";document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    },"image/png");
  }catch(e){button.disabled=false;toast("Could not make an image. Please take a screenshot instead.");}
};

// Load the shared record before allowing interaction.
void cloudStore.start();
