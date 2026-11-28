(function(){
"use strict";
const KEY="meal_manager_bn_v1", REMTIME="mill_hisab_reminder_time_v1", ACCENT="mill_hisab_accent_v1", LANG="mill_hisab_language_v1", DASH="mill_hisab_dashboard_v1", BIO="mill_hisab_biometric_v1", REM="mill_hisab_reminders_v1", REMDAY="mill_hisab_reminder_day_v1";
const bnEn={"ড্যাশবোর্ড":"Dashboard","সদস্য":"Members","রিপোর্ট":"Reports","সেটিংস":"Settings","স্বাগতম!":"Welcome!","আমাদের মিল হিসাব অ্যাপে":"Welcome to Mill Hisab","সঠিক হিসাব রাখুন, ঝামেলামুক্ত থাকুন।":"Keep accurate accounts, stay worry-free.","আজকের মিল লিখুন":"Enter today’s meals","সারসংক্ষেপ":"Overview","মাসের হিসাব":"Monthly account","আর্থিক অবস্থা":"Financial status","মাসের সারাংশ":"Monthly summary","লাইভ হিসাব":"Live account","দ্রুত কাজ":"Quick actions","যা করতে চান":"What would you like to do?","কাস্টমার":"Customer","খরচ যোগ":"Add expense","মোট সদস্য":"Total members","মোট মিল":"Total meals","মোট জমা":"Total paid","মোট খরচ":"Total expenses","জমা":"Paid","খরচ":"Expenses","বাকি":"Due","মোট বিল":"Total bill","জমার হার":"Payment rate","কাস্টমার তালিকা":"Customer list","নতুন কাস্টমার":"New customer","যোগ করুন":"Add","পেমেন্ট / টাকা জমা":"Payments / Deposits","পেমেন্ট যোগ":"Add payment","মাসিক রিপোর্ট":"Monthly report","কাস্টমারের আলাদা খাতা":"Customer ledger","দৈনিক বাজার ও অন্যান্য খরচ":"Daily purchases and other expenses","সবার একসাথে হিসাব (এক্সেল ভিউ)":"Combined account (Excel view)","সেটিংস ও নিরাপত্তা":"Settings & security","ডেটা ব্যাকআপ":"Data backup","হিসাব পরিবর্তনের ইতিহাস":"Activity history","নাম দিয়ে খুঁজুন":"Search by name","সব কাস্টমার":"All customers","যাদের বাকি আছে":"Customers with due","যাদের বাকি নেই":"No due","শুধু চালু":"Active only","শুধু বন্ধ":"Inactive only"};
const enBn=Object.fromEntries(Object.entries(bnEn).map(([a,b])=>[b,a]));
function translate(){const map=localStorage.getItem(LANG)==="en"?bnEn:enBn;const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())){const v=n.nodeValue.trim();if(map[v])n.nodeValue=n.nodeValue.replace(v,map[v]);}const q=document.getElementById("customerSearch");if(q)q.placeholder=localStorage.getItem(LANG)==="en"?"Search by customer name":"নাম দিয়ে খুঁজুন";}
window.setLanguage=function(v){localStorage.setItem(LANG,v==="en"?"en":"bn");translate();};
window.setAccent=function(v){if(!["green","blue","purple","orange"].includes(v))return;localStorage.setItem(ACCENT,v);document.body.dataset.accent=v;document.querySelectorAll(".color-swatch").forEach(b=>b.classList.toggle("selected",b.dataset.accent===v));};
function prefs(){let p;try{p=JSON.parse(localStorage.getItem(DASH)||"[true,true,true,true]");}catch(e){p=[true,true,true,true];}document.querySelectorAll(".dash-pref").forEach(x=>x.checked=p[Number(x.dataset.card)]!==false);document.querySelectorAll("#stats .card").forEach((c,i)=>c.style.display=p[i]===false?"none":"");}
function normDigits(s){return String(s||"").replace(/[০-৯]/g,d=>"০১২৩৪৫৬৭৮৯".indexOf(d)).toLowerCase();}function filterCustomers(){const q=normDigits(document.getElementById("customerSearch")?.value||"").trim(),f=document.getElementById("customerStatus")?.value||"all";document.querySelectorAll("#customerRows tr").forEach(tr=>{const name=normDigits(tr.querySelector('input[aria-label="কাস্টমারের নাম"]')?.value||tr.cells[0]?.textContent||""),due=Number((tr.cells[3]?.textContent||"").replace(/[^0-9.-]/g,""))||0,status=tr.cells[5]?.textContent.trim()||"";const ok=name.includes(q)&&(f==="all"||(f==="due"&&due>0)||(f==="clear"&&due<=0)||(f==="active"&&status.startsWith("চালু"))||(f==="inactive"&&status.startsWith("বন্ধ")));tr.style.display=ok?"":"none";});}
function activityView(){const host=document.getElementById("activityRows");if(!host||typeof db==="undefined")return;let a=(db.activityLog||[]).slice().reverse(),f=document.getElementById("activityFilter")?.value||"all";if(f!=="all")a=a.filter(x=>x.type===f);host.innerHTML=a.length?a.slice(0,300).map(x=>'<div class="activity-item"><div class="activity-main"><b>'+esc(x.title||"হিসাব আপডেট")+'</b><small>'+esc(x.detail||"")+'</small><div class="activity-meta"><span>'+esc(x.actor||"এই ডিভাইসের ব্যবহারকারী")+'</span><span>'+esc(x.action||"পরিবর্তন")+'</span></div></div><time>'+new Date(x.at).toLocaleString("bn-BD")+'</time></div>').join(""):'<p class="hint" style="padding:12px">এখনো কোনো পরিবর্তনের ইতিহাস নেই।</p>';}
function bars(host,items){if(!host)return;const max=Math.max(1,...items.map(x=>x.value));host.innerHTML=items.length?items.map(x=>'<div class="feature-bar"><span>'+esc(x.label)+'</span><div class="feature-track"><div class="feature-fill" style="width:'+Math.max(0,x.value/max*100)+'%"></div></div><b>'+money(x.value)+'</b></div>').join(""):'<p class="hint">দেখানোর মতো তথ্য নেই।</p>';}
const baseSave=window.save;
function auditRecord(type,action,title,detail){return{id:"A"+Date.now()+Math.random().toString(36).slice(2,7),at:new Date().toISOString(),actor:"এই ডিভাইসের ব্যবহারকারী",type,action,title,detail};}
function addAudit(type,action,title,detail){pendingAudit.push(auditRecord(type,action,title,detail));}
function describeChange(old,now){if(!old)return"নতুন তথ্য যোগ করা হয়েছে";if(!now)return"তথ্য মুছে ফেলা হয়েছে";return"আগের তথ্য: "+JSON.stringify(old)+" | নতুন তথ্য: "+JSON.stringify(now);}
function recordMapDiff(before,after,type,describe){const left=new Map((before||[]).map(x=>[String(x.id),x])),right=new Map((after||[]).map(x=>[String(x.id),x]));for(const id of new Set([...left.keys(),...right.keys()])){const old=left.get(id),now=right.get(id);if(old&&now&&JSON.stringify(old)===JSON.stringify(now))continue;let action=!old?"যোগ করা হয়েছে":!now?"মুছে ফেলা হয়েছে":"সম্পাদনা করা হয়েছে";if(old&&!now&&(db.recycleBin||[]).some(x=>x.record&&String(x.record.id)===id))action="রিসাইকেল বিনে পাঠানো হয়েছে";addAudit(type,action,describe(now||old),describeChange(old,now));}}
let pendingAudit=[];
window.save=function(){
 let prev={};try{prev=JSON.parse(localStorage.getItem(KEY)||"{}")||{};}catch(e){}
 pendingAudit=[];
 const oldMeals=prev.meals||{},newMeals=db.meals||{};
 for(const date of new Set([...Object.keys(oldMeals),...Object.keys(newMeals)])){const a=oldMeals[date]||{},b=newMeals[date]||{};for(const id of new Set([...Object.keys(a),...Object.keys(b)])){if(String(a[id]??"")===String(b[id]??""))continue;const c=(db.customers||[]).find(x=>String(x.id)===String(id))||(prev.customers||[]).find(x=>String(x.id)===String(id));const action=a[id]===undefined?"যোগ করা হয়েছে":b[id]===undefined?"মুছে ফেলা হয়েছে":"পরিবর্তন করা হয়েছে";addAudit("meal",action,"মিলের হিসাব — "+(c?.name||id),date+" তারিখ: "+(a[id]===undefined?"—":a[id])+" → "+(b[id]===undefined?"—":b[id])+" মিল");}}
 const customerName=id=>((db.customers||[]).find(x=>String(x.id)===String(id))||(prev.customers||[]).find(x=>String(x.id)===String(id))||{}).name||id;
 recordMapDiff(prev.payments,db.payments,"payment",x=>"জমা — "+customerName(x.cid)+" · "+(x.date||"")+" · "+money(x.amount||0));
 recordMapDiff(prev.expenses,db.expenses,"expense",x=>"খরচ — "+(x.title||x.category||"অন্যান্য")+" · "+(x.date||"")+" · "+money(x.amount||0));
 recordMapDiff(prev.customers,db.customers,"customer",x=>"সদস্য — "+(x.name||x.id));
 const oldBin=new Map((prev.recycleBin||[]).map(x=>[String(x.id),x])),newBin=new Map((db.recycleBin||[]).map(x=>[String(x.id),x]));
 for(const [id,item] of oldBin){if(!newBin.has(id)){const restored=(db.payments||[]).some(x=>item.record&&String(x.id)===String(item.record.id))||(db.expenses||[]).some(x=>item.record&&String(x.id)===String(item.record.id));if(!restored)addAudit(item.kind==="payment"?"payment":"expense","রিসাইকেল থেকে স্থায়ীভাবে মুছে ফেলা হয়েছে","রিসাইকেল বিনের তথ্য",item.record?.date||"");}}
 if(pendingAudit.length){db.activityLog=Array.isArray(db.activityLog)?db.activityLog:[];db.activityLog.push(...pendingAudit.slice(0,250));if(db.activityLog.length>1000)db.activityLog=db.activityLog.slice(-1000);}
 baseSave.apply(this,arguments);
 if(window.AndroidBridge&&typeof totals==="function"&&typeof money==="function"){const due=Number(totals(monthNow()).due||0);AndroidBridge.updateDueReminder(due>0,"মোট বকেয়া "+money(due)+"। বিস্তারিত দেখতে অ্যাপ খুলুন।");}
 activityView();filterCustomers();prefs();translate();
};
const baseCustomers=window.customers;window.customers=function(){baseCustomers();filterCustomers();};
const basePayments=window.payments;window.payments=function(){basePayments();document.querySelectorAll("#paymentRows tr").forEach(tr=>{const cell=tr.cells[4];if(cell&&!cell.querySelector(".share-receipt")){const b=document.createElement("button");b.className="secondary share-receipt";b.textContent="শেয়ার";b.onclick=()=>window.shareReceiptFromRow(b);cell.appendChild(b);}});};
window.showReceiptFromRow=function(b){const c=b.closest("tr").cells;let modal=document.getElementById("receiptModal");if(!modal){modal=document.createElement("div");modal.id="receiptModal";modal.innerHTML='<div class="receipt-paper"><h2>মিল হিসাব — পেমেন্ট রসিদ</h2><p style="text-align:center">পেমেন্ট গ্রহণের রসিদ</p><div class="receipt-line"><span>তারিখ</span><b id="receiptDate"></b></div><div class="receipt-line"><span>কাস্টমার</span><b id="receiptCustomer"></b></div><div class="receipt-line"><span>জমা</span><b id="receiptAmount"></b></div><div class="receipt-line"><span>পদ্ধতি</span><b id="receiptMethod"></b></div><p style="text-align:center;margin-top:22px">ধন্যবাদ।</p><div class="receipt-actions"><button onclick="printReceiptNow()">PDF / প্রিন্ট</button><button class="secondary" onclick="closeReceiptModal()">বন্ধ করুন</button></div></div>';document.body.appendChild(modal);}document.getElementById("receiptDate").textContent=c[0].textContent;document.getElementById("receiptCustomer").textContent=c[1].textContent;document.getElementById("receiptAmount").textContent=c[2].textContent;document.getElementById("receiptMethod").textContent=c[3].textContent;modal.classList.add("open");};
window.printReceiptNow=function(){document.body.classList.add("receipt-printing");if(window.AndroidPrint&&AndroidPrint.printPage)AndroidPrint.printPage("মিল হিসাব - পেমেন্ট রসিদ");else window.print();};
window.closeReceiptModal=function(){document.body.classList.remove("receipt-printing");document.getElementById("receiptModal")?.classList.remove("open");};
window.shareReceiptFromRow=function(b){const c=b.closest("tr").cells,txt="মিল হিসাব — পেমেন্ট রসিদ\nতারিখ: "+c[0].textContent+"\nকাস্টমার: "+c[1].textContent+"\nজমা: "+c[2].textContent+"\nপদ্ধতি: "+c[3].textContent+"\nধন্যবাদ।";if(window.AndroidBridge&&AndroidBridge.shareText)AndroidBridge.shareText("মিল হিসাবের রসিদ",txt);else if(navigator.share)navigator.share({title:"মিল হিসাবের রসিদ",text:txt}).catch(()=>{});else alert(txt);}
const baseExpenses=window.renderExpenses;window.renderExpenses=function(){baseExpenses();const m=document.getElementById("expenseMonth").value||monthNow(),a=(db.expenses||[]).filter(x=>x.date.startsWith(m)),g={};a.forEach(x=>g[x.category||"অন্যান্য"]=(g[x.category||"অন্যান্য"]||0)+Number(x.amount||0));bars(document.getElementById("expenseCharts"),Object.entries(g).map(([label,value])=>({label,value})));};
const baseReport=window.report;window.report=function(){baseReport();const m=document.getElementById("reportMonth").value||monthNow(),x=totals(m),e=(db.expenses||[]).filter(v=>v.date.startsWith(m)).reduce((a,v)=>a+Number(v.amount||0),0);bars(document.getElementById("reportCharts"),[{label:"মোট বিল",value:x.bill},{label:"জমা",value:x.paid},{label:"বাকি",value:x.due},{label:"খরচ",value:e}]);};
const baseHome=window.home;window.home=function(){baseHome();const host=document.getElementById("dueReminderCard");if(!host)return;const rows=data(monthNow()).filter(x=>x.due>0).sort((a,b)=>b.due-a.due),sum=rows.reduce((a,x)=>a+x.due,0);host.innerHTML=sum>0?'<div class="reminder-card"><strong>🔔 মোট বকেয়া '+money(sum)+'</strong><p>'+rows.slice(0,4).map(x=>esc(x.name)+": "+money(x.due)).join(" · ")+'</p><button class="secondary" onclick="go(\'report\')">বকেয়া রিপোর্ট দেখুন</button></div>':"";};
const baseRender=window.render;window.render=function(){baseRender();filterCustomers();prefs();activityView();translate();};
window.exportActivity=function(){const a=[["সময়","ব্যবহারকারী","ধরন","কাজ","শিরোনাম","বিবরণ"],...(db.activityLog||[]).map(x=>[x.at,x.actor||"এই ডিভাইসের ব্যবহারকারী",x.type,x.action||"পরিবর্তন",x.title,x.detail])];download(a,"mill-hisab-history-"+today()+".csv");};
window.exportFullExcel=function(){const a=[["ধরন","তারিখ","কাস্টমার/বিবরণ","পরিমাণ","অতিরিক্ত"],...db.customers.map(c=>["কাস্টমার","",c.name,c.rate,"প্রতি বেলার দর; আগের বাকি "+(c.openingDue||0)]),...Object.entries(db.meals||{}).flatMap(([d,v])=>Object.entries(v).map(([id,n])=>["মিল",d,(db.customers.find(c=>c.id===id)||{}).name||id,n,(db.mealRates&&db.mealRates[d]&&db.mealRates[d][id]!==undefined?db.mealRates[d][id]:((db.customers.find(c=>c.id===id)||{}).rate||0))])),...(db.payments||[]).map(p=>["জমা",p.date,(db.customers.find(c=>c.id===p.cid)||{}).name||p.cid,p.amount,p.method]),...(db.expenses||[]).map(e=>["খরচ",e.date,(e.category||"অন্যান্য")+" - "+e.title,e.amount,""])];download(a,"mill-hisab-full-"+today()+".csv");};
function download(rows,name){const csv="\ufeff"+rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n"),a=document.createElement("a"),u=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
window.testBiometric=function(){if(window.AndroidBridge&&AndroidBridge.authenticateBiometric)AndroidBridge.authenticateBiometric();else alert("এই সুবিধার জন্য নতুন Android APK প্রয়োজন।");};
window.onBiometricResult=function(ok){if(ok){document.getElementById("pinLock")?.classList.add("hidden");}else alert("বায়োমেট্রিক যাচাই হয়নি। PIN দিয়ে চেষ্টা করুন।");};
function scheduleReminder(){if(localStorage.getItem(REM)!=="1"||!window.AndroidBridge)return;const t=(document.getElementById("reminderTime")?.value||"20:00").split(":").map(Number);AndroidBridge.scheduleDailyReminder(Number.isFinite(t[0])?t[0]:20,Number.isFinite(t[1])?t[1]:0);}
function sendDueNotification(){if(localStorage.getItem(REM)!=="1"||!window.AndroidBridge||localStorage.getItem(REMDAY)===today())return;const x=totals(monthNow());if(x.due>0){AndroidBridge.showDueReminder("মিল হিসাবের বকেয়া","মোট বকেয়া "+money(x.due)+"। বিস্তারিত দেখতে অ্যাপ খুলুন।");localStorage.setItem(REMDAY,today());}}
function setup(){const b=document.getElementById("biometricEnabled"),r=document.getElementById("reminderEnabled"),l=document.getElementById("languageSelect");if(b){b.checked=localStorage.getItem(BIO)==="1";b.onchange=()=>{if(b.checked&&!localStorage.getItem("mill_hisab_pin_v1")){b.checked=false;alert("বায়োমেট্রিক চালুর আগে একটি PIN সেট করুন, যাতে বিকল্পভাবে আনলক করতে পারেন।");return;}localStorage.setItem(BIO,b.checked?"1":"0");if(b.checked)window.testBiometric();};}if(r){r.checked=localStorage.getItem(REM)==="1";r.onchange=()=>{localStorage.setItem(REM,r.checked?"1":"0");if(r.checked&&window.AndroidBridge){AndroidBridge.requestNotificationPermission();scheduleReminder();}else if(window.AndroidBridge)AndroidBridge.cancelDailyReminder();};}const rt=document.getElementById("reminderTime");if(rt){rt.value=localStorage.getItem(REMTIME)||"20:00";rt.onchange=()=>{localStorage.setItem(REMTIME,rt.value);scheduleReminder();};}if(l)l.value=localStorage.getItem(LANG)||"bn";if(window.AndroidBridge&&typeof totals==="function"){const due=Number(totals(monthNow()).due||0);AndroidBridge.updateDueReminder(due>0,"মোট বকেয়া "+money(due)+"। বিস্তারিত দেখতে অ্যাপ খুলুন।");}document.querySelectorAll(".dash-pref").forEach(x=>x.onchange=()=>{localStorage.setItem(DASH,JSON.stringify([...document.querySelectorAll(".dash-pref")].map(y=>y.checked)));prefs();});document.getElementById("activityFilter")?.addEventListener("change",activityView);document.getElementById("customerSearch")?.addEventListener("input",filterCustomers);document.getElementById("customerStatus")?.addEventListener("change",filterCustomers);const excel=document.querySelector("#excel .toolbar");if(excel&&!document.getElementById("fullExportButton")){const b=document.createElement("button");b.id="fullExportButton";b.className="secondary";b.textContent="সম্পূর্ণ হিসাব CSV";b.onclick=window.exportFullExcel;excel.appendChild(b);}setAccent(localStorage.getItem(ACCENT)||"green");prefs();translate();activityView();filterCustomers();window.home();if(localStorage.getItem(REM)==="1")scheduleReminder();sendDueNotification();if(localStorage.getItem(BIO)==="1"&&window.AndroidBridge){document.getElementById("pinLock")?.classList.remove("hidden");AndroidBridge.authenticateBiometric();}}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",setup);else setup();
})();

