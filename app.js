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
try{state=normalize(JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}"))}catch(e){storageOK=false}
let filter="all", query="";
const get=item=>state[item.id]||{done:false,mode:"total",value:""};
const totalFor=(item,record=get(item))=>validAmount(record.value)?round(Number(record.value)*(record.mode==="unit"?item.units:1)):null;
const done=item=>item.provided||get(item).done;
function stats(){
  const bought=BUYABLE.filter(i=>get(i).done);
  const priced=bought.filter(i=>totalFor(i)!==null);
  return {bought:bought.length,unpriced:bought.length-priced.length,spent:round(priced.reduce((s,i)=>s+totalFor(i),0))};
}
function persist(){
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));storageOK=true}
  catch(e){storageOK=false}
  updateStorage();
}
function updateStorage(){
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
  byId("pending-count").textContent=BUYABLE.length-s.bought;
  byId("done-count").textContent=s.bought;
  byId("bottom-spent").textContent=money(s.spent);
  byId("bottom-count").textContent=s.bought+" / "+BUYABLE.length+" bought";
}
const tick='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg>';
function match(item){
  if(filter==="pending"&&done(item))return false;
  if(filter==="done"&&(item.provided||!get(item).done))return false;
  return !query||(item.name+" "+item.quantity).toLowerCase().includes(query);
}
function rowHTML(item){
  const rec=get(item), paid=totalFor(item,rec), checked=done(item);
  const status=item.provided?"":rec.done&&paid===null?" · Price needed":!rec.done&&paid!==null?" · Price entered":"";
  const label=esc(item.name);
  let right;
  if(item.provided){
    right='<div class="provided-tag">Provided</div><div class="provided-money">No cash cost</div>';
  }else{
    right=(rec.mode==="unit"?'<div class="unit-label">Price per '+esc(item.unit)+'</div>':'<div class="unit-label">Total paid</div>')+
    '<label class="price-input-wrap"><span class="currency">KSh</span><input class="price-input" type="number" step="any" min="0" inputmode="decimal" autocomplete="off" aria-label="'+(rec.mode==="unit"?"Actual price per "+esc(item.unit):"Actual total paid")+' for '+label+'" value="'+esc(rec.value)+'" placeholder="0"></label>'+
    (rec.mode==="unit"?'<div class="mode-detail">'+esc(fixedUnitText(item))+' · <span class="actual-total">'+(paid===null?"Total —":money(paid))+'</span></div>':'')+
    '<button type="button" class="price-mode" data-action="mode">'+(rec.mode==="unit"?"Use total price":"Use unit price")+'</button>';
  }
  return '<article class="item'+(checked?" done":"")+(item.provided?" provided":"")+'" data-item="'+item.id+'"><div class="row">'+
    '<button class="check" type="button" '+(item.provided?'disabled aria-label="Already provided"':'role="checkbox" aria-checked="'+rec.done+'" aria-label="Mark '+label+' '+(rec.done?"not bought":"bought")+'" data-action="toggle"')+'><span>'+tick+'</span></button>'+
    '<button class="product-photo" type="button" data-action="photo" aria-label="View photo of '+label+'"><img loading="lazy" src="photos/'+item.id+'.webp" alt=""></button>'+
    '<div class="item-info" '+(item.provided?'':'data-action="toggle"')+'><p class="name">'+label+'</p><p class="qty">'+esc(item.quantity)+'</p><div class="budget'+(rec.done&&!item.provided&&paid===null?" missing":"")+'">Est. '+money(item.budget)+esc(status)+'</div></div>'+
    '<div class="price-box">'+right+'</div></div></article>';
}
function render(){
  const displayed=CATEGORIES.map(cat=>({...cat,items:cat.items.filter(match)})).filter(c=>c.items.length);
  byId("list").innerHTML=displayed.map(cat=>{
    const full=CATEGORIES.find(c=>c.id===cat.id);
    const budget=full.items.filter(i=>!i.provided).reduce((a,i)=>a+i.budget,0);
    return '<section class="category" data-category="'+cat.id+'"><div class="category-head"><h2>'+esc(cat.name)+'</h2><div class="cat-price">'+money(budget)+'<small>Cash estimate</small></div></div>'+cat.items.map(rowHTML).join("")+'</section>';
  }).join("");
  byId("empty").hidden=displayed.length>0;
  if(!displayed.length){
    const heading=query?"No matching items":filter==="pending"?"All shopping complete!":filter==="done"?"Nothing bought yet":"Nothing to show";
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
    byId("photo-large").src="photos/"+item.id+".webp";
    byId("photo-title").textContent=item.name;
    byId("photo-qty").textContent=item.quantity+(item.provided?" · Already provided":"");
    byId("credit").href=PHOTO_SOURCES[item.id];
    byId("preview").showModal();
    return;
  }
  if(!item||item.provided)return;
  const rec={...get(item)};
  if(action.dataset.action==="toggle"){
    rec.done=!rec.done;state[item.id]=rec;persist();
    if(filter==="all"){row.outerHTML=rowHTML(item);refreshSummary()}
    else render();
    if(rec.done)toast(totalFor(item,rec)===null?"Bought — enter the actual price when ready.":"Item bought and price recorded.");
    else toast("Item moved back to your shopping list.");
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
byId("reset").addEventListener("click",()=>{
  document.querySelector(".options").open=false;
  if(!confirm("Clear all ticks and actual prices stored on this device? The shopping list and quantities will remain."))return;
  state={};persist();render();toast("Shopping progress reset.");
});
function csvCell(value){return '"'+String(value??"").replace(/"/g,'""')+'"'}
byId("export").addEventListener("click",()=>{
  document.querySelector(".options").open=false;
  const rows=[["Category","Item","Fixed quantity","Original budget (KSh)","Estimated cash cost (KSh)","Status","Actual price input mode","Actual price input (KSh)","Actual total paid (KSh)"]];
  for(const cat of CATEGORIES)for(const item of cat.items){
    const rec=get(item),paid=totalFor(item,rec);
    rows.push([cat.name,item.name,item.quantity,item.budget,item.provided?0:item.budget,item.provided?"Provided":rec.done?"Bought":"To buy",item.provided?"":rec.mode,item.provided?"":rec.value,item.provided?0:rec.done?paid??"":""]);
  }
  const s=stats();rows.push(["","","","44660",CASH_BUDGET,"TOTAL","","",s.spent]);
  const csv="\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"}));
  const a=document.createElement("a");a.href=url;a.download="Wathinwa_Shopping_Record.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
});
window.addEventListener("storage",e=>{
  if(e.key!==STORAGE_KEY)return;
  try{state=normalize(JSON.parse(e.newValue||"{}"));render()}catch{}
});
render();
