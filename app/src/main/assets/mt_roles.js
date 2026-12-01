const MT_BASE = "https://munjani-toyota-3004c-default-rtdb.asia-southeast1.firebasedatabase.app/munjani_teams";
const HOD_PIN = "2026";
const normSO = s => typeof s === "string" ? {name:s, user:"", pass:""} : {name:s.name||"", user:s.user||"", pass:s.pass||""};
const DEFAULT_TEAMS = {
  tls: [
    { id:"tl_hadeep", name:"HADEEP SAINI", branch:"Amit Nagar - Vadodara", user:"", pass:"", sos:["DHUMIL PARIKH","SAURABH MISHRA","JASH SHAH","PARESH RANA","POOJA SHEVANE","DEEPAK RAWAL"].map(normSO) },
    { id:"tl_wasim", name:"WASIM PATHAN", branch:"Amit Nagar - Vadodara", user:"", pass:"", sos:["SOHEIL MIRZA","AMIT PAREKH","MEHJABEEN PATHAN","YASH PRAJAPATI","JIGIESH PANDYA","KAMLESH SOLANKI","MEETRAJSINH RAULJI","CHANDRAVADAN JADAV","FAZAL SHAIKH"].map(normSO) }
  ],
  managers: []
};
let mtData = JSON.parse(localStorage.getItem("mt_data_v2") || "null") || JSON.parse(JSON.stringify(DEFAULT_TEAMS));
mtData.tls.forEach(t => { t.sos=(t.sos||[]).map(normSO); t.user=t.user||""; t.pass=t.pass||""; });
mtData.managers = mtData.managers || [];
let mtVisits = JSON.parse(localStorage.getItem("mt_visits_v2") || "[]");
let hodTab = "activity", hodBranchFilter = "ALL", hodTlFilter = "ALL";