// Safety, richer reports, and faster monthly calculations (v2)
(function(){
"use strict";
const priorSave=window.save;
const dataCache=new Map();
function invalidate(){dataCache.clear();}
window.save=function(){invalidate();return priorSave.apply(this,arguments);};

// Recycle bin: deleted payments and expenses remain recoverable until explicitly cleared.
function ensureRecycleBin(){if(!Array.isArray(db.recycleBin))db.recycleBin=[];}
const oldDeletePayment=window.delPay;
window.delPay=async function(id){
 const item=(db.payments||[]).find(x=>String(x.id)===String(id));
 if(!item)return;
 if(!(await askYesNo("রিসাইকেল বিনে পাঠাবেন?","এই পেমেন্টটি রিসাইকেল বিনে পাঠাবেন? পরে পুনরুদ্ধার করা যাবে।")))return;
 ensureRecycleBin();db.recycleBin.push({id:"R"+Date.now()+Math.random().toString(36).slice(2,6),kind:"payment",deletedAt:new Date().toISOString(),record:item});
 db.payments=db.payments.filter(x=>String(x.id)!==String(id));save();renderRecycleBin();
};
const oldDeleteExpense=window.deleteExpense;
window.deleteExpense=async function(id){
 const item=(db.expenses||[]).find(x=>String(x.id)===String(id));
 if(!item)return;
 if(!(await askYesNo("রিসাইকেল বিনে পাঠাবেন?","এই খরচটি রিসাইকেল বিনে পাঠাবেন? পরে পুনরুদ্ধার করা যাবে।")))return;
 ensureRecycleBin();db.recycleBin.push({id:"R"+Date.now()+Math.random().toString(36).slice(2,6),kind:"expense",deletedAt:new Date().toISOString(),record:item});
 db.expenses=db.expenses.filter(x=>String(x.id)!==String(id));save();renderRecycleBin();
};
window.restoreRecycleItem=function(id){
 ensureRecycleBin();const i=db.recycleBin.findIndex(x=>String(x.id)===String(id));if(i<0)return;
 const item=db.recycleBin[i],target=item.kind==="payment"?"payments":item.kind==="expense"?"expenses":null;
 if(!target)return toast("এই ধরনের তথ্য পুনরুদ্ধার করা যাচ্ছে না।");
 if(!Array.isArray(db[target]))db[target]=[];
 if(db[target].some(x=>String(x.id)===String(item.record.id)))return toast("একই তথ্য আগে থেকেই আছে।");
 db[target].push(item.record);db.recycleBin.splice(i,1);save();renderRecycleBin();toast("তথ্য পুনরুদ্ধার হয়েছে।");
};
window.permanentlyDeleteRecycleItem=async function(id){
 ensureRecycleBin();if(!(await askYesNo("স্থায়ীভাবে মুছে ফেলবেন?","এই তথ্য স্থায়ীভাবে মুছে ফেলবেন? পরে আর ফেরানো যাবে না।")))return;
 db.recycleBin=db.recycleBin.filter(x=>String(x.id)!==String(id));save();renderRecycleBin();
};
window.clearRecycleBin=async function(){
 ensureRecycleBin();if(!db.recycleBin.length)return toast("রিসাইকেল বিন খালি।");
 if(!(await askYesNo("সব মুছে ফেলবেন?","রিসাইকেল বিনের সব তথ্য স্থায়ীভাবে মুছে ফেলবেন?")))return;
 db.recycleBin=[];save();renderRecycleBin();
};
function renderRecycleBin(){
 const host=document.getElementById("recycleBinRows");if(!host)return;ensureRecycleBin();
 host.innerHTML=db.recycleBin.length?db.recycleBin.slice().reverse().map(x=>{
  const r=x.record||{},label=x.kind==="payment"?"পেমেন্ট":"খরচ",who=x.kind==="payment"?((db.customers.find(c=>c.id===r.cid)||{}).name||"অজানা সদস্য"):(r.title||r.category||"খরচ");
  return '<div class="recycle-item"><div><b>'+esc(label)+" — "+esc(who)+'</b><small>'+esc(r.date||"")+' · '+money(r.amount||0)+'</small></div><div class="recycle-actions"><button class="secondary" onclick="restoreRecycleItem(\''+esc(x.id)+'\')">ফেরত আনুন</button><button class="danger" onclick="permanentlyDeleteRecycleItem(\''+esc(x.id)+'\')">স্থায়ীভাবে মুছুন</button></div></div>';
 }).join(""):'<p class="hint">রিসাইকেল বিন খালি। মুছে ফেলা পেমেন্ট ও খরচ এখানে পাওয়া যাবে।</p>';
}
function installRecycleBin(){
 const section=document.getElementById("activity");if(!section||document.getElementById("recycleBinBox"))return;
 const box=document.createElement("div");box.id="recycleBinBox";box.className="box";box.innerHTML='<div class="box-heading"><div><small class="section-kicker">DATA RECOVERY</small><b>♻️ রিসাইকেল বিন</b></div><button class="danger" onclick="clearRecycleBin()">সব স্থায়ীভাবে মুছুন</button></div><p class="hint">মুছে ফেলা পেমেন্ট ও খরচ এখান থেকে ফিরিয়ে আনা যাবে। স্থায়ীভাবে মুছে দিলে আর ফেরানো যাবে না।</p><div id="recycleBinRows"></div>';
 section.appendChild(box);renderRecycleBin();
}

// Optimized month aggregation: one pass through meal dates and payments, cached until data changes.
const originalData=window.data;
window.data=function(month){
 const m=String(month||"");if(dataCache.has(m))return dataCache.get(m);
 const limit=m<monthNow()?dim(m):m===monthNow()?new Date().getDate():0,end=monthEnd(m);
 const monthMeals=Object.create(null),monthBills=Object.create(null),allBills=Object.create(null),paidToDate=Object.create(null),paidThisMonth=Object.create(null);
 const customers=db.customers||[];
 for(const c of customers){let count=0,bill=0;for(let day=1;day<=limit;day++){const date=m+"-"+String(day).padStart(2,"0"),n=meal(date,c);count+=n;bill+=n*mealRate(date,c);}monthMeals[c.id]=count;monthBills[c.id]=bill;}
 for(const c of customers){allBills[c.id]=customerMealBill(c,end);}
 for(const p of db.payments||[]){const amount=Number(p.amount)||0;if(p.date<=end)paidToDate[p.cid]=(paidToDate[p.cid]||0)+amount;if(p.date.startsWith(m))paidThisMonth[p.cid]=(paidThisMonth[p.cid]||0)+amount;}
 const rows=customers.map(c=>{const meals=monthMeals[c.id]||0,bill=monthBills[c.id]||0,paid=paidToDate[c.id]||0,totalBill=(Number(c.openingDue)||0)+(allBills[c.id]||0),paidMonth=paidThisMonth[c.id]||0;return{...c,meals,bill,paidMonth,paid,totalBill,due:totalBill-paid,monthDue:bill-paidMonth};});
 dataCache.set(m,rows);if(dataCache.size>8)dataCache.delete(dataCache.keys().next().value);return rows;
};
window.totals=function(m){const rows=data(m);return{rows,meals:rows.reduce((s,x)=>s+x.meals,0),bill:rows.reduce((s,x)=>s+x.bill,0),paid:rows.reduce((s,x)=>s+x.paidMonth,0),due:rows.reduce((s,x)=>s+x.due,0)};};

// Add a compact member-wise comparison to the existing monthly report.
const priorReport=window.report;
window.report=function(){
 priorReport();const host=document.getElementById("reportCharts");if(!host)return;
 const m=document.getElementById("reportMonth")?.value||monthNow(),rows=data(m).filter(x=>x.active!==false).slice().sort((a,b)=>b.due-a.due);
 let panel=document.getElementById("memberReportChart");
 if(!panel){panel=document.createElement("div");panel.id="memberReportChart";panel.className="box member-report";host.appendChild(panel);}
 const top=rows.slice(0,8),max=Math.max(1,...top.map(x=>Math.max(0,Number(x.due)||0)));
 panel.innerHTML='<div class="box-heading"><div><small class="section-kicker">MEMBER SUMMARY</small><b>সদস্যভিত্তিক বকেয়া তুলনা</b></div><span class="status-pill">'+rows.length+' জন</span></div>'+
 (top.length?top.map(x=>'<div class="member-report-row"><span>'+esc(x.name)+'</span><div class="feature-track"><div class="feature-fill" style="width:'+Math.max(0,Math.min(100,(Number(x.due)||0)/max*100))+'%"></div></div><b>'+money(x.due)+'</b></div>').join(""):'<p class="hint">এই মাসে কোনো সদস্যের তথ্য নেই।</p>')+
 '<p class="hint">সর্বোচ্চ বকেয়া থাকা প্রথম ৮ জন দেখানো হয়েছে। সম্পূর্ণ তালিকা নিচের রিপোর্ট টেবিলে আছে।</p>';
};
const priorRender=window.render;
window.render=function(){priorRender();renderRecycleBin();};
const style=document.createElement("style");
style.textContent='.recycle-item,.member-report-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)}.recycle-item:last-child,.member-report-row:last-child{border-bottom:0}.recycle-item small{display:block;color:var(--muted);font-size:12px}.recycle-actions{display:flex;gap:6px;flex-wrap:wrap}.recycle-actions button{font-size:12px;padding:8px 10px}.member-report{margin-top:12px}.member-report-row>span{width:27%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.member-report-row .feature-track{flex:1}.member-report-row>b{min-width:82px;text-align:right;font-size:13px}@media(max-width:480px){.recycle-item{align-items:flex-start;flex-direction:column}.member-report-row>span{width:30%}.member-report-row>b{min-width:70px;font-size:12px}}';
document.head.appendChild(style);
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",installRecycleBin);else installRecycleBin();
})();


