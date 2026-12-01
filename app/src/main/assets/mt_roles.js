const MT_BASE = "https://munjani-toyota-3004c-default-rtdb.asia-southeast1.firebasedatabase.app/munjani_teams";
const HOD_ID = "HOD", HOD_PIN = "2026";
const normSO = s => typeof s === "string" ? {name:s, user:"", pass:""} : {name:s.name||"", user:s.user||"", pass:s.pass||""};
const DEFAULT_TEAMS = {
  tls: [
    { id:"tl_hadeep", name:"HADEEP SAINI", branch:"Amit Nagar - Vadodara", user:"", pass:"", sos:["DHUMIL PARIKH","SAURABH MISHRA","JASH SHAH","PARESH RANA","POOJA SHEVANE","DEEPAK RAWAL"].map(normSO) },
    { id:"tl_wasim", name:"WASIM PATHAN", branch:"Amit Nagar - Vadodara", user:"", pass:"", sos:["SOHEIL MIRZA","AMIT PAREKH","MEHJABEEN PATHAN","YASH PRAJAPATI","JIGIESH PANDYA","KAMLESH SOLANKI","MEETRAJSINH RAULJI","CHANDRAVADAN JADAV","FAZAL SHAIKH"].map(normSO) }
  ],
  branches: ["Amit Nagar - Vadodara","Block No-49, Tadkuva, Vyara","Bodeli - Chhota Udaipur","Piplod - Surat","Rajpipla - Narmada","Sevasi - Vadodara","Udhana Sachin Road - Surat","Varachha Main Road - Surat"],
  managers: []
};
let mtData = JSON.parse(localStorage.getItem("mt_data_v2") || "null") || JSON.parse(JSON.stringify(DEFAULT_TEAMS));
mtData.tls.forEach(t => { t.sos=(t.sos||[]).map(normSO); t.user=t.user||""; t.pass=t.pass||""; });
mtData.managers = mtData.managers || [];
mtData.branches = (mtData.branches && mtData.branches.length) ? mtData.branches : JSON.parse(JSON.stringify(DEFAULT_TEAMS.branches));
mtData.hod = mtData.hod || {user:HOD_ID, pass:HOD_PIN};
let mtVisits = JSON.parse(localStorage.getItem("mt_visits_v2") || "[]");
let fBranch = "ALL", fTL = "ALL", fSO = "ALL", roleTab = "activity";