function showDlg(title, fields, onOk){
  let d = document.getElementById("mtDlg");
  if(!d){
    d = document.createElement("div"); d.id="mtDlg";
    d.style.cssText="position:fixed;inset:0;background:rgba(15,23,42,.78);z-index:99999;display:flex;align-items:center;justify-content:center;padding:18px;font-family:system-ui,sans-serif";
    document.body.appendChild(d);
  }
  const fHtml = fields.map((f,i)=> f.type==="select"
    ? `<label style="display:block;font-size:12px;font-weight:700;margin:6px 0 3px">${f.label}</label><select id="df_${i}" style="width:100%;padding:10px;border:1.5px solid #cbd5e1;border-radius:9px;font-size:14px">${f.opts.map(o=>`<option value="${o.v}">${o.t}</option>`).join("")}</select>`
    : `<label style="display:block;font-size:12px;font-weight:700;margin:6px 0 3px">${f.label}</label><input id="df_${i}" type="${f.type||'text'}" value="${f.val||''}" placeholder="${f.ph||''}" style="width:100%;box-sizing:border-box;padding:10px;border:1.5px solid #cbd5e1;border-radius:9px;font-size:14px">`).join("");
  d.innerHTML = `<div style="width:100%;max-width:340px;background:#fff;color:#0f172a;border-radius:16px;padding:18px;box-shadow:0 20px 50px rgba(0,0,0,.4)"><div style="font-weight:800;font-size:16px;margin-bottom:8px;color:#b91c1c">${title}</div>${fHtml}<div id="dlgErr" style="color:#dc2626;font-size:12px;font-weight:700;margin-top:6px"></div><div style="display:flex;gap:8px;margin-top:12px"><button type="button" id="dlgCancel" style="flex:1;padding:10px;border-radius:9px;border:1px solid #cbd5e1;background:#f1f5f9;font-weight:700">Cancel</button><button type="button" id="dlgOk" style="flex:1;padding:10px;border-radius:9px;border:none;background:#dc2626;color:#fff;font-weight:800">Confirm →</button></div></div>`;
  d.style.display="flex";
  document.getElementById("dlgCancel").onclick = ()=> d.style.display="none";
  document.getElementById("dlgOk").onclick = ()=> {
    const vals = fields.map((_,i)=>document.getElementById("df_"+i).value.trim());
    if(onOk(vals, msg => document.getElementById("dlgErr").textContent=msg) !== false) d.style.display="none";
  };
}
function applyTheme(m){ document.body.classList.toggle("mt-dark", m==="dark"); localStorage.setItem("mt_theme", m); const l=document.getElementById("themeLbl"); if(l)l.textContent=m==="dark"?"🌙 Dark":"☀️ Light"; }
function toggleTheme(){ applyTheme(document.body.classList.contains("mt-dark")?"light":"dark"); }
function toggleHamb(s){
  if(s){
    const sess=JSON.parse(localStorage.getItem("mt_session_v2")||"null");
    const hodBtn=document.querySelector("#hambPanel button[onclick*='openHOD']");
    if(hodBtn){
      if(!sess||sess.role==="SO") hodBtn.style.display="none";
      else if(sess.role==="TL"||sess.role==="MANAGER"){ hodBtn.style.display="flex"; hodBtn.querySelector("span").textContent="📊 My Dashboard"; hodBtn.onclick=()=>{toggleHamb(false);openRolePanel(sess);}; }
      else { hodBtn.style.display="flex"; hodBtn.querySelector("span").textContent="👔 Head Of Department"; hodBtn.onclick=()=>{toggleHamb(false);openRolePanel(sess);}; }
    }
  }
  document.getElementById("hambDrawer").style.display=s?"block":"none";
}
function setSyncStatus(t,bg="#dcfce7",fg="#166534"){ const p=document.getElementById("syncPill"); if(p){p.textContent=t;p.style.background=bg;p.style.color=fg;} }
async function syncAllCloud(){
  try{
    setSyncStatus("☁️ Syncing...","#fef9c3","#854d0e");
    const [rt, rv] = await Promise.all([fetch(MT_BASE+".json?t="+Date.now()).then(r=>r.json()), fetch(MT_BASE+"_visits.json?t="+Date.now()).then(r=>r.json()).catch(()=>null)]);
    if(rt && Array.isArray(rt.tls) && rt.tls.length){ mtData=rt; mtData.tls.forEach(t=>{t.sos=(t.sos||[]).map(normSO);t.user=t.user||"";t.pass=t.pass||"";}); mtData.managers=mtData.managers||[]; localStorage.setItem("mt_data_v2", JSON.stringify(mtData)); }
    else { await pushTeamsCloud(); }
    if(Array.isArray(rv)){ mtVisits=rv; localStorage.setItem("mt_visits_v2", JSON.stringify(mtVisits)); }
    setSyncStatus("☁️ Live Synced");
  }catch(e){ setSyncStatus("Offline Cache","#fee2e2","#991b1b"); }
  applySession();
  if(document.getElementById("mgrModal").style.display==="flex") renderPanel();
}
async function pushTeamsCloud(){
  localStorage.setItem("mt_data_v2", JSON.stringify(mtData));
  try{ setSyncStatus("☁️ Saving...","#fef9c3","#854d0e"); await fetch(MT_BASE+".json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(mtData)}); setSyncStatus("☁️ Live Synced"); }
  catch(e){ setSyncStatus("Saved Local","#fee2e2","#991b1b"); }
  applySession();
}
async function pushVisitCloud(v){ mtVisits.unshift(v); localStorage.setItem("mt_visits_v2", JSON.stringify(mtVisits)); try{ await fetch(MT_BASE+"_visits.json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(mtVisits)}); }catch(e){} }
function getBranchesList(){ const b=Array.from(document.querySelectorAll('select')).find(x=>/Vadodara|Surat/i.test(x.textContent)); return b?Array.from(b.options).map(o=>o.value):["Amit Nagar - Vadodara","Block No-49, Tadkuva, Vyara","Bodeli - Chhota Udaipur","Piplod - Surat","Rajpipla - Narmada","Sevasi - Vadodara","Udhana Sachin Road - Surat","Varachha Main Road - Surat"]; }
function populateTLAndSO(){
  const s0=JSON.parse(localStorage.getItem("mt_session_v2")||"null"); if(s0&&s0.role==="SO")return;
  const tlSel=document.getElementById("tlSelect"), soSel=document.getElementById("soSelect"); if(!tlSel||!soSel)return;
  const bSel=Array.from(document.querySelectorAll('select')).find(x=>/Vadodara|Surat/i.test(x.textContent));
  const list=mtData.tls.filter(t=>(t.branch||"").trim()===(bSel?bSel.value.trim():""));
  if(!list.length){ tlSel.innerHTML='<option value="">No TL in branch</option>'; soSel.innerHTML='<option value="__custom__">Type SO manually</option>'; return; }
  tlSel.innerHTML=list.map(t=>`<option value="${t.id}">TL: ${t.name}</option>`).join("");
  tlSel.onchange=onTLChange; soSel.onchange=onSOChange; onTLChange();
}
function onTLChange(){ const tlSel=document.getElementById("tlSelect"), soSel=document.getElementById("soSelect"), tl=mtData.tls.find(t=>t.id===tlSel.value); if(!tl){soSel.innerHTML='<option value="__custom__">Type SO manually</option>';return;} soSel.innerHTML=tl.sos.map(x=>`<option value="${x.name}">${x.name}</option>`).join("")+'<option value="__custom__">+ Other SO</option>'; onSOChange(); }
function onSOChange(){ const soSel=document.getElementById("soSelect"), soInp=document.getElementById("soName"); if(!soInp)return; if(soSel.value==="__custom__"){soInp.style.display="";soInp.value="";}else{soInp.value=soSel.value;} }
function wireUI(){
  const soInp=document.getElementById("soName");
  if(soInp && !document.getElementById("tlSelect")){
    const w=document.createElement("div"); w.style.cssText="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;width:100%";
    w.innerHTML='<select id="tlSelect" style="padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:13px"></select><select id="soSelect" style="padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:13px"></select>';
    soInp.parentElement.insertAdjacentElement("afterend", w);
  }
  const lb=document.querySelector("button[onclick*='logout'], .logout-btn")||document.querySelector("header button");
  if(lb && !lb.dataset.wired){ lb.dataset.wired="1"; lb.addEventListener("click",()=>{localStorage.removeItem("mt_session_v2");closeHOD();document.getElementById("soAuthOverlay").style.display="flex";}); }
  if(lb && !document.getElementById("hambBtn")){
    const grp=document.createElement("div");
    grp.style.cssText="display:flex;align-items:center;gap:8px;margin-left:auto";
    lb.parentElement.appendChild(grp);
    grp.appendChild(lb);
    const hb=document.createElement("button");
    hb.id="hambBtn"; hb.type="button"; hb.className="hamb-btn"; hb.textContent="☰";
    hb.onclick=()=>toggleHamb(true);
    grp.appendChild(hb);
  }
  document.querySelectorAll("button").forEach(btn=>{
    if(/Save Field Visit/i.test(btn.textContent) && !btn.dataset.vHook){
      btn.dataset.vHook="1";
      btn.addEventListener("click",()=>{ setTimeout(()=>{
        const bSel=Array.from(document.querySelectorAll('select')).find(x=>/Vadodara|Surat/i.test(x.textContent)), sels=Array.from(document.querySelectorAll("select")), inps=Array.from(document.querySelectorAll("input"));
        const pick=ph=>(inps.find(i=>new RegExp(ph,"i").test(i.placeholder||""))?.value||"").trim(), cust=pick("Customer Name"); if(!cust)return;
        pushVisitCloud({id:Date.now(),date:new Date().toISOString().slice(0,10),branch:bSel?bSel.value:"",tl:(document.getElementById("tlSelect")?.value||"").replace(/^TL:\s*/i,""),so:document.getElementById("soName")?.value||"",cust,mobile:pick("Mobile"),area:pick("Area"),model:sels.find(s=>/Glanza|Hyryder|Fortuner|Innova/i.test(s.innerHTML))?.value||"",outcome:sels.find(s=>/Test Drive|Booked|Hot/i.test(s.innerHTML))?.value||"",remarks:pick("feedback|remark")});
      },120); });
    }
  });
}
async function doRoleLogin(){
  const u=document.getElementById("authUser").value.trim().toLowerCase(), p=document.getElementById("authPass").value.trim(), err=document.getElementById("authErr");
  if(!u||!p){err.textContent="Enter Username & Password";return;}
  err.textContent="Checking..."; await syncAllCloud();
  const mgr=mtData.managers.find(m=>m.user&&m.user.toLowerCase()===u&&m.pass===p);
  if(mgr){localStorage.setItem("mt_session_v2",JSON.stringify({role:"MANAGER",name:mgr.name,user:mgr.user,branch:mgr.branch,perms:mgr.perms||{}}));err.textContent="";applySession();return;}
  const tl=mtData.tls.find(t=>t.user&&t.user.toLowerCase()===u&&t.pass===p);
  if(tl){localStorage.setItem("mt_session_v2",JSON.stringify({role:"TL",name:tl.name,user:tl.user,tlId:tl.id,branch:tl.branch}));err.textContent="";applySession();return;}
  for(const t of mtData.tls){ const so=t.sos.find(s=>s.user&&s.user.toLowerCase()===u&&s.pass===p); if(so){localStorage.setItem("mt_session_v2",JSON.stringify({role:"SO",name:so.name,user:so.user,tlName:t.name,branch:t.branch}));err.textContent="";applySession();return;} }
  err.textContent="Invalid Username or Password!";
}
function applySession(){
  wireUI();
  const sess=JSON.parse(localStorage.getItem("mt_session_v2")||"null"), ov=document.getElementById("soAuthOverlay"), bSel=Array.from(document.querySelectorAll('select')).find(x=>/Vadodara|Surat/i.test(x.textContent)), tlSel=document.getElementById("tlSelect"), soSel=document.getElementById("soSelect"), soInp=document.getElementById("soName");
  if(!sess){ov.style.display="flex";return;}
  ov.style.display="none";
  if(sess.role==="SO"){
    let liveTL=null,liveSO=null; for(const t of mtData.tls){const hit=t.sos.find(s=>s.user&&s.user.toLowerCase()===sess.user.toLowerCase());if(hit){liveTL=t;liveSO=hit;break;}}
    const br=liveTL?liveTL.branch:sess.branch, tlN=liveTL?liveTL.name:sess.tlName, soN=liveSO?liveSO.name:sess.name;
    if(bSel){bSel.value=br;bSel.disabled=true;} if(tlSel){tlSel.innerHTML=`<option value="${tlN}">TL: ${tlN}</option>`;tlSel.disabled=true;} if(soSel){soSel.innerHTML=`<option value="${soN}">${soN}</option>`;soSel.disabled=true;} if(soInp){soInp.value=soN;soInp.readOnly=true;}
  } else if(sess.role==="TL"||sess.role==="HOD"){
    if(bSel){if(sess.branch)bSel.value=sess.branch; bSel.disabled=true;}
    if(tlSel){ tlSel.innerHTML=`<option value="${sess.tlId||''}">TL: ${sess.name}</option>`; tlSel.disabled=true; tlSel.onchange=onTLChange; }
    if(soSel){ soSel.disabled=false; soSel.onchange=onSOChange; }
    onTLChange();
    openRolePanel(sess);
  } else { if(bSel){if(sess.branch)bSel.value=sess.branch; bSel.disabled=false;} populateTLAndSO(); if(sess.role==="MANAGER") openRolePanel(sess); }
}
function openHOD(){
  showDlg("👔 Head Of Department Login",[{label:"HOD ID",val:"",ph:"Enter: HOD"},{label:"HOD PIN",type:"password",ph:"Enter: 2026"}],(v,err)=>{ if(v[0].toUpperCase()!=="HOD"||v[1]!==HOD_PIN){err("Invalid HOD ID or PIN!");return false;}
    
    const s={role:"HOD",name:"Head Of Department",perms:{allBranches:true,editTeams:true,exportExcel:true,manageLogins:true}};
    localStorage.setItem("mt_session_v2",JSON.stringify(s)); document.getElementById("soAuthOverlay").style.display="none"; openRolePanel(s);
  });
}
function openRolePanel(sess){
  window._curPanelSess=sess;
  const hdrSpan=document.querySelector("#mgrModal .full-hdr span");
  if(hdrSpan){
    const ttl = sess.role==="TL" ? `👤 TL Dashboard — ${sess.name}` : sess.role==="MANAGER" ? `👔 Manager — ${sess.name}` : "👔 Head Of Department";
    hdrSpan.innerHTML = `${ttl} <span id="syncPill" class="sync-pill">☁️ Live Synced</span>`;
  }
  const cb=document.querySelector("#mgrModal .full-hdr button");if(cb){if(sess.role==="TL"||sess.role==="HOD"){cb.textContent="Logout 🔒";cb.style.cssText="background:#dc2626;color:#fff;border:none;border-radius:8px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer";cb.onclick=()=>{localStorage.removeItem("mt_session_v2");closeHOD();document.getElementById("soAuthOverlay").style.display="flex";};}else{cb.textContent="✕";cb.style.cssText="background:none;border:none;color:#fff;font-size:20px;cursor:pointer";cb.onclick=closeHOD;}}
  document.getElementById("mgrModal").style.display="flex";
  renderPanel();
}
function closeHOD(){ document.getElementById("mgrModal").style.display="none"; }
function openAbout(){ const br=getBranchesList().map(b=>`<li>${b}</li>`).join(""); document.getElementById("aboutBody").innerHTML=`<div class="tl-card" style="border-left:4px solid #dc2626"><div style="font-weight:800;font-size:15px;color:#dc2626;margin-bottom:6px">Main Branch : Munjani Toyota</div><div><b>Address:</b><br>F2, Munjani House, Jivan Jyot Theatre Compound, near Agrawal Eye Hospital, Shiv Nagar, Satyanagar Society, Udhana, Surat, Gujarat 394210</div><div style="margin-top:8px"><b>Phone:</b> <a href="tel:08879440645" style="color:#dc2626;font-weight:700;text-decoration:none">088794 40645</a></div></div><div class="tl-card"><div style="font-weight:700;margin-bottom:6px">Branches (${getBranchesList().length})</div><ul style="padding-left:18px;margin:0;line-height:1.7">${br}</ul></div>`; document.getElementById("aboutModal").style.display="flex"; }
function getFilteredVisits(sess){ return mtVisits.filter(v=>{ if(sess.role==="TL"||sess.role==="HOD")return(v.tl||"").toUpperCase()===(sess.name||"").toUpperCase(); if(sess.role==="MANAGER"&&!sess.perms?.allBranches)return v.branch===sess.branch; if(hodBranchFilter!=="ALL"&&v.branch!==hodBranchFilter)return false; if(hodTlFilter!=="ALL"&&(v.tl||"").toUpperCase()!==hodTlFilter.toUpperCase())return false; return true; }); }
function exportVisitsExcel(sess){ const rows=getFilteredVisits(sess); if(!rows.length){showDlg("Notice",[{label:"No visit data yet!",val:"OK"}],()=>{});return;} const esc=s=>String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;"); let tbl='<table border="1"><tr><th>Date</th><th>Branch</th><th>TL</th><th>SO</th><th>Customer</th><th>Mobile</th><th>Area</th><th>Model</th><th>Outcome</th><th>Remarks</th></tr>'; rows.forEach(r=>tbl+=`<tr><td>${esc(r.date)}</td><td>${esc(r.branch)}</td><td>${esc(r.tl)}</td><td>${esc(r.so)}</td><td>${esc(r.cust)}</td><td>${esc(r.mobile)}</td><td>${esc(r.area)}</td><td>${esc(r.model)}</td><td>${esc(r.outcome)}</td><td>${esc(r.remarks)}</td></tr>`); const fn=`MunjaniToyota_${sess.role}_${new Date().toISOString().slice(0,10)}.xls`, full=tbl+"</table>"; if(window.AndroidShare&&window.AndroidShare.shareExcel){window.AndroidShare.shareExcel(fn,full);return;} const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob(["\ufeff"+full],{type:"application/vnd.ms-excel"})); a.download=fn; a.click(); }
function sendVisitsWhatsApp(sess){ const rows=getFilteredVisits(sess), td=rows.filter(r=>/Test Drive/i.test(r.outcome)).length, hot=rows.filter(r=>/Hot|Booked/i.test(r.outcome)).length, lines=rows.slice(0,15).map((r,i)=>`${i+1}. ${r.so} | ${r.cust} (${r.model}) - ${r.outcome}`).join("\n"); window.location.href="https://wa.me/?text="+encodeURIComponent(`*Munjani Toyota ${sess.role} Report*\nVisits: ${rows.length} | Test Drives: ${td} | Hot/Booked: ${hot}\n\n${lines||"No visits yet"}`); }
function renderPanel(){
  const sess=window._curPanelSess||JSON.parse(localStorage.getItem("mt_session_v2")||'{"role":"HOD","perms":{"allBranches":true,"editTeams":true,"exportExcel":true,"manageLogins":true}}');
  const isHOD=sess.role==="HOD", isTL=sess.role==="TL", p=sess.perms||{}, branches=getBranchesList();
  let html=`<div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap"><button type="button" class="btn-xs ${hodTab==='activity'?'btn-add':'btn-swap'}" onclick="hodTab='activity';renderPanel()">📊 Activity & Excel</button>${(isHOD||p.editTeams)?`<button type="button" class="btn-xs ${hodTab==='teams'?'btn-add':'btn-swap'}" onclick="hodTab='teams';renderPanel()">👥 Teams & Logins</button>`:''}${isHOD?`<button type="button" class="btn-xs ${hodTab==='rights'?'btn-add':'btn-swap'}" onclick="hodTab='rights';renderPanel()">🛡️ Manager Rights</button>`:''}<button type="button" class="btn-xs btn-swap" onclick="syncAllCloud()">↻ Sync</button></div>`;
  if(hodTab==="activity"||isTL){
    const rows=getFilteredVisits(sess);
    if(!isTL){ const bOpts='<option value="ALL">All Branches</option>'+branches.map(b=>`<option value="${b}" ${b===hodBranchFilter?'selected':''}>${b}</option>`).join(""), tOpts='<option value="ALL">All TLs</option>'+mtData.tls.map(t=>`<option value="${t.name}" ${t.name===hodTlFilter?'selected':''}>TL: ${t.name}</option>`).join(""); html+=`<div style="display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap">${(isHOD||p.allBranches)?`<select onchange="hodBranchFilter=this.value;renderPanel()" style="flex:1;padding:7px;border-radius:8px;border:1px solid #cbd5e1">${bOpts}</select>`:''}<select onchange="hodTlFilter=this.value;renderPanel()" style="flex:1;padding:7px;border-radius:8px;border:1px solid #cbd5e1">${tOpts}</select></div>`; }
    html+=`<div class="tl-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><b>${isTL?`TL: ${sess.name}`:sess.role}</b> · Visits: <b>${rows.length}</b></div><div style="display:flex;gap:6px">${(isHOD||isTL||p.exportExcel)?`<button type="button" class="btn-add" style="padding:7px 11px;font-size:12px" onclick="exportVisitsExcel(window._curPanelSess)">📥 Export Excel</button>`:''}<button type="button" class="btn-xs" style="background:#16a34a;color:#fff;padding:7px 11px;font-size:12px" onclick="sendVisitsWhatsApp(window._curPanelSess)">💬 WhatsApp</button></div></div>`;
    if(isTL){const myTL=mtData.tls.find(t=>t.name===sess.name);html+=`<div class="tl-card"><b>My Team SOs (${myTL?myTL.sos.length:0}):</b> ${myTL?myTL.sos.map(s=>s.name).join(", "):"-"}</div>`;}
    if(!rows.length)html+='<div class="tl-card" style="text-align:center;color:#64748b">No visits synced yet.</div>';
    rows.slice(0,50).forEach(r=>html+=`<div class="tl-card" style="padding:10px"><b>${r.cust}</b> (${r.mobile||'-'}) · <span style="color:#dc2626;font-weight:700">${r.outcome}</span><div style="font-size:12px;color:#475569;margin-top:3px">SO: <b>${r.so}</b> | TL: ${r.tl} | ${r.branch}<br>${r.model} · ${r.area} · ${r.date}</div></div>`);
  } else if(hodTab==="teams"){
    const bOpts=branches.map(b=>`<option value="${b}">${b}</option>`).join("");
    html+=`<div class="tl-card" style="border-left:4px solid #dc2626"><div style="font-weight:700;margin-bottom:8px">+ Add Team Leader (TL)</div><div style="display:flex;gap:6px;flex-wrap:wrap"><input id="newTlName" placeholder="TL Name" style="flex:1;min-width:120px;padding:7px;border:1px solid #cbd5e1;border-radius:8px"><select id="newTlBranch" style="flex:1;min-width:120px;padding:7px;border:1px solid #cbd5e1;border-radius:8px">${bOpts}</select><button type="button" class="btn-add" onclick="addTL()">+ Add TL</button></div></div>`;
    mtData.tls.forEach((tl,ti)=>{
      const tlBOpts=branches.map(b=>`<option value="${b}" ${b===tl.branch?'selected':''}>${b}</option>`).join("");
      html+=`<div class="tl-card"><div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap"><b style="color:#dc2626">👤 TL - ${tl.name} (${tl.sos.length})</b><div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap">${(isHOD||p.manageLogins)?`<button type="button" class="btn-xs" style="background:#fef3c7;color:#92400e" onclick="editTLLogin(${ti})">🔑 ${tl.user?'ID: '+tl.user:'TL Login'}</button>`:''}<select onchange="mtData.tls[${ti}].branch=this.value;pushTeamsCloud()" style="padding:4px;border-radius:6px;border:1px solid #cbd5e1;font-size:11px">${tlBOpts}</select><button type="button" class="btn-xs btn-del" onclick="mtData.tls.splice(${ti},1);pushTeamsCloud();renderPanel()">🗑</button></div></div>`;
      tl.sos.forEach((so,si)=>{ const cred=so.user?`<small style="color:#16a34a;display:block">ID: ${so.user} | Pass: ${so.pass}</small>`:'<small style="color:#94a3b8;display:block">No login set</small>'; html+=`<div class="so-chip"><div><span>${so.name}</span>${cred}</div><div style="display:flex;gap:4px">${(isHOD||p.manageLogins)?`<button type="button" class="btn-xs" style="background:#fef3c7;color:#92400e" onclick="editSOLogin(${ti},${si})">🔑 Login</button>`:''}<button type="button" class="btn-xs btn-swap" onclick="swapSO(${ti},${si})">⇄ Swap</button><button type="button" class="btn-xs btn-del" onclick="mtData.tls[${ti}].sos.splice(${si},1);pushTeamsCloud();renderPanel()">✕</button></div></div>`; });
      html+=`<div style="display:flex;gap:5px;margin-top:8px;flex-wrap:wrap"><input id="addSo_${ti}" placeholder="SO Name" style="flex:2;min-width:100px;padding:6px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px"><input id="addSoU_${ti}" placeholder="ID" style="flex:1;min-width:55px;padding:6px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px"><input id="addSoP_${ti}" placeholder="Pass" style="flex:1;min-width:55px;padding:6px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px"><button type="button" class="btn-add" style="padding:6px 10px;font-size:12px" onclick="addSO(${ti})">+ SO</button></div></div>`;
    });
  } else if(hodTab==="rights"&&isHOD){
    const bOpts=branches.map(b=>`<option value="${b}">${b}</option>`).join("");
    html+=`<div class="tl-card" style="border-left:4px solid #dc2626"><div style="font-weight:700;margin-bottom:8px">+ Create Manager & Assign Rights</div><div style="display:flex;gap:6px;flex-wrap:wrap"><input id="mName" placeholder="Manager Name" style="flex:1;min-width:120px;padding:7px;border:1px solid #cbd5e1;border-radius:8px"><input id="mUser" placeholder="Username" style="flex:1;min-width:90px;padding:7px;border:1px solid #cbd5e1;border-radius:8px"><input id="mPass" placeholder="Password" style="flex:1;min-width:90px;padding:7px;border:1px solid #cbd5e1;border-radius:8px"><select id="mBranch" style="flex:1;min-width:130px;padding:7px;border:1px solid #cbd5e1;border-radius:8px">${bOpts}</select><button type="button" class="btn-add" onclick="addManager()">+ Add Manager</button></div></div>`;
    mtData.managers.forEach((m,mi)=>{const mp=m.perms||{};html+=`<div class="tl-card"><div style="display:flex;justify-content:space-between;align-items:center"><b>👔 ${m.name}</b><small>ID: ${m.user} | Pass: ${m.pass} | ${m.branch}</small><button type="button" class="btn-xs btn-del" onclick="mtData.managers.splice(${mi},1);pushTeamsCloud();renderPanel()">🗑</button></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px;font-size:12px"><label><input type="checkbox" ${mp.allBranches?'checked':''} onchange="mtData.managers[${mi}].perms.allBranches=this.checked;pushTeamsCloud()"> View All Branches</label><label><input type="checkbox" ${mp.editTeams?'checked':''} onchange="mtData.managers[${mi}].perms.editTeams=this.checked;pushTeamsCloud()"> Edit/Swap Teams</label><label><input type="checkbox" ${mp.exportExcel?'checked':''} onchange="mtData.managers[${mi}].perms.exportExcel=this.checked;pushTeamsCloud()"> Export Excel</label><label><input type="checkbox" ${mp.manageLogins?'checked':''} onchange="mtData.managers[${mi}].perms.manageLogins=this.checked;pushTeamsCloud()"> Set SO/TL Logins</label></div></div>`;});
  }
  document.getElementById("mgrBody").innerHTML=html;
}
function addTL(){ const n=document.getElementById("newTlName").value.trim().toUpperCase(), b=document.getElementById("newTlBranch").value; if(!n)return; mtData.tls.push({id:"tl_"+Date.now(),name:n,branch:b,user:"",pass:"",sos:[]}); pushTeamsCloud(); renderPanel(); }
function addSO(ti){ const n=document.getElementById("addSo_"+ti).value.trim().toUpperCase(), u=document.getElementById("addSoU_"+ti).value.trim(), p=document.getElementById("addSoP_"+ti).value.trim(); if(!n)return; mtData.tls[ti].sos.push({name:n,user:u,pass:p}); pushTeamsCloud(); renderPanel(); }
function addManager(){ const n=document.getElementById("mName").value.trim().toUpperCase(), u=document.getElementById("mUser").value.trim(), p=document.getElementById("mPass").value.trim(), b=document.getElementById("mBranch").value; if(!n||!u||!p)return; mtData.managers.push({name:n,user:u,pass:p,branch:b,perms:{allBranches:false,editTeams:true,exportExcel:true,manageLogins:true}}); pushTeamsCloud(); renderPanel(); }
function editTLLogin(ti){ const t=mtData.tls[ti]; showDlg("🔑 TL Login: "+t.name,[{label:"Username",val:t.user||""},{label:"Password",val:t.pass||""}],v=>{t.user=v[0];t.pass=v[1];pushTeamsCloud();renderPanel();}); }
function editSOLogin(ti,si){ const s=mtData.tls[ti].sos[si]; showDlg("🔑 SO Login: "+s.name,[{label:"Username",val:s.user||""},{label:"Password",val:s.pass||""}],v=>{s.user=v[0];s.pass=v[1];pushTeamsCloud();renderPanel();}); }
function swapSO(ti,si){ const so=mtData.tls[ti].sos[si], opts=mtData.tls.map((t,i)=>({v:String(i),t:`TL ${t.name} (${t.branch})`})).filter((_,i)=>i!==ti); if(!opts.length){showDlg("Notice",[{label:"Add another TL first!",val:"OK"}],()=>{});return;} showDlg("⇄ Move "+so.name,[{label:"Select New Team Leader",type:"select",opts}],v=>{const i=parseInt(v[0],10);mtData.tls[ti].sos.splice(si,1);mtData.tls[i].sos.push(so);pushTeamsCloud();renderPanel();}); }
window.addEventListener("DOMContentLoaded",()=>{ applyTheme(localStorage.getItem("mt_theme")||"light"); applySession(); syncAllCloud(); });