// Google Sheets-style editing for the combined Excel view.
// Only source values (daily meal counts) are editable; calculated totals stay read-only.
(function(){
"use strict";
const originalExcelRender=window.renderExcel;
if(typeof originalExcelRender!=="function")return;
const excelEditMode=true;
function installExcelEditorUI(){
 const toolbar=document.querySelector("#excel .toolbar");
 if(!toolbar)return;
 document.getElementById("excelEditToggle")?.remove();
 let hint=document.getElementById("excelEditHint");
 if(!hint){
  hint=document.createElement("p");
  hint.id="excelEditHint";
  hint.className="hint";
  const intro=document.querySelector("#excel > .hint");
  if(intro)intro.insertAdjacentElement("afterend",hint);
  else toolbar.insertAdjacentElement("afterend",hint);
 }
 hint.textContent="Google Sheets-এর মতো সরাসরি মিলের ঘরে টাচ করে সংখ্যা লিখুন। Enter চাপলে পরের দিনের ঘরে যাবেন; ঘর পরিবর্তন হলেই সেভ হবে। মোট, বিল ও বকেয়া নিজে থেকে আপডেট হবে।";
}
window.saveExcelMeal=function(date,cid,rawValue){
 if(window.guardMonth&&window.guardMonth(date.slice(0,7),"মিল বদলানো")){window.renderExcel();return;}
 const value=String(rawValue??"").trim();
 const customer=(db.customers||[]).find(c=>String(c.id)===String(cid));
 if(!customer)return toast("সদস্যের তথ্য পাওয়া যায়নি।");
 if(!db.meals||typeof db.meals!=="object")db.meals={};
 if(value===""){if(db.meals[date])delete db.meals[date][cid];save();return;}
 const amount=Number(value);
 if(!Number.isFinite(amount)||amount<0||amount>100||Math.round(amount*2)!==amount*2){
  toast("মিলের সংখ্যা ০ থেকে ১০০-এর মধ্যে দিন (প্রয়োজনে ০.৫ করে)।");
  window.renderExcel();
  return;
 }
 if(!db.meals[date]||typeof db.meals[date]!=="object")db.meals[date]={};
 if(!db.mealRates||typeof db.mealRates!=="object")db.mealRates={};
 if(!db.mealRates[date]||typeof db.mealRates[date]!=="object")db.mealRates[date]={};
 db.meals[date][cid]=amount;
 db.mealRates[date][cid]=Number(customer.rate)||0;
 save();
};
window.renderExcel=function(){
 originalExcelRender();
 installExcelEditorUI();
 const monthInput=document.getElementById("excelMonth");
 const body=document.getElementById("excelRows");
 if(!monthInput||!body)return;
 const month=monthInput.value||monthNow();
 const days=dim(month);
 const limit=month<monthNow()?days:month===monthNow()?new Date().getDate():0;
 const rows=window.data(month);
 body.innerHTML=rows.map(customer=>{
  const daily=Array.from({length:days},(_,index)=>{
   const day=index+1;
   const date=month+"-"+String(day).padStart(2,"0");
   const count=day<=limit?meal(date,customer):0;
   const isDef=day<=limit&&(!db.meals[date]||db.meals[date][customer.id]===undefined);
   if(excelEditMode&&day<=limit){
    return '<td><input class="excel-edit-cell'+(isDef?' excel-default':'')+'" type="number" min="0" max="100" step="0.5" inputmode="decimal" aria-label="'+esc(customer.name)+' '+day+' তারিখের মিল" data-date="'+date+'" data-cid="'+esc(customer.id)+'" value="'+count+'"></td>';
   }
   return "<td>"+count+"</td>";
  }).join("");
  return "<tr><td><input class=\"excel-edit excel-name\" type=\"text\" aria-label=\"কাস্টমারের নাম\" value=\""+esc(customer.name)+"\" data-cid=\""+esc(customer.id)+"\" data-field=\"name\" onchange=\"editExcelCustomer(this)\"></td>"+daily+
   "<td>"+customer.meals+"</td><td><input class=\"excel-edit excel-rate\" type=\"number\" min=\"0\" step=\"0.01\" value=\""+Number(customer.rate||0)+"\" data-cid=\""+esc(customer.id)+"\" data-field=\"rate\" onchange=\"editExcelCustomer(this)\"></td><td>"+money(customer.bill)+"</td><td><input class=\"excel-edit excel-opening\" type=\"number\" min=\"0\" step=\"0.01\" value=\""+Number(customer.openingDue||0)+"\" data-cid=\""+esc(customer.id)+"\" data-field=\"openingDue\" onchange=\"editExcelCustomer(this)\"></td><td>"+money(customer.due)+"</td></tr>";
 }).join("");
 if(excelEditMode){
  body.querySelectorAll(".excel-edit-cell").forEach(input=>{
   input.addEventListener("change",()=>window.saveExcelMeal(input.dataset.date,input.dataset.cid,input.value));
   input.addEventListener("keydown",event=>{
    if(event.key==="Enter"){
     event.preventDefault();
     const cells=[...body.querySelectorAll(".excel-edit-cell")],index=cells.indexOf(input),next=cells[index+1];
     const nextDate=next?.dataset.date,nextCid=next?.dataset.cid;
     input.blur();
     if(nextDate&&nextCid)setTimeout(()=>{const target=[...body.querySelectorAll(".excel-edit-cell")].find(cell=>cell.dataset.date===nextDate&&cell.dataset.cid===nextCid);target?.focus();target?.select();},0);
    }
    if(event.key==="Escape"){event.preventDefault();window.renderExcel();}
   });
  });
 }
};
const style=document.createElement("style");
style.textContent="#excel .excel-edit-cell{width:62px;min-width:54px;min-height:36px;padding:5px 6px;text-align:center;border:1px solid #83c99e;border-radius:8px;background:#f2fff6;font-weight:750;color:#155d34}#excel .excel-edit-cell:focus{outline:2px solid #16864b;outline-offset:1px}.dark #excel .excel-edit-cell{background:#173b27;color:#d9f4e1;border-color:#4a9566}#excel .excel-edit-cell.excel-default{color:#a86f00;font-style:italic}.dark #excel .excel-edit-cell.excel-default{color:#e8b34b;font-style:italic}";
document.head.appendChild(style);
})();