function showDlg(title, fields, onOk){
  let d = document.getElementById("mtDlg");
  if(!d){ d=document.createElement("div"); d.id="mtDlg"; d.style.cssText="position:fixed;inset:0;background:rgba(15,23,42,.78);z-index:99999;display:flex;align-items:center;justify-content:center;padding:18px;font-family:system-ui,sans-serif"; document.body.appendChild(d); }
  const fHtml = fields.map((f,i)=> f.type==="select"
    ? `<label style="display:block;font-size:12px;font-weight:700;margin:6px 0 3px">${f.label}</label><select id="df_${i}" style="width:100%;padding:10px;border:1.5px solid #cbd5e1;border-radius:9px;font-size:14px">${f.opts.map(o=>`<option value="${o.v}">${o.t}</option>`).join("")}</select>`
    : `<label style="display:block;font-size:12px;font-weight:700;margin:6px 0 3px">${f.label}</label><input id="df_${i}" type="${f.type||'text'}" value="${f.val||''}" placeholder="${f.ph||''}" style="width:100%;box-sizing:border-box;padding:10px;border:1.5px solid #cbd5e1;border-radius:9px;font-size:14px">`).join("");
  d.innerHTML = `<div style="width:100%;max-width:340px;background:#fff;color:#0f172a;border-radius:16px;padding:18px;box-shadow:0 20px 50px rgba(0,0,0,.4)"><div style="font-weight:800;font-size:16px;margin-bottom:8px;color:#b91c1c">${title}</div>${fHtml}<div id="dlgErr" style="color:#dc2626;font-size:12px;font-weight:700;margin-top:6px"></div><div style="display:flex;gap:8px;margin-top:12px"><button type="button" id="dlgCancel" style="flex:1;padding:10px;border-radius:9px;border:1px solid #cbd5e1;background:#f1f5f9;font-weight:700">Cancel</button><button type="button" id="dlgOk" style="flex:1;padding:10px;border-radius:9px;border:none;background:#dc2626;color:#fff;font-weight:800">Confirm →</button></div></div>`;
  d.style.display="flex";
  document.getElementById("dlgCancel").onclick = ()=> d.style.display="none";
  document.getElementById("dlgOk").onclick = ()=> { const vals=fields.map((_,i)=>document.getElementById("df_"+i).value.trim()); if(onOk(vals, msg=>document.getElementById("dlgErr").textContent=msg)!==false) d.style.display="none"; };
}
function applyTheme(m){ document.body.classList.toggle("mt-dark", m==="dark"); localStorage.setItem("mt_theme", m); const l=document.getElementById("themeLbl"); if(l)l.textContent=m==="dark"?"🌙 Dark":"☀️ Light"; }
function toggleTheme(){ applyTheme(document.body.classList.contains("mt-dark")?"light":"dark"); }
function toggleHamb(s){
  if(s){ const hb=document.querySelector("#hambPanel button[onclick*='openHOD']"); if(hb) hb.style.display="none"; }
  document.getElementById("hambDrawer").style.display=s?"block":"none";
}
function openAbout(){ const br=getBranchesList().map(b=>`<li>${b}</li>`).join(""); document.getElementById("aboutBody").innerHTML=`<div class="tl-card" style="border-left:4px solid #dc2626"><div style="font-weight:800;font-size:15px;color:#dc2626;margin-bottom:6px">Main Branch : Munjani Toyota</div><div><b>Address:</b><br>F2, Munjani House, Jivan Jyot Theatre Compound, near Agrawal Eye Hospital, Shiv Nagar, Satyanagar Society, Udhana, Surat, Gujarat 394210</div><div style="margin-top:8px"><b>Phone:</b> <a href="tel:08879440645" style="color:#dc2626;font-weight:700;text-decoration:none">088794 40645</a></div></div><div class="tl-card"><div style="font-weight:700;margin-bottom:6px">Branches (${getBranchesList().length})</div><ul style="padding-left:18px;margin:0;line-height:1.7">${br}</ul></div>`; document.getElementById("aboutModal").style.display="flex"; }
async function syncAllCloud(){
  try{
    const [rt, rv] = await Promise.all([fetch(MT_BASE+".json?t="+Date.now()).then(r=>r.json()), fetch(MT_BASE+"_visits.json?t="+Date.now()).then(r=>r.json()).catch(()=>null)]);
    if(rt && Array.isArray(rt.tls) && rt.tls.length){ mtData=rt; mtData.tls.forEach(t=>{t.sos=(t.sos||[]).map(normSO);t.user=t.user||"";t.pass=t.pass||"";}); mtData.managers=mtData.managers||[]; localStorage.setItem("mt_data_v2", JSON.stringify(mtData)); }
    else { await pushTeamsCloud(); }
    if(Array.isArray(rv)){ mtVisits=rv; localStorage.setItem("mt_visits_v2", JSON.stringify(mtVisits)); }
  }catch(e){}
  applySession(); const ab=document.getElementById('mtAboutFooter'); if(ab){document.body.appendChild(ab); ab.style.marginTop='auto'; ab.style.marginBottom='0';}
}
async function pushTeamsCloud(){ localStorage.setItem("mt_data_v2", JSON.stringify(mtData)); try{ await fetch(MT_BASE+".json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(mtData)}); }catch(e){} applySession(); }
async function pushVisitCloud(v){ mtVisits.unshift(v); localStorage.setItem("mt_visits_v2", JSON.stringify(mtVisits)); try{ await fetch(MT_BASE+"_visits.json",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(mtVisits)}); }catch(e){} applySession(); }
function getBranchesList(){ return mtData.branches || DEFAULT_TEAMS.branches; }
function wireUI(){
  const soInp = document.getElementById("soName");
  if(soInp && !document.getElementById("tlSelect")){
    const w=document.createElement("div"); w.style.cssText="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;width:100%";
    w.innerHTML='<select id="tlSelect" style="padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:13px"></select><select id="soSelect" style="padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:13px"></select>';
    soInp.parentElement.insertAdjacentElement("afterend", w);
  }
  const lb=document.querySelector("button[onclick*='logout'], .logout-btn")||document.querySelector("header button");
  if(lb && !lb.dataset.wired){
    lb.dataset.wired="1";
    lb.addEventListener("click",()=>{ localStorage.removeItem("mt_session_v2"); document.getElementById("soAuthOverlay").style.display="flex"; });
    if(!document.getElementById("hambBtn")){
      const grp=document.createElement("div"); grp.style.cssText="display:flex;align-items:center;gap:8px;margin-left:auto";
      lb.parentElement.appendChild(grp); grp.appendChild(lb);
      const hb=document.createElement("button"); hb.id="hambBtn"; hb.type="button"; hb.className="hamb-btn"; hb.textContent="☰"; hb.onclick=()=>toggleHamb(true);
      grp.appendChild(hb);
    }
  }
  document.querySelectorAll("button").forEach(btn=>{
    if(/Save Field Visit/i.test(btn.textContent) && !btn.dataset.vHook){
      btn.dataset.vHook="1";
      btn.addEventListener("click",()=>{
        const bSel=Array.from(document.querySelectorAll("select")).find(x=>/Vadodara|Surat/i.test(x.textContent));
        const sels=Array.from(document.querySelectorAll("select")), inps=Array.from(document.querySelectorAll("input"));
        const pick=ph=>(inps.find(i=>new RegExp(ph,"i").test(i.placeholder||""))?.value||"").trim(), cust=pick("Customer Name"); if(!cust)return;
        const sess0=JSON.parse(localStorage.getItem("mt_session_v2")||"{}");
        const visit={id:Date.now(),date:new Date().toISOString().slice(0,10),branch:bSel?bSel.value:"",tl:(sess0.tlName||document.getElementById("tlSelect")?.value||"").replace(/^TL:\s*/i,""),so:(sess0.name||document.getElementById("soName")?.value||""),cust,mobile:pick("Mobile"),area:pick("Area"),model:sels.find(s=>/Glanza|Hyryder|Fortuner|Innova/i.test(s.innerHTML))?.value||"",outcome:sels.find(s=>/Test Drive|Booked|Hot/i.test(s.innerHTML))?.value||"",remarks:pick("feedback|remark")};
        setTimeout(()=>pushVisitCloud(visit), 150);
      }, true);
    }
  });
}

async function doRoleLogin(){
  const u=document.getElementById("authUser").value.trim(), p=document.getElementById("authPass").value.trim(), err=document.getElementById("authErr");
  if(!u||!p){err.textContent="Enter Username & Password";return;}
  err.textContent="Checking..."; await syncAllCloud();
  const hu=(mtData.hod?.user||HOD_ID).toLowerCase(), hp=(mtData.hod?.pass||HOD_PIN);
  if(u.toLowerCase()===hu && p===hp){
    fBranch="ALL"; fTL="ALL"; fSO="ALL"; roleTab="activity";
    localStorage.setItem("mt_session_v2",JSON.stringify({role:"HOD",name:"HEAD OF DEPARTMENT",perms:{allBranches:true,editTeams:true,exportExcel:true,manageLogins:true}}));
    err.textContent=""; applySession(); return;
  }
  const mgr=mtData.managers.find(m=>m.user&&m.user.toLowerCase()===u.toLowerCase()&&m.pass===p);
  if(mgr){
    fBranch=mgr.perms?.allBranches?"ALL":mgr.branch; fTL="ALL"; fSO="ALL"; roleTab="activity";
    localStorage.setItem("mt_session_v2",JSON.stringify({role:"MANAGER",name:mgr.name,user:mgr.user,branch:mgr.branch,perms:mgr.perms||{}}));
    err.textContent=""; applySession(); return;
  }
  const tl=mtData.tls.find(t=>t.user&&t.user.toLowerCase()===u.toLowerCase()&&t.pass===p);
  if(tl){
    fBranch=tl.branch; fTL=tl.name; fSO="ALL"; roleTab="activity";
    localStorage.setItem("mt_session_v2",JSON.stringify({role:"TL",name:tl.name,user:tl.user,tlId:tl.id,branch:tl.branch}));
    err.textContent=""; applySession(); return;
  }
  for(const t of mtData.tls){
    const so=t.sos.find(s=>s.user&&s.user.toLowerCase()===u.toLowerCase()&&s.pass===p);
    if(so){
      fBranch=t.branch; fTL=t.name; fSO=so.name; roleTab="visit";
      localStorage.setItem("mt_session_v2",JSON.stringify({role:"SO",name:so.name,user:so.user,tlName:t.name,branch:t.branch}));
      err.textContent=""; applySession(); return;
    }
  }
  err.textContent="Invalid Username or Password!";
}

function applySession(){
  wireUI();
  const sess=JSON.parse(localStorage.getItem("mt_session_v2")||"null"), ov=document.getElementById("soAuthOverlay");
  if(!sess){ ov.style.display="flex"; return; }
  ov.style.display="none";
  const bSel=Array.from(document.querySelectorAll("select")).find(x=>/Vadodara|Surat/i.test(x.textContent));
  const tlSel=document.getElementById("tlSelect"), soSel=document.getElementById("soSelect"), soInp=document.getElementById("soName");
  const branches=getBranchesList();

  if(sess.role==="SO"){
    let liveTL=null, liveSO=null; for(const t of mtData.tls){const h=t.sos.find(s=>s.user&&s.user.toLowerCase()===sess.user.toLowerCase());if(h){liveTL=t;liveSO=h;break;}}
    fBranch=liveTL?liveTL.branch:sess.branch; fTL=liveTL?liveTL.name:sess.tlName; fSO=liveSO?liveSO.name:sess.name;
    if(bSel){ bSel.innerHTML=branches.map(b=>`<option value="${b}">${b}</option>`).join(""); bSel.value=fBranch; bSel.disabled=true; }
    if(tlSel){ tlSel.innerHTML=`<option value="${fTL}">TL: ${fTL}</option>`; tlSel.disabled=true; }
    if(soSel){ soSel.innerHTML=`<option value="${fSO}">${fSO}</option>`; soSel.disabled=true; }
    if(soInp){ soInp.value=fSO; soInp.readOnly=true; }
  } else {
    const canAllB = (sess.role==="HOD" || sess.perms?.allBranches);
    if(!canAllB) fBranch = sess.branch || branches[0];
    if(sess.role==="TL") fTL = sess.name;
    if(bSel){
      bSel.innerHTML = (canAllB?'<option value="ALL">ALL BRANCH</option>':'') + branches.map(b=>`<option value="${b}">${b}</option>`).join("");
      bSel.value = fBranch; bSel.disabled = !canAllB;
      bSel.onchange = ()=>{ fBranch=bSel.value; if(sess.role!=="TL")fTL="ALL"; fSO="ALL"; applySession(); };
    }
    const tls = fBranch==="ALL" ? [] : mtData.tls.filter(t=>(t.branch||"").trim()===fBranch.trim());
    if(tlSel){
      if(fBranch==="ALL"){ tlSel.innerHTML='<option value="ALL">Select Branch First</option>'; tlSel.value="ALL"; tlSel.disabled=true; }
      else { tlSel.innerHTML=(sess.role!=="TL"?'<option value="ALL">ALL TLs ('+tls.length+')</option>':'')+tls.map(t=>`<option value="${t.name}">TL: ${t.name}</option>`).join(""); tlSel.value=fTL; tlSel.disabled=(sess.role==="TL"); }
      tlSel.onchange = ()=>{ fTL=tlSel.value; fSO="ALL"; applySession(); };
    }
    const sos = (fBranch==="ALL" || fTL==="ALL") ? (sess.role==="TL"?tls.flatMap(t=>t.sos):[]) : tls.filter(t=>t.name===fTL).flatMap(t=>t.sos);
    if(soSel){
      if(fBranch==="ALL"){ soSel.innerHTML='<option value="ALL">Select Branch First</option>'; soSel.value="ALL"; soSel.disabled=true; }
      else { soSel.innerHTML=`<option value="ALL">ALL SOs (${sos.length})</option>`+sos.map(s=>`<option value="${s.name}">${s.name}</option>`).join(""); soSel.value=fSO; soSel.disabled=false; }
      soSel.onchange = ()=>{ fSO=soSel.value; if(soInp)soInp.value=(fSO==="ALL"?sess.name:fSO); renderInlineRoleArea(sess); };
    }
    if(soInp){ soInp.value=(fSO==="ALL"?sess.name:fSO); soInp.readOnly=true; }
  }
  renderInlineRoleArea(sess);
}

function getFilteredVisits(sess){
  return mtVisits.filter(v=>{
    if(sess.role==="SO") return (v.so||"").toUpperCase()===fSO.toUpperCase();
    if(sess.role==="TL" && (v.tl||"").toUpperCase()!==sess.name.toUpperCase()) return false;
    if(sess.role==="MANAGER" && !sess.perms?.allBranches && v.branch!==sess.branch) return false;
    if(fBranch!=="ALL" && v.branch!==fBranch) return false;
    if(fTL!=="ALL" && (v.tl||"").toUpperCase()!==fTL.toUpperCase()) return false;
    if(fSO!=="ALL" && (v.so||"").toUpperCase()!==fSO.toUpperCase()) return false;
    return true;
  });
}

function exportVisitsExcel(sess){
  const rows=getFilteredVisits(sess); if(!rows.length){showDlg("Notice",[{label:"No visit data in this filter!",val:"OK"}],()=>{});return;}
  const esc=s=>String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;");
  let tbl='<table border="1"><tr><th>Date</th><th>Branch</th><th>TL</th><th>SO</th><th>Customer</th><th>Mobile</th><th>Area</th><th>Model</th><th>Outcome</th><th>Remarks</th></tr>';
  rows.forEach(r=>tbl+=`<tr><td>${esc(r.date)}</td><td>${esc(r.branch)}</td><td>${esc(r.tl)}</td><td>${esc(r.so)}</td><td>${esc(r.cust)}</td><td>${esc(r.mobile)}</td><td>${esc(r.area)}</td><td>${esc(r.model)}</td><td>${esc(r.outcome)}</td><td>${esc(r.remarks)}</td></tr>`);
  const fn=`MunjaniToyota_${sess.role}_${new Date().toISOString().slice(0,10)}.xls`, full=tbl+"</table>";
  if(window.AndroidShare&&window.AndroidShare.shareExcel){window.AndroidShare.shareExcel(fn,full);return;}
  const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob(["\ufeff"+full],{type:"application/vnd.ms-excel"})); a.download=fn; a.click();
}
function sendVisitsWhatsApp(sess){
  const rows=getFilteredVisits(sess), td=rows.filter(r=>/Test Drive/i.test(r.outcome)).length, hot=rows.filter(r=>/Hot|Booked/i.test(r.outcome)).length;
  const lines=rows.slice(0,15).map((r,i)=>`${i+1}. ${r.so} | ${r.cust} (${r.model}) - ${r.outcome}`).join("\n");
  window.location.href="https://wa.me/?text="+encodeURIComponent(`*Munjani Toyota ${sess.role} Report*\nVisits: ${rows.length} | Test Drives: ${td} | Hot/Booked: ${hot}\n\n${lines||"No visits yet"}`);
}

function renderInlineRoleArea(sess){
  const tabRow = Array.from(document.querySelectorAll("button")).find(b=>/Log Visit/i.test(b.textContent))?.parentElement;
  let box = document.getElementById("unifiedRoleBox");
  if(!box && tabRow){
    box = document.createElement("div"); box.id="unifiedRoleBox";
    tabRow.insertAdjacentElement("afterend", box);
  }
  if(!box) return;
  const hideSO = (sess.role!=="SO");
  if(tabRow){
    tabRow.style.display = hideSO ? "none" : "";
    let sib = box ? box.nextElementSibling : tabRow.nextElementSibling;
    while(sib && sib.id !== "mtAboutFooter" && sib.tagName !== "SCRIPT"){
      if(sib.id !== "unifiedRoleBox") sib.style.display = hideSO ? "none" : "";
      sib = sib.nextElementSibling;
    }
  }
  if(!hideSO){ box.innerHTML=""; return; }
  const allRoleVisits = getFilteredVisits(sess);
  const kpiNums = document.querySelectorAll(".kpi b, .kpi .num, .kpi-val");
  if(kpiNums.length >= 4){
    const tdC = allRoleVisits.filter(v=>/Test Drive/i.test(v.outcome)).length;
    const hotC = allRoleVisits.filter(v=>/Hot|Booked/i.test(v.outcome)).length;
    kpiNums[0].textContent = allRoleVisits.length;
    kpiNums[1].textContent = tdC;
    kpiNums[2].textContent = hotC;
    kpiNums[3].textContent = (allRoleVisits.length * 0.75).toFixed(1) + "h";
    if(kpiNums[4]) kpiNums[4].textContent = "0";
  }

  const isHOD = sess.role==="HOD", p = sess.perms||{};
  const btns = [{id:"activity", lbl:"📊 Activity & Excel"}];
  if(isHOD || (sess.role==="MANAGER" && p.editTeams)) btns.push({id:"teams", lbl:"👥 Teams & Logins"});
  if(isHOD) btns.push({id:"rights", lbl:"🛡️ Manager Rights"});

  let html = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0">`
    + btns.map(b=>`<button type="button" class="btn-xs ${roleTab===b.id?'btn-add':'btn-swap'}" style="padding:8px 12px" onclick="roleTab='${b.id}';renderInlineRoleArea(JSON.parse(localStorage.getItem('mt_session_v2')))">${b.lbl}</button>`).join("")
    + `<button type="button" class="btn-xs btn-swap" style="padding:8px 10px" onclick="syncAllCloud()">↻ Sync</button></div>`;


  if(roleTab==="activity"){
    const rows = getFilteredVisits(sess);
    html += `<div class="tl-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><b>${sess.role} View</b> · Visits: <b>${rows.length}</b></div><div style="display:flex;gap:6px">${(isHOD||sess.role==="TL"||p.exportExcel)?`<button type="button" class="btn-add" style="padding:7px 11px;font-size:12px" onclick="exportVisitsExcel(JSON.parse(localStorage.getItem('mt_session_v2')))">📥 Excel</button>`:''}<button type="button" class="btn-xs" style="background:#16a34a;color:#fff;padding:7px 11px;font-size:12px" onclick="sendVisitsWhatsApp(JSON.parse(localStorage.getItem('mt_session_v2')))">💬 WhatsApp</button></div></div>`;
    const tlCounts = {};
    rows.forEach(r => { const k = r.tl || "Unassigned"; tlCounts[k] = (tlCounts[k]||0) + 1; });
    const tlSummary = Object.keys(tlCounts).length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">` + Object.entries(tlCounts).map(([k,c])=>`<span style="background:#eff6ff;color:#1e3a8a;border:1px solid #bfdbfe;padding:4px 9px;border-radius:999px;font-size:11.5px;font-weight:700">TL ${k}: ${c}</span>`).join("") + `</div>` : "";
    html += tlSummary;
    if(!rows.length) html += '<div class="tl-card" style="text-align:center;color:#64748b">No visits in this Branch / TL filter yet.</div>';
    rows.slice(0,30).forEach(r=>html+=`<div class="tl-card" style="padding:10px"><b>${r.cust}</b> (${r.mobile||'-'}) · <span style="color:#dc2626;font-weight:700">${r.outcome}</span><div style="font-size:12px;color:#475569;margin-top:3px">SO: <b>${r.so}</b> | TL: ${r.tl} | ${r.branch}</div></div>`);
  } else if(roleTab==="teams" && (isHOD || p.editTeams)){
    const branches=getBranchesList(), bOpts=branches.map(b=>`<option value="${b}">${b}</option>`).join("");
    html += `<div class="tl-card" style="border-left:4px solid #0f172a"><div style="font-weight:700;margin-bottom:6px">🏢 + Add New Branch</div><div style="display:flex;gap:6px"><input id="newBrName" placeholder="Branch - City (e.g. Adajan - Surat)" style="flex:1;padding:7px;border:1px solid #cbd5e1;border-radius:8px"><button type="button" class="btn-add" style="background:#0f172a" onclick="addBranch()">+ Branch</button></div></div>
    <div class="tl-card" style="border-left:4px solid #dc2626"><div style="font-weight:700;margin-bottom:6px">+ Add TL</div><div style="display:flex;gap:6px;flex-wrap:wrap"><input id="newTlName" placeholder="TL Name" style="flex:1;padding:7px;border:1px solid #cbd5e1;border-radius:8px"><select id="newTlBranch" style="flex:1;padding:7px;border:1px solid #cbd5e1;border-radius:8px">${bOpts}</select><button type="button" class="btn-add" onclick="addTL()">+ TL</button></div></div>`;
    mtData.tls.forEach((tl,ti)=>{
      if(fBranch!=="ALL" && (tl.branch||"").trim()!==fBranch.trim()) return;
      if(fTL!=="ALL" && tl.name!==fTL) return;
      const tlBOpts=branches.map(b=>`<option value="${b}" ${b===tl.branch?'selected':''}>${b}</option>`).join("");
      html += `<div class="tl-card"><div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap"><b style="color:#dc2626">👤 TL - ${tl.name} (${tl.sos.length})</b><div style="display:flex;gap:4px">${(isHOD||p.manageLogins)?`<button type="button" class="btn-xs" style="background:#fef3c7;color:#92400e" onclick="editTLLogin(${ti})">🔑 ${tl.user||'TL Login'}</button>`:''}<select onchange="mtData.tls[${ti}].branch=this.value;pushTeamsCloud()" style="padding:4px;border-radius:6px;border:1px solid #cbd5e1;font-size:11px">${tlBOpts}</select><button type="button" class="btn-xs btn-del" onclick="mtData.tls.splice(${ti},1);pushTeamsCloud()">🗑</button></div></div>`;
      tl.sos.forEach((so,si)=>{ const cred=so.user?`<small style="color:#16a34a;display:block">ID: ${so.user} | Pass: ${so.pass}</small>`:'<small style="color:#94a3b8;display:block">No login</small>'; html+=`<div class="so-chip"><div><span>${so.name}</span>${cred}</div><div style="display:flex;gap:4px">${(isHOD||p.manageLogins)?`<button type="button" class="btn-xs" style="background:#fef3c7;color:#92400e" onclick="editSOLogin(${ti},${si})">🔑</button>`:''}<button type="button" class="btn-xs btn-swap" onclick="swapSO(${ti},${si})">⇄</button><button type="button" class="btn-xs btn-del" onclick="mtData.tls[${ti}].sos.splice(${si},1);pushTeamsCloud()">✕</button></div></div>`; });
      html += `<div style="display:flex;gap:5px;margin-top:8px"><input id="addSo_${ti}" placeholder="SO Name" style="flex:2;padding:6px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px">${(isHOD||p.manageLogins)?`<input id="addSoU_${ti}" placeholder="ID" style="flex:1;padding:6px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px"><input id="addSoP_${ti}" placeholder="Pass" style="flex:1;padding:6px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px">`:`<input type="hidden" id="addSoU_${ti}"><input type="hidden" id="addSoP_${ti}">`}<button type="button" class="btn-add" style="padding:6px 10px;font-size:12px" onclick="addSO(${ti})">+ SO</button></div></div>`;
    });
  } else if(roleTab==="rights" && isHOD){
    html += `<div class="tl-card" style="border-left:4px solid #0f172a;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><b>🔐 HOD Login</b><small style="display:block;color:#475569">ID: ${mtData.hod?.user||HOD_ID} | Pass: ${mtData.hod?.pass||HOD_PIN}</small></div><button type="button" class="btn-xs" style="background:#fef3c7;color:#92400e;padding:7px 11px" onclick="editHODLogin()">🔑 Edit HOD Login</button></div>`;
    const branches=getBranchesList(), bOpts=branches.map(b=>`<option value="${b}">${b}</option>`).join("");
    html += `<div class="tl-card" style="border-left:4px solid #dc2626"><div style="font-weight:700;margin-bottom:6px">+ Create Manager &amp; Rights</div><div style="display:flex;gap:6px;flex-wrap:wrap"><input id="mName" placeholder="Name" style="flex:1;padding:7px;border:1px solid #cbd5e1;border-radius:8px"><input id="mUser" placeholder="ID" style="flex:1;padding:7px;border:1px solid #cbd5e1;border-radius:8px"><input id="mPass" placeholder="Pass" style="flex:1;padding:7px;border:1px solid #cbd5e1;border-radius:8px"><select id="mBranch" style="flex:1;padding:7px;border:1px solid #cbd5e1;border-radius:8px">${bOpts}</select><button type="button" class="btn-add" onclick="addManager()">+ Add</button></div></div>`;
    mtData.managers.forEach((m,mi)=>{ const mp=m.perms||{}; html+=`<div class="tl-card"><div style="display:flex;justify-content:space-between"><b>👔 ${m.name}</b><small>${m.user} | ${m.pass} | ${m.branch}</small><div style="display:flex;gap:4px"><button type="button" class="btn-xs" style="background:#fef3c7;color:#92400e" onclick="editMgrLogin(${mi})">🔑</button><button type="button" class="btn-xs btn-del" onclick="mtData.managers.splice(${mi},1);pushTeamsCloud()">🗑</button></div></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px;font-size:12px"><label><input type="checkbox" ${mp.allBranches?'checked':''} onchange="mtData.managers[${mi}].perms.allBranches=this.checked;pushTeamsCloud()"> All Branches</label><label><input type="checkbox" ${mp.editTeams?'checked':''} onchange="mtData.managers[${mi}].perms.editTeams=this.checked;pushTeamsCloud()"> Edit/Swap Teams</label><label><input type="checkbox" ${mp.exportExcel?'checked':''} onchange="mtData.managers[${mi}].perms.exportExcel=this.checked;pushTeamsCloud()"> Export Excel</label><label><input type="checkbox" ${mp.manageLogins?'checked':''} onchange="mtData.managers[${mi}].perms.manageLogins=this.checked;pushTeamsCloud()"> Set Logins</label></div></div>`; });
  }
  box.innerHTML = html;
}
function addBranch(){ const n=document.getElementById("newBrName").value.trim(); if(!n)return; if(!mtData.branches.includes(n)) mtData.branches.push(n); pushTeamsCloud(); }
function addTL(){ const n=document.getElementById("newTlName").value.trim().toUpperCase(), b=document.getElementById("newTlBranch").value; if(!n)return; mtData.tls.push({id:"tl_"+Date.now(),name:n,branch:b,user:"",pass:"",sos:[]}); pushTeamsCloud(); }
function addSO(ti){ const n=document.getElementById("addSo_"+ti).value.trim().toUpperCase(), u=document.getElementById("addSoU_"+ti).value.trim(), p=document.getElementById("addSoP_"+ti).value.trim(); if(!n)return; mtData.tls[ti].sos.push({name:n,user:u,pass:p}); pushTeamsCloud(); }
function addManager(){ const n=document.getElementById("mName").value.trim().toUpperCase(), u=document.getElementById("mUser").value.trim(), p=document.getElementById("mPass").value.trim(), b=document.getElementById("mBranch").value; if(!n||!u||!p)return; mtData.managers.push({name:n,user:u,pass:p,branch:b,perms:{allBranches:false,editTeams:true,exportExcel:true,manageLogins:true}}); pushTeamsCloud(); }
function editHODLogin(){ const h=mtData.hod||{user:HOD_ID,pass:HOD_PIN}; showDlg("🔐 Edit HOD Login",[{label:"New HOD Username",val:h.user||""},{label:"New HOD Password",val:h.pass||""}],(v,err)=>{ if(!v[0]||!v[1]){err("Enter both Username & Password");return false;} mtData.hod={user:v[0],pass:v[1]}; pushTeamsCloud(); }); }
function editMgrLogin(mi){ const m=mtData.managers[mi]; showDlg("🔑 Manager Login: "+m.name,[{label:"Username",val:m.user||""},{label:"Password",val:m.pass||""}],(v,err)=>{ if(!v[0]||!v[1]){err("Enter both!");return false;} m.user=v[0]; m.pass=v[1]; pushTeamsCloud(); }); }
function editTLLogin(ti){ const t=mtData.tls[ti]; showDlg("🔑 TL Login: "+t.name,[{label:"Username",val:t.user||""},{label:"Password",val:t.pass||""}],v=>{t.user=v[0];t.pass=v[1];pushTeamsCloud();}); }
function editSOLogin(ti,si){ const s=mtData.tls[ti].sos[si]; showDlg("🔑 SO Login: "+s.name,[{label:"Username",val:s.user||""},{label:"Password",val:s.pass||""}],v=>{s.user=v[0];s.pass=v[1];pushTeamsCloud();}); }
function swapSO(ti,si){ const so=mtData.tls[ti].sos[si], opts=mtData.tls.map((t,i)=>({v:String(i),t:`TL ${t.name} (${t.branch})`})).filter((_,i)=>i!==ti); if(!opts.length){showDlg("Notice",[{label:"Add another TL first!",val:"OK"}],()=>{});return;} showDlg("⇄ Move "+so.name,[{label:"Select New Team Leader",type:"select",opts}],v=>{const i=parseInt(v[0],10);mtData.tls[ti].sos.splice(si,1);mtData.tls[i].sos.push(so);pushTeamsCloud();}); }
window.addEventListener("DOMContentLoaded",()=>{ applyTheme(localStorage.getItem("mt_theme")||"light"); applySession(); syncAllCloud(); });