/* Local automatic backup: Android private app storage, one snapshot per active day. */
(function(){
"use strict";
const LOCAL_KEY="mill_hisab_auto_backup_local_v1";
function saveSnapshot(){if(typeof db==="undefined"||!db||!Array.isArray(db.customers))return;let payload="";try{payload=JSON.stringify(db);}catch(e){return;}try{if(window.AndroidBridge&&typeof AndroidBridge.saveAutoBackup==="function")AndroidBridge.saveAutoBackup(payload);else localStorage.setItem(LOCAL_KEY,JSON.stringify({at:new Date().toISOString(),data:db}));}catch(e){try{localStorage.setItem(LOCAL_KEY,JSON.stringify({at:new Date().toISOString(),data:db}));}catch(ignore){}}refreshStatus();}
function refreshStatus(){const el=document.getElementById("autoBackupStatus");if(!el)return;let label="";try{if(window.AndroidBridge&&typeof AndroidBridge.getAutoBackupInfo==="function")label=AndroidBridge.getAutoBackupInfo()||"এখনো তৈরি হয়নি";else{const x=JSON.parse(localStorage.getItem(LOCAL_KEY)||"null");label=x?.at?new Date(x.at).toLocaleString("bn-BD"):"এখনো তৈরি হয়নি";}}catch(e){label="তথ্য পাওয়া যায়নি";}el.textContent="সর্বশেষ অটো ব্যাকআপ: "+label;}
window.refreshAutoBackupStatus=refreshStatus;
window.restoreLatestAutoBackup=function(){let raw="";try{raw=window.AndroidBridge&&typeof AndroidBridge.getLatestAutoBackup==="function"?AndroidBridge.getLatestAutoBackup():"";}catch(e){}let data=null;try{if(raw)data=JSON.parse(raw);else{const x=JSON.parse(localStorage.getItem(LOCAL_KEY)||"null");data=x?.data||null;}}catch(e){}if(!data||!Array.isArray(data.customers)||!data.meals||!Array.isArray(data.payments))return alert("কোনো বৈধ অটো ব্যাকআপ পাওয়া যায়নি।");if(!confirm("সর্বশেষ অটো ব্যাকআপ ফিরিয়ে আনবেন? বর্তমান হিসাব ব্যাকআপের তথ্য দিয়ে প্রতিস্থাপিত হবে।"))return;data.expenses=Array.isArray(data.expenses)?data.expenses:[];db=data;save();alert("অটো ব্যাকআপ সফলভাবে ফিরিয়ে আনা হয়েছে।");};
const previousSave=window.save;window.save=function(){const result=previousSave.apply(this,arguments);saveSnapshot();return result;};
saveSnapshot();
const style=document.createElement("style");style.textContent=".activity-item{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:13px 14px;border-bottom:1px solid var(--line);background:var(--white)}.activity-item:last-child{border-bottom:0}.activity-main{min-width:0;flex:1}.activity-item b{display:block;color:var(--ink);font-size:14px}.activity-item small{display:block;color:var(--muted);font-size:12px;line-height:1.5;margin-top:3px;overflow-wrap:anywhere}.activity-item time{font-size:11px;color:var(--muted);white-space:nowrap}.activity-meta{display:flex;gap:8px;flex-wrap:wrap;margin-top:7px}.activity-meta span{font-size:10px;border-radius:99px;background:var(--mint);color:var(--green2);padding:3px 8px}.dark .activity-item{background:var(--white)}@media(max-width:480px){.activity-item{flex-direction:column;gap:5px}.activity-item time{align-self:flex-end}}";document.head.appendChild(style);
})();

/* Batch B — toast + confirm modal, month close/reopen, pause editor, session Undo. */
(function(){
"use strict";
const DB_KEY="meal_manager_bn_v1";
const BN_MONTHS=["জানুয়ারি","ফেব্রুয়ারি","মার্চ","এপ্রিল","মে","জুন","জুলাই","আগস্ট","সেপ্টেম্বর","অক্টোবর","নভেম্বর","ডিসেম্বর"];
function fmtMonth(m){return BN_MONTHS[+m.slice(5,7)-1]+" "+bnFontNumber(m.slice(0,4));}

const css="#toast{position:fixed;left:50%;transform:translate(-50%,80px);bottom:calc(100px + env(safe-area-inset-bottom));z-index:300;background:#12291d;color:#f4f1e6;padding:12px 18px;border-radius:14px;font-size:14px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.25);opacity:0;transition:transform .25s ease,opacity .25s ease;max-width:calc(100% - 32px);text-align:center;pointer-events:none}"
+"#toast.show{transform:translate(-50%,0);opacity:1}"
+".modal{position:fixed;inset:0;z-index:250;background:rgba(0,0,0,.55);display:none;align-items:flex-end;justify-content:center}"
+".modal.show{display:flex}"
+".modal .sheet{background:#fff;color:#172b25;border-radius:20px 20px 0 0;padding:20px;width:min(100%,480px);box-shadow:0 -10px 40px rgba(0,0,0,.25);max-height:85vh;overflow:auto}"
+".modal .sheet h2{margin:0 0 8px;font-size:18px;color:#176b48}"
+".modal .actions{display:flex;gap:8px;margin-top:16px}.modal .actions button{flex:1}"
+".modal .iconbtn.close{float:right;background:#eef4ef;color:#315b43;min-height:36px;padding:6px 12px}"
+".dark .modal .sheet{background:#1a2920;color:#e5eee7}.dark .modal .sheet h2{color:#a5dfb8}";
const st=document.createElement("style");st.textContent=css;document.head.appendChild(st);

let toastTimer=null,_confirmResolve=null;
function ensureToastModal(){
 if(!document.getElementById("toast")){const t=document.createElement("div");t.id="toast";t.setAttribute("role","status");document.body.appendChild(t);}
 if(!document.getElementById("confirmModal")){const m=document.createElement("div");m.className="modal";m.id="confirmModal";m.innerHTML='<div class="sheet"><h2 id="confirmTitle"></h2><p class="hint" id="confirmMsg" style="line-height:1.6"></p><div class="actions"><button id="confirmOk">নিশ্চিত করুন</button><button class="secondary" id="confirmCancel">বাতিল</button></div></div>';document.body.appendChild(m);
  document.getElementById("confirmOk").onclick=()=>resolveConfirm(true);
  document.getElementById("confirmCancel").onclick=()=>resolveConfirm(false);}
 if(!document.getElementById("modal")){const m=document.createElement("div");m.className="modal";m.id="modal";m.innerHTML='<div class="sheet"><button class="secondary" style="float:right" onclick="closeModal()">✕</button><div id="modalContent"></div></div>';document.body.appendChild(m);}
}
function resolveConfirm(v){document.getElementById("confirmModal")?.classList.remove("show");if(_confirmResolve){const r=_confirmResolve;_confirmResolve=null;r(v);}}
window.toast=function(msg){ensureToastModal();const t=document.getElementById("toast");if(!t)return;t.textContent=msg;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2600);};
window.askYesNo=function(title,msg){ensureToastModal();return new Promise(res=>{_confirmResolve=res;document.getElementById("confirmTitle").textContent=title;document.getElementById("confirmMsg").textContent=msg;document.getElementById("confirmModal").classList.add("show");});};
window.openModal=function(content){ensureToastModal();const mc=document.getElementById("modalContent");if(mc)mc.innerHTML=content;document.getElementById("modal")?.classList.add("show");};
window.closeModal=function(){document.getElementById("modal")?.classList.remove("show");};

/* ---- month close / reopen ---- */
window.guardMonth=function(m,what){if(isMonthClosed(m)){toast((what||"পরিবর্তন")+" — "+fmtMonth(m)+" মাসটি বন্ধ করা আছে। বদলাতে হলে আগে রিপোর্ট পেজ থেকে মাসটি খুলুন।");return true;}return false;};
function updateCloseMonthBtn(){const m=document.getElementById("reportMonth")?.value||monthNow();const b=document.getElementById("closeMonthBtn"),s=document.getElementById("closeMonthStatus");if(b)b.textContent=isMonthClosed(m)?"মাস খুলুন":"মাস বন্ধ করুন";if(s)s.textContent=isMonthClosed(m)?"বন্ধ করা আছে":"";}
window.updateCloseMonthBtn=updateCloseMonthBtn;
window.closeMonth=function(){
 const m=document.getElementById("reportMonth")?.value||monthNow();
 if(isMonthClosed(m)){toast("এই মাসটি ইতিমধ্যে বন্ধ আছে");return;}
 askYesNo("মাস বন্ধ করবেন?",fmtMonth(m)+" বন্ধ করবেন? এরপর এই মাসের মিল, জমা ও খরচ আর বদলানো যাবে না।").then(ok=>{
  if(!ok)return;
  const rows=data(m),tot=totals(m),days=dim(m);
  const perCustomer=rows.map(c=>({id:c.id,meals:c.meals,bill:c.bill}));
  const daily={};
  db.customers.forEach(c=>{const arr=[];for(let d=1;d<=days;d++)arr.push(meal(m+"-"+String(d).padStart(2,"0"),c));daily[c.id]=arr;});
  db.mealRates=db.mealRates||{};
  db.customers.forEach(c=>{for(let d=1;d<=days;d++){const date=m+"-"+String(d).padStart(2,"0");if(!db.mealRates[date])db.mealRates[date]={};if(db.mealRates[date][c.id]===undefined)db.mealRates[date][c.id]=mealRate(date,c);}});
  db.closedMonths=db.closedMonths||[];
  db.closedMonths.push({month:m,bill:tot.bill,paid:tot.paid,expenses:(db.expenses||[]).filter(e=>e.date.startsWith(m)).reduce((s,e)=>s+Number(e.amount||0),0),closedAt:today(),perCustomer,daily});
  save();updateCloseMonthBtn();toast("মাস বন্ধ হয়েছে।");
 });
};
window.reopenMonth=function(){
 const m=document.getElementById("reportMonth")?.value||monthNow();
 askYesNo("মাস খুলবেন?",fmtMonth(m)+" আবার খুলবেন?").then(ok=>{
  if(!ok)return;
  db.closedMonths=(db.closedMonths||[]).filter(x=>x.month!==m);
  save();updateCloseMonthBtn();toast("মাস খোলা হয়েছে।");
 });
};
window.toggleCloseMonth=function(){const m=document.getElementById("reportMonth")?.value||monthNow();if(isMonthClosed(m))reopenMonth();else closeMonth();};

/* ---- pause / holiday editor ---- */
window.editPause=function(id){
 const c=(db.customers||[]).find(x=>String(x.id)===String(id));if(!c)return;
 openModal('<h2>ছুটি নির্ধারণ — '+esc(c.name)+'</h2><p class="hint">ছুটির দিনগুলোতে মিল ০ ধরা হবে।</p><label style="display:block;margin:10px 0">শুরু<br><input type="date" id="pauseFromInput" value="'+esc(c.pauseFrom||'')+'" style="width:100%"></label><label style="display:block;margin:10px 0">শেষ<br><input type="date" id="pauseToInput" value="'+esc(c.pauseTo||'')+'" style="width:100%"></label><div class="actions"><button onclick="savePause(\''+esc(c.id)+'\')">সংরক্ষণ</button><button class="secondary" onclick="clearPause(\''+esc(c.id)+'\')">ছুটি তুলে দিন</button></div>');
};
window.savePause=function(id){
 const c=(db.customers||[]).find(x=>String(x.id)===String(id));if(!c)return;
 const f=document.getElementById("pauseFromInput")?.value||"",t=document.getElementById("pauseToInput")?.value||"";
 if(!f||!t)return toast("শুরু ও শেষের তারিখ দিন");
 if(t<f)return toast("শেষের তারিখ শুরুর আগে হতে পারে না");
 c.pauseFrom=f;c.pauseTo=t;save();closeModal();toast("ছুটি সংরক্ষণ হয়েছে");
};
window.clearPause=function(id){
 const c=(db.customers||[]).find(x=>String(x.id)===String(id));if(!c)return;
 delete c.pauseFrom;delete c.pauseTo;save();closeModal();toast("ছুটি তুলে দেওয়া হয়েছে");
};

/* ---- session Undo (in-memory, max 10) ---- */
let undoStack=[],undoing=false;
const _saveForUndo=window.save;
window.save=function(){if(!undoing){try{const s=localStorage.getItem(DB_KEY);if(s){undoStack.push(s);if(undoStack.length>10)undoStack.shift();}}catch(e){}}return _saveForUndo.apply(this,arguments);};
window.doUndo=function(){
 const s=undoStack.pop();
 if(!s){toast("আর কিছু ফেরানো যাবে না");return;}
 undoing=true;
 try{const d=JSON.parse(s);if(d&&Array.isArray(d.customers)){db=d;}}catch(e){}
 _saveForUndo();undoing=false;toast("আগের অবস্থায় ফেরানো হয়েছে");
};

/* ---- wire up ---- */
const prevReportB=window.report;
window.report=function(){prevReportB();updateCloseMonthBtn();};
function initBatchB(){ensureToastModal();updateCloseMonthBtn();}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initBatchB);else initBatchB();
})();

/* Batch C — Google Sheets backup client (settings EMPTY by default; user enters own URL/key). */
(function(){
"use strict";
function fmtSheetDT(iso){try{const d=new Date(iso);return d.toLocaleDateString("bn-BD",{day:"numeric",month:"long",year:"numeric"})+" "+d.toLocaleTimeString("bn-BD",{hour:"numeric",minute:"2-digit"});}catch(e){return iso||"";}}
function sheetSetMsg(msg){const el=document.getElementById("sheetStatus");if(el)el.textContent=msg;}
function sheetNeedUrl(){if(!db.sheetUrl){toast("আগে Apps Script URL বসান।");return true;}return false;}

function toSheetPayload(src){
 const d=JSON.parse(JSON.stringify(src||{}));
 const customers=(d.customers||[]).map(c=>({id:c.id,name:c.name,rate:Number(c.rate)||0,openingDue:Number(c.openingDue)||0,archived:c.active===false,start:c.startDate||"",pauseFrom:c.pauseFrom||"",pauseTo:c.pauseTo||""}));
 const meals=[];
 const rates=d.mealRates||{};
 Object.keys(d.meals||{}).forEach(date=>{
  const day=d.meals[date]||{};
  Object.keys(day).forEach(cid=>{
   const count=Number(day[cid]);
   if(!Number.isFinite(count))return;
   const cust=(d.customers||[]).find(x=>String(x.id)===String(cid));
   meals.push({id:date+"_"+cid,cid,date,count,rate:Number((rates[date]||{})[cid])||Number(cust&&cust.rate)||0});
  });
 });
 const deposits=(d.payments||[]).map(p=>({id:p.id,cid:p.cid,date:p.date,amount:Number(p.amount)||0,method:p.method||"নগদ"}));
 const expenses=(d.expenses||[]).map(e=>({id:e.id,date:e.date,title:e.title,category:e.category||"",amount:Number(e.amount)||0}));
 return {business:d.business||"মিল হিসাব",customers,meals,deposits,expenses,closedMonths:d.closedMonths||[],mealRates:d.mealRates||{},defaultsFrom:"2026-11"};
}
function fromSheetData(data){
 if(!data||!Array.isArray(data.customers)||!Array.isArray(data.meals)||!Array.isArray(data.deposits))throw new Error("bad backup");
 const meals={},mealRates={};
 data.meals.forEach(m=>{
  if(!m||!m.date||!m.cid)return;
  const n=Number(m.count);
  if(!Number.isFinite(n))return;
  if(!meals[m.date])meals[m.date]={};
  meals[m.date][m.cid]=n;
  if(m.rate!==undefined){if(!mealRates[m.date])mealRates[m.date]={};mealRates[m.date][m.cid]=Number(m.rate)||0;}
 });
 const customers=data.customers.map(c=>{
  const o={id:c.id,name:c.name,rate:Number(c.rate)||0,openingDue:Number(c.openingDue)||0,active:c.archived?false:true,startDate:c.start||""};
  if(c.pauseFrom)o.pauseFrom=c.pauseFrom;
  if(c.pauseTo)o.pauseTo=c.pauseTo;
  return o;
 });
 return {
  business:data.business||"মিল হিসাব",
  customers,
  meals,
  mealRates:data.mealRates||mealRates,
  payments:(data.deposits||[]).map(x=>({id:x.id,cid:x.cid,date:x.date,amount:Number(x.amount)||0,method:x.method||"নগদ"})),
  expenses:(data.expenses||[]).map(e=>({id:e.id,date:e.date,title:e.title,category:e.category||"",amount:Number(e.amount)||0})),
  closedMonths:data.closedMonths||[]
 };
}
window.toSheetPayload=toSheetPayload;
window.fromSheetData=fromSheetData;

window.sheetSaveSettings=function(){
 db.sheetUrl=(document.getElementById("sheetUrlInput").value||"").trim();
 db.sheetKey=document.getElementById("sheetKeyInput").value||"";
 save();sheetSetMsg("Google Sheet সেটিংস সংরক্ষণ হয়েছে");toast("Google Sheet সেটিংস সংরক্ষণ হয়েছে");
};
window.sheetPing=async function(){
 if(sheetNeedUrl())return;sheetSetMsg("সংযোগ পরীক্ষা করা হচ্ছে…");
 try{
  const r=await fetch(db.sheetUrl+(db.sheetUrl.includes("?")?"&":"?")+"action=ping");
  if(!r.ok)throw Error("http"+r.status);
  const j=await r.json();
  if(j&&j.ok)sheetSetMsg("সংযোগ ঠিক আছে — Script কাজ করছে।");else sheetSetMsg("Script সাড়া দিলেও সংযোগ ঠিক হয়নি। URL দেখুন।");
 }catch(e){sheetSetMsg("সংযোগ হয়নি — ইন্টারনেট নেই বা Script URL ভুল। Deploy করা আছে কি না দেখুন।");}
};
window.sheetBackup=async function(){
 if(sheetNeedUrl())return;sheetSetMsg("ব্যাকআপ পাঠানো হচ্ছে…");
 try{
  const payload=toSheetPayload(db);
  const r=await fetch(db.sheetUrl,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action:"backup",key:db.sheetKey,data:payload,meta:{business:payload.business,updatedAt:new Date().toISOString()}})});
  if(!r.ok)throw Error("http"+r.status);
  const j=await r.json();
  if(j&&j.ok){db.sheetLastBackup=new Date().toISOString();save();const c=j.counts||{};sheetSetMsg("ব্যাকআপ হয়েছে — "+fmtSheetDT(db.sheetLastBackup)+" · "+bnFontNumber(c.customers||0)+" কাস্টমার · "+bnFontNumber(c.meals||0)+" মিল · "+bnFontNumber(c.deposits||0)+" জমা · "+bnFontNumber(c.expenses||0)+" খরচ");}
  else if(j&&j.error==="bad_key"){sheetSetMsg("ব্যাকআপ কি মেলেনি। সেটিংসে সঠিক কি লিখুন।");}
  else{sheetSetMsg("ব্যাকআপ হয়নি — Script থেকে সঠিক উত্তর আসেনি।");}
 }catch(e){sheetSetMsg("ব্যাকআপ হয়নি — ইন্টারনেট নেই বা Script URL ভুল।");}
};
window.sheetRestore=async function(){
 if(sheetNeedUrl())return;
 const ok=await askYesNo("Sheet থেকে ফেরত আনবেন?","Sheet-এর শেষ ব্যাকআপ দিয়ে ফোনের বর্তমান ডেটা প্রতিস্থাপন করবেন? আগে JSON ব্যাকআপ ডাউনলোড করে রাখা ভালো।");
 if(!ok)return;
 sheetSetMsg("Sheet থেকে ব্যাকআপ আনা হচ্ছে…");
 try{
  const r=await fetch(db.sheetUrl+(db.sheetUrl.includes("?")?"&":"?")+"action=latest&key="+encodeURIComponent(db.sheetKey||""));
  if(!r.ok)throw Error("http"+r.status);
  const j=await r.json();
  if(j&&j.error==="bad_key"){sheetSetMsg("ব্যাকআপ কি মেলেনি। সেটিংসে সঠিক কি লিখুন।");return;}
  if(j&&j.error==="no_backup"){sheetSetMsg("Sheet-এ এখনো কোনো ব্যাকআপ নেই। আগে \"এখনই ব্যাকআপ নিন\" চাপুন।");return;}
  if(!j||!j.ok||!j.data){sheetSetMsg("Sheet থেকে ব্যাকআপ আনা যায়নি।");return;}
  let res;try{res=fromSheetData(j.data);}catch(e){sheetSetMsg("Sheet-এর ব্যাকআপটি সঠিক নয় — ফেরত আনা হয়নি।");return;}
  const _su=db.sheetUrl,_sk=db.sheetKey,_sl=db.sheetLastBackup;
  db=res;db.sheetUrl=_su;db.sheetKey=_sk;db.sheetLastBackup=_sl;
  save();go("home");toast("Sheet থেকে ব্যাকআপ ফেরত আনা হয়েছে।");
 }catch(e){sheetSetMsg("ফেরত আনা যায়নি — ইন্টারনেট নেই বা Script URL ভুল।");}
};

function injectSheetUI(){
 const box=document.querySelector("#backup .box");
 if(!box||document.getElementById("sheetUrlInput"))return;
 if(typeof db.sheetUrl!=="string")db.sheetUrl="";
 if(typeof db.sheetKey!=="string")db.sheetKey="";
 const div=document.createElement("div");
 div.innerHTML='<hr><b>Google Sheet ব্যাকআপ</b><p class="hint">নিজের Google Sheet-এ ব্যাকআপ রাখুন। Apps Script Web App URL আর ব্যাকআপ কি বসান — খালি থাকলে Sheet ব্যাকআপ চলবে না।</p>'
 +'<label style="display:block;margin:8px 0">Apps Script Web App URL<br><input id="sheetUrlInput" type="url" inputmode="url" placeholder="https://script.google.com/macros/s/.../exec" value="'+esc(db.sheetUrl||'')+'" style="width:100%"></label>'
 +'<label style="display:block;margin:8px 0">ব্যাকআপ কি<br><input id="sheetKeyInput" type="password" placeholder="আপনার গোপন কি" value="'+esc(db.sheetKey||'')+'" style="width:100%"></label>'
 +'<div class="row"><button onclick="sheetSaveSettings()">সেটিংস সংরক্ষণ</button><button class="secondary" onclick="sheetPing()">সংযোগ পরীক্ষা করুন</button></div>'
 +'<div class="row" style="margin-top:8px"><button onclick="sheetBackup()">এখনই ব্যাকআপ নিন</button><button class="secondary" onclick="sheetRestore()">Sheet থেকে ফিরিয়ে আনুন</button></div>'
 +'<p id="sheetStatus" class="hint"></p>';
 box.appendChild(div);
 if(db.sheetLastBackup)sheetSetMsg("শেষ Sheet ব্যাকআপ: "+fmtSheetDT(db.sheetLastBackup));
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",injectSheetUI);else injectSheetUI();
})();
