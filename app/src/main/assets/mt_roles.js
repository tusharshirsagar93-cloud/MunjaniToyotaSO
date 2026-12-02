const MT_BASE = "https://munjani-toyota-3004c-default-rtdb.asia-southeast1.firebasedatabase.app/munjani_teams";
const HOD_PIN = "2026";
const normSO = s => typeof s === "string"
  ? { name: s, user: "", pass: "" }
  : { name: s.name || "", user: s.user || "", pass: s.pass || "" };

const DEFAULT_TEAMS = {
  tls: [
    {
      id: "tl_hadeep",
      name: "HADEEP SAINI",
      branch: "Amit Nagar - Vadodara",
      user: "",
      pass: "",
      sos: ["DHUMIL PARIKH", "SAURABH MISHRA", "JASH SHAH", "PARESH RANA", "POOJA SHEVANE", "DEEPAK RAWAL"].map(normSO)
    },
    {
      id: "tl_wasim",
      name: "WASIM PATHAN",
      branch: "Amit Nagar - Vadodara",
      user: "",
      pass: "",
      sos: ["SOHEIL MIRZA", "AMIT PAREKH", "MEHJABEEN PATHAN", "YASH PRAJAPATI", "JIGIESH PANDYA", "KAMLESH SOLANKI", "MEETRAJSINH RAULJI", "CHANDRAVADAN JADAV", "FAZAL SHAIKH"].map(normSO)
    }
  ],
  managers: []
};

let mtData = JSON.parse(localStorage.getItem("mt_data_v2") || "null") || JSON.parse(JSON.stringify(DEFAULT_TEAMS));
mtData.tls.forEach(t => {
  t.sos = (t.sos || []).map(normSO);
  t.user = t.user || "";
  t.pass = t.pass || "";
});
mtData.managers = mtData.managers || [];

let mtVisits = JSON.parse(localStorage.getItem("mt_visits_v2") || "[]");
let mtPlans = JSON.parse(localStorage.getItem("mt_plans_v2") || "[]");
let hodTab = "activity";
let roleBranchFilter = "ALL";
let roleTlFilter = "ALL";
let roleSoFilter = "ALL";
let roleAllDates = false;

const up = s => String(s || "").trim().toUpperCase();
const esc = s => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function parseCloudList(raw) {
  if (!raw) return [];
  const valid = x => x && typeof x === "object" && (String(x.cust || "").trim() || String(x.so || "").trim());
  if (Array.isArray(raw)) return raw.filter(valid);
  if (typeof raw === "object") {
    if (valid(raw)) return [raw];
    return Object.values(raw).filter(valid);
  }
  return [];
}

function calcMins(a, b) {
  if (!a || !b || !String(a).includes(":") || !String(b).includes(":")) return 0;
  const [h1, m1] = String(a).split(":").map(Number);
  const [h2, m2] = String(b).split(":").map(Number);
  return Math.max(0, (h2 * 60 + m2) - (h1 * 60 + m1));
}

function getBranchesList() {
  const bSel = document.getElementById("branchSel");
  if (!bSel) {
    return [
      "Amit Nagar - Vadodara",
      "Block No-49, Tadkuva, Vyara",
      "Bodeli - Chhota Udaipur",
      "Piplod - Surat",
      "Rajpipla - Narmada",
      "Sevasi - Vadodara",
      "Udhana Sachin Road - Surat",
      "Varachha Main Road - Surat"
    ];
  }
  return Array.from(bSel.options).map(o => o.value).filter(v => v && v !== "ALL");
}

function ensureBranchOptions(includeAllBranch) {
  const bSel = document.getElementById("branchSel");
  if (!bSel) return;
  const branches = getBranchesList();
  const prev = bSel.value;
  let opts = includeAllBranch ? '<option value="ALL">ALL BRANCH</option>' : "";
  opts += branches.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join("");
  bSel.innerHTML = opts;
  if (prev && Array.from(bSel.options).some(o => o.value === prev)) {
    bSel.value = prev;
  } else if (includeAllBranch) {
    bSel.value = "ALL";
  } else if (branches.length) {
    bSel.value = branches[0];
  }
}

function findTLForRecord(rec) {
  if (!rec) return null;
  const rTlId = String(rec.tlId || "").trim();
  const rTl = up(rec.tl);
  const rSo = up(rec.so);
  return mtData.tls.find(t =>
    (rTlId && t.id === rTlId) ||
    (rTl && (up(t.name) === rTl || t.id.toUpperCase() === rTl)) ||
    (rSo && t.sos.some(s => up(s.name) === rSo))
  ) || null;
}

function resolveRecordBranch(rec) {
  if (rec && rec.branch) return rec.branch.trim();
  const tl = findTLForRecord(rec);
  return tl ? (tl.branch || "").trim() : "";
}

function resolveRecordTLName(rec) {
  const tl = findTLForRecord(rec);
  if (tl) return up(tl.name);
  return up(String(rec?.tl || "").replace(/^TL:\s*/i, ""));
}

function showDlg(title, fields, onOk) {
  let d = document.getElementById("mtDlg");
  if (!d) {
    d = document.createElement("div");
    d.id = "mtDlg";
    d.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,.78);z-index:99999;display:flex;align-items:center;justify-content:center;padding:18px;font-family:system-ui,sans-serif";
    document.body.appendChild(d);
  }
  const fHtml = fields.map((f, i) => f.type === "select"
    ? `<label style="display:block;font-size:12px;font-weight:700;margin:6px 0 3px">${f.label}</label><select id="df_${i}" style="width:100%;padding:10px;border:1.5px solid #cbd5e1;border-radius:9px;font-size:14px">${f.opts.map(o => `<option value="${esc(o.v)}">${esc(o.t)}</option>`).join("")}</select>`
    : `<label style="display:block;font-size:12px;font-weight:700;margin:6px 0 3px">${f.label}</label><input id="df_${i}" type="${f.type || "text"}" value="${esc(f.val || "")}" placeholder="${esc(f.ph || "")}" style="width:100%;box-sizing:border-box;padding:10px;border:1.5px solid #cbd5e1;border-radius:9px;font-size:14px">`).join("");
  d.innerHTML = `<div style="width:100%;max-width:340px;background:#fff;color:#0f172a;border-radius:16px;padding:18px;box-shadow:0 20px 50px rgba(0,0,0,.4)"><div style="font-weight:800;font-size:16px;margin-bottom:8px;color:#b91c1c">${title}</div>${fHtml}<div id="dlgErr" style="color:#dc2626;font-size:12px;font-weight:700;margin-top:6px"></div><div style="display:flex;gap:8px;margin-top:12px"><button type="button" id="dlgCancel" style="flex:1;padding:10px;border-radius:9px;border:1px solid #cbd5e1;background:#f1f5f9;font-weight:700">Cancel</button><button type="button" id="dlgOk" style="flex:1;padding:10px;border-radius:9px;border:none;background:#dc2626;color:#fff;font-weight:800">Confirm →</button></div></div>`;
  d.style.display = "flex";
  document.getElementById("dlgCancel").onclick = () => d.style.display = "none";
  document.getElementById("dlgOk").onclick = () => {
    const vals = fields.map((_, i) => document.getElementById("df_" + i).value.trim());
    if (onOk(vals, msg => document.getElementById("dlgErr").textContent = msg) !== false) d.style.display = "none";
  };
}

function applyTheme(m) {
  document.body.classList.toggle("mt-dark", m === "dark");
  localStorage.setItem("mt_theme", m);
  const l = document.getElementById("themeLbl");
  if (l) l.textContent = m === "dark" ? "🌙 Dark" : "☀️ Light";
}
function toggleTheme() { applyTheme(document.body.classList.contains("mt-dark") ? "light" : "dark"); }

function toggleHamb(s) {
  if (s) {
    const sess = JSON.parse(localStorage.getItem("mt_session_v2") || "null");
    const hodBtn = document.querySelector("#hambPanel button[onclick*='openHOD']");
    if (hodBtn) {
      if (!sess || sess.role === "SO") hodBtn.style.display = "none";
      else if (sess.role === "TL" || sess.role === "MANAGER") {
        hodBtn.style.display = "flex";
        hodBtn.querySelector("span").textContent = "📊 My Dashboard";
        hodBtn.onclick = () => { toggleHamb(false); renderRoleDashboard(); };
      } else {
        hodBtn.style.display = "flex";
        hodBtn.querySelector("span").textContent = "👔 Head Of Department";
        hodBtn.onclick = () => { toggleHamb(false); renderRoleDashboard(); };
      }
    }
  }
  document.getElementById("hambDrawer").style.display = s ? "block" : "none";
}

function setSyncStatus(t, bg = "#dcfce7", fg = "#166534") {
  document.querySelectorAll("#syncPill, .role-sync-pill").forEach(p => {
    p.textContent = t;
    p.style.background = bg;
    p.style.color = fg;
  });
}

async function syncAllCloud() {
  try {
    setSyncStatus("☁️ Syncing...", "#fef9c3", "#854d0e");
    const [rt, rv, rp] = await Promise.all([
      fetch(MT_BASE + ".json?t=" + Date.now()).then(r => r.json()),
      fetch(MT_BASE + "_visits.json?t=" + Date.now()).then(r => r.json()).catch(() => null),
      fetch(MT_BASE + "_plans.json?t=" + Date.now()).then(r => r.json()).catch(() => null)
    ]);
    if (rt && Array.isArray(rt.tls) && rt.tls.length) {
      mtData = rt;
      mtData.tls.forEach(t => {
        t.sos = (t.sos || []).map(normSO);
        t.user = t.user || "";
        t.pass = t.pass || "";
      });
      mtData.managers = mtData.managers || [];
      localStorage.setItem("mt_data_v2", JSON.stringify(mtData));
    } else {
      await pushTeamsCloud();
    }
    const cloudVisits = parseCloudList(rv).sort((a, b) => Number(String(b.id || 0).split("_")[0]) - Number(String(a.id || 0).split("_")[0]));
    if (rv !== null) {
      mtVisits = cloudVisits;
      localStorage.setItem("mt_visits_v2", JSON.stringify(mtVisits));
    }
    const cloudPlans = parseCloudList(rp);
    if (rp !== null) {
      mtPlans = cloudPlans;
      localStorage.setItem("mt_plans_v2", JSON.stringify(mtPlans));
    }
    setSyncStatus("☁️ Live Synced");
  } catch (e) {
    setSyncStatus("Offline Cache", "#fee2e2", "#991b1b");
  }
  applySession();
}

async function pushTeamsCloud() {
  localStorage.setItem("mt_data_v2", JSON.stringify(mtData));
  try {
    setSyncStatus("☁️ Saving...", "#fef9c3", "#854d0e");
    await fetch(MT_BASE + ".json", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mtData)
    });
    setSyncStatus("☁️ Live Synced");
  } catch (e) {
    setSyncStatus("Saved Local", "#fee2e2", "#991b1b");
  }
  applySession();
}

function getCurrentSOContext() {
  const sess = JSON.parse(localStorage.getItem("mt_session_v2") || "null");
  const bSel = document.getElementById("branchSel");
  const tlSel = document.getElementById("tlSelect");
  const soName = (document.getElementById("soName")?.value || sess?.name || "").trim();
  const branch = (bSel && bSel.value !== "ALL" ? bSel.value : sess?.branch || "").trim();
  let tlObj = null;
  if (sess && sess.role === "SO") {
    tlObj = mtData.tls.find(t => t.sos.some(s => s.user && up(s.user) === up(sess.user)) || up(t.name) === up(sess.tlName));
  }
  if (!tlObj && tlSel && tlSel.value && tlSel.value !== "ALL") {
    tlObj = mtData.tls.find(t => t.id === tlSel.value || up(t.name) === up(tlSel.value));
  }
  if (!tlObj && soName) {
    tlObj = mtData.tls.find(t => t.sos.some(s => up(s.name) === up(soName)));
  }
  const tlName = tlObj ? tlObj.name : (sess?.tlName || "");
  const tlId = tlObj ? tlObj.id : "";
  return { branch, tlName, tlId, soName };
}

async function syncSOVisitToCloud(entry) {
  const ctx = getCurrentSOContext();
  const record = {
    id: entry.id || (Date.now() + "_" + Math.random().toString(36).slice(2, 6)),
    date: entry.date,
    branch: ctx.branch,
    tlId: ctx.tlId,
    tl: ctx.tlName,
    so: ctx.soName,
    cust: entry.cust,
    mobile: entry.phone || "",
    area: entry.area || "",
    start: entry.start || "",
    end: entry.end || "",
    model: entry.model || "",
    variant: entry.variant || "",
    outcome: entry.status || "",
    remarks: entry.note || "",
    photo: entry.photo || ""
  };
  mtVisits = [record, ...mtVisits.filter(x => String(x.id) !== String(record.id))];
  localStorage.setItem("mt_visits_v2", JSON.stringify(mtVisits));
  try {
    setSyncStatus("☁️ Syncing...", "#fef9c3", "#854d0e");
    const r = await fetch(`${MT_BASE}_visits/${encodeURIComponent(record.id)}.json`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(record)
    });
    if (!r.ok) throw new Error("PUT failed");
    setSyncStatus("☁️ Live Synced");
  } catch (e) {
    setSyncStatus("Saved Local", "#fee2e2", "#991b1b");
  }
}

async function syncSOPlanToCloud(p) {
  const ctx = getCurrentSOContext();
  const record = {
    id: p.id || ("pl_" + Date.now()),
    date: p.date,
    branch: ctx.branch,
    tlId: ctx.tlId,
    tl: ctx.tlName,
    so: ctx.soName,
    time: p.time || "",
    prio: p.prio || "",
    cust: p.cust || "",
    area: p.area || "",
    model: p.model || "",
    variant: p.variant || "",
    obj: p.obj || ""
  };
  mtPlans = [record, ...mtPlans.filter(x => String(x.id) !== String(record.id))];
  localStorage.setItem("mt_plans_v2", JSON.stringify(mtPlans));
  try {
    await fetch(`${MT_BASE}_plans/${encodeURIComponent(record.id)}.json`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(record)
    });
  } catch (e) {}
}

async function backfillLocalToCloud() {
  const sess = JSON.parse(localStorage.getItem("mt_session_v2") || "null");
  if (!sess || sess.role !== "SO") return;
  const localV = JSON.parse(localStorage.getItem("mt_visits") || "[]");
  for (const v of localV) {
    if (!v || !v.cust) continue;
    const exists = mtVisits.some(c =>
      (v.id && String(c.id) === String(v.id)) ||
      (c.date === v.date && up(c.cust) === up(v.cust) && String(c.start || "") === String(v.start || "") && up(c.so) === up(sess.name))
    );
    if (!exists) await syncSOVisitToCloud(v);
  }
  const localP = JSON.parse(localStorage.getItem("mt_plans") || "[]");
  for (const pl of localP) {
    if (!pl || !pl.cust) continue;
    const exists = mtPlans.some(c =>
      (pl.id && String(c.id) === String(c.id)) ||
      (c.date === pl.date && up(c.cust) === up(pl.cust) && up(c.so) === up(sess.name))
    );
    if (!exists) await syncSOPlanToCloud(pl);
  }
}

function wireUI() {
  const soInp = document.getElementById("soName");
  if (soInp && !document.getElementById("tlSelect")) {
    const w = document.createElement("div");
    w.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;width:100%;grid-column:span 2";
    w.innerHTML = '<select id="tlSelect" style="padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:13px"></select><select id="soSelect" style="padding:9px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:13px"></select>';
    soInp.parentElement.appendChild(w);
  }
  const lb = document.querySelector("button[onclick*='logout'], .logout-btn") || document.querySelector("header button");
  if (lb && !lb.dataset.wired) {
    lb.dataset.wired = "1";
    lb.addEventListener("click", () => {
      localStorage.removeItem("mt_session_v2");
      closeHOD();
      document.getElementById("soAuthOverlay").style.display = "flex";
    });
  }
  if (lb && !document.getElementById("hambBtn")) {
    const grp = document.createElement("div");
    grp.style.cssText = "display:flex;align-items:center;gap:8px;margin-left:auto";
    lb.parentElement.appendChild(grp);
    grp.appendChild(lb);
    const hb = document.createElement("button");
    hb.id = "hambBtn"; hb.type = "button"; hb.className = "hamb-btn"; hb.textContent = "☰";
    hb.onclick = () => toggleHamb(true);
    grp.appendChild(hb);
  }
}

function getAvailableTLsForBranch(branch) {
  if (!branch || branch === "ALL") return mtData.tls;
  return mtData.tls.filter(t => (t.branch || "").trim() === branch.trim());
}

function getAvailableSOsForFilter(branch, tlIdOrAll) {
  const tls = getAvailableTLsForBranch(branch);
  if (!tlIdOrAll || tlIdOrAll === "ALL") {
    const seen = new Set();
    const out = [];
    tls.forEach(t => (t.sos || []).forEach(s => {
      const k = up(s.name);
      if (k && !seen.has(k)) { seen.add(k); out.push(s); }
    }));
    return out;
  }
  const tl = tls.find(t => t.id === tlIdOrAll || up(t.name) === up(tlIdOrAll));
  return tl ? (tl.sos || []) : [];
}

function populateRoleDropdowns(sess) {
  const bSel = document.getElementById("branchSel");
  const tlSel = document.getElementById("tlSelect");
  const soSel = document.getElementById("soSelect");
  const soInp = document.getElementById("soName");
  if (!bSel || !tlSel || !soSel) return;

  const isHOD = sess.role === "HOD";
  const isMgrAll = sess.role === "MANAGER" && sess.perms && sess.perms.allBranches;
  const canSwitchBranch = isHOD || isMgrAll;

  ensureBranchOptions(canSwitchBranch);

  if (sess.role === "TL") {
    const myTL = mtData.tls.find(t => t.id === sess.tlId || up(t.name) === up(sess.name));
    const br = myTL ? myTL.branch : sess.branch;
    if (br) bSel.value = br;
    bSel.disabled = true;
    roleBranchFilter = bSel.value;

    const tlName = myTL ? myTL.name : sess.name;
    const tlId = myTL ? myTL.id : (sess.tlId || "");
    roleTlFilter = tlId || tlName;
    tlSel.innerHTML = `<option value="${esc(roleTlFilter)}">TL: ${esc(tlName)}</option>`;
    tlSel.disabled = true;

    const sos = myTL ? myTL.sos : [];
    const prevSo = roleSoFilter;
    soSel.innerHTML = `<option value="ALL">ALL SOs (${sos.length})</option>` + sos.map(s => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join("");
    soSel.value = (prevSo && (prevSo === "ALL" || sos.some(s => up(s.name) === up(prevSo)))) ? prevSo : "ALL";
    roleSoFilter = soSel.value;
    soSel.disabled = false;
    if (soInp) { soInp.value = sess.name; soInp.readOnly = true; }
  } else {
    // MANAGER or HOD
    if (!canSwitchBranch && sess.branch) {
      bSel.value = sess.branch;
      bSel.disabled = true;
      roleBranchFilter = sess.branch;
    } else {
      bSel.disabled = false;
      if (roleBranchFilter && Array.from(bSel.options).some(o => o.value === roleBranchFilter)) {
        bSel.value = roleBranchFilter;
      } else {
        roleBranchFilter = bSel.value;
      }
    }

    const tls = getAvailableTLsForBranch(roleBranchFilter);
    tlSel.disabled = false;
    tlSel.innerHTML = `<option value="ALL">ALL TLs (${tls.length})</option>` + tls.map(t => `<option value="${esc(t.id)}">TL: ${esc(t.name)}</option>`).join("");
    if (roleTlFilter !== "ALL" && tls.some(t => t.id === roleTlFilter)) {
      tlSel.value = roleTlFilter;
    } else {
      roleTlFilter = "ALL";
      tlSel.value = "ALL";
    }

    const sos = getAvailableSOsForFilter(roleBranchFilter, roleTlFilter);
    soSel.disabled = false;
    soSel.innerHTML = `<option value="ALL">ALL SOs (${sos.length})</option>` + sos.map(s => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join("");
    if (roleSoFilter !== "ALL" && sos.some(s => up(s.name) === up(roleSoFilter))) {
      soSel.value = roleSoFilter;
    } else {
      roleSoFilter = "ALL";
      soSel.value = "ALL";
    }
    if (soInp) { soInp.value = sess.name; soInp.readOnly = true; }
  }

  tlSel.onchange = () => {
    roleTlFilter = tlSel.value;
    roleSoFilter = "ALL";
    populateRoleDropdowns(sess);
    renderRoleDashboard();
  };
  soSel.onchange = () => {
    roleSoFilter = soSel.value;
    renderRoleDashboard();
  };
}

function handleRoleBranchChange() {
  const sess = JSON.parse(localStorage.getItem("mt_session_v2") || "null");
  const bSel = document.getElementById("branchSel");
  if (!sess || sess.role === "SO") {
    saveMeta();
    return;
  }
  roleBranchFilter = bSel ? bSel.value : "ALL";
  roleTlFilter = "ALL";
  roleSoFilter = "ALL";
  populateRoleDropdowns(sess);
  renderRoleDashboard();
}

async function doRoleLogin() {
  const u = document.getElementById("authUser").value.trim().toLowerCase();
  const p = document.getElementById("authPass").value.trim();
  const err = document.getElementById("authErr");
  if (!u || !p) { err.textContent = "Enter Username & Password"; return; }
  if (u === "hod" && p === HOD_PIN) { hodTab = "activity"; const s = { role: "HOD", name: "HEAD OF DEPARTMENT", perms: { allBranches: true, editTeams: true, exportExcel: true, manageLogins: true } }; roleBranchFilter = "ALL"; roleTlFilter = "ALL"; roleSoFilter = "ALL"; localStorage.setItem("mt_session_v2", JSON.stringify(s)); err.textContent = ""; await syncAllCloud(); return; }
  err.textContent = "Checking...";
  await syncAllCloud();
  const mgr = mtData.managers.find(m => m.user && m.user.toLowerCase() === u && m.pass === p);
  if (mgr) {
    hodTab = "activity";
    roleBranchFilter = mgr.perms?.allBranches ? "ALL" : (mgr.branch || "Amit Nagar - Vadodara");
    roleTlFilter = "ALL"; roleSoFilter = "ALL";
    localStorage.setItem("mt_session_v2", JSON.stringify({ role: "MANAGER", name: mgr.name, user: mgr.user, branch: mgr.branch, perms: mgr.perms || {} }));
    err.textContent = ""; applySession(); return;
  }
  const tl = mtData.tls.find(t => t.user && t.user.toLowerCase() === u && t.pass === p);
  if (tl) {
    roleBranchFilter = tl.branch || ""; roleTlFilter = tl.id; roleSoFilter = "ALL";
    localStorage.setItem("mt_session_v2", JSON.stringify({ role: "TL", name: tl.name, user: tl.user, tlId: tl.id, branch: tl.branch }));
    err.textContent = ""; applySession(); return;
  }
  for (const t of mtData.tls) {
    const so = t.sos.find(s => s.user && s.user.toLowerCase() === u && s.pass === p);
    if (so) {
      localStorage.setItem("mt_session_v2", JSON.stringify({ role: "SO", name: so.name, user: so.user, tlName: t.name, tlId: t.id, branch: t.branch }));
      err.textContent = ""; applySession(); return;
    }
  }
  err.textContent = "Invalid Username or Password!";
}

function applySession() {
  wireUI();
  const sess = JSON.parse(localStorage.getItem("mt_session_v2") || "null");
  const ov = document.getElementById("soAuthOverlay");
  const bSel = document.getElementById("branchSel");
  const tlSel = document.getElementById("tlSelect");
  const soSel = document.getElementById("soSelect");
  const soInp = document.getElementById("soName");
  const soTabs = document.getElementById("soTabsWrap");
  const roleWrap = document.getElementById("roleDashWrap");

  if (!sess) {
    ov.style.display = "flex";
    if (roleWrap) roleWrap.style.display = "none";
    if (soTabs) soTabs.style.display = "flex";
    document.querySelectorAll(".panel").forEach((p, idx) => p.style.display = "");
    return;
  }
  ov.style.display = "none";

  if (sess.role === "SO") {
    ensureBranchOptions(false);
    let liveTL = null, liveSO = null;
    for (const t of mtData.tls) {
      const hit = t.sos.find(s => s.user && s.user.toLowerCase() === (sess.user || "").toLowerCase());
      if (hit) { liveTL = t; liveSO = hit; break; }
    }
    const br = liveTL ? liveTL.branch : sess.branch;
    const tlN = liveTL ? liveTL.name : sess.tlName;
    const soN = liveSO ? liveSO.name : sess.name;
    if (bSel) { bSel.value = br; bSel.disabled = true; }
    if (tlSel) { tlSel.innerHTML = `<option value="${esc(tlN)}">TL: ${esc(tlN)}</option>`; tlSel.disabled = true; }
    if (soSel) { soSel.innerHTML = `<option value="${esc(soN)}">${esc(soN)}</option>`; soSel.disabled = true; }
    if (soInp) { soInp.value = soN; soInp.readOnly = true; }
    const vd = document.getElementById("visitDate");
    if (vd) { vd.value = localDateISO(); vd.disabled = true; }
    if (soTabs) soTabs.style.display = "flex";
    if (roleWrap) roleWrap.style.display = "none";
    document.querySelectorAll(".panel").forEach(p => p.style.display = "");
    renderAll();
    backfillLocalToCloud();
  } else {
    const vd = document.getElementById("visitDate");
    if (vd) vd.disabled = false;
    if (soTabs) soTabs.style.display = "none";
    document.querySelectorAll(".panel").forEach(p => p.style.display = "none");
    if (roleWrap) roleWrap.style.display = "block";
    populateRoleDropdowns(sess);
    renderRoleDashboard();
  }
}

function openHOD() {
  showDlg("👔 Head Of Department Login", [{ label: "HOD ID", val: "", ph: "Enter: HOD" }, { label: "HOD PIN", type: "password", ph: "Enter: 2026" }], (v, err) => {
    if (v[0].toUpperCase() !== "HOD" || v[1] !== HOD_PIN) { err("Invalid HOD ID or PIN!"); return false; }
    const s = { role: "HOD", name: "HEAD OF DEPARTMENT", perms: { allBranches: true, editTeams: true, exportExcel: true, manageLogins: true } };
    roleBranchFilter = "ALL"; roleTlFilter = "ALL"; roleSoFilter = "ALL";
    localStorage.setItem("mt_session_v2", JSON.stringify(s));
    document.getElementById("soAuthOverlay").style.display = "none";
    applySession();
  });
}

function closeHOD() {
  const m = document.getElementById("mgrModal");
  if (m) m.style.display = "none";
}

function openAbout() {
  const br = getBranchesList().map(b => `<li>${esc(b)}</li>`).join("");
  document.getElementById("aboutBody").innerHTML = `<div class="tl-card" style="border-left:4px solid #dc2626"><div style="font-weight:800;font-size:15px;color:#dc2626;margin-bottom:6px">Main Branch : Munjani Toyota</div><div><b>Address:</b><br>F2, Munjani House, Jivan Jyot Theatre Compound, near Agrawal Eye Hospital, Shiv Nagar, Satyanagar Society, Udhana, Surat, Gujarat 394210</div><div style="margin-top:8px"><b>Phone:</b> <a href="tel:08879440645" style="color:#dc2626;font-weight:700;text-decoration:none">088794 40645</a></div></div><div class="tl-card"><div style="font-weight:700;margin-bottom:6px">Branches (${getBranchesList().length})</div><ul style="padding-left:18px;margin:0;line-height:1.7">${br}</ul></div>`;
  document.getElementById("aboutModal").style.display = "flex";
}

function matchesRoleScope(rec, sess, ignoreSoFilter = false) {
  const selDate = document.getElementById("visitDate")?.value || "";
  if (!roleAllDates && selDate && rec.date !== selDate) return false;

  const recBranch = resolveRecordBranch(rec);
  const recTLObj = findTLForRecord(rec);
  const recTLName = resolveRecordTLName(rec);
  const recSO = up(rec.so);

  if (sess.role === "TL") {
    const myTL = mtData.tls.find(t => t.id === sess.tlId || up(t.name) === up(sess.name));
    const myTLName = up(myTL ? myTL.name : sess.name);
    const inMyTeam = (recTLObj && myTL && recTLObj.id === myTL.id) || recTLName === myTLName || (myTL && myTL.sos.some(s => up(s.name) === recSO));
    if (!inMyTeam) return false;
  } else {
    if (sess.role === "MANAGER" && !sess.perms?.allBranches) {
      if (recBranch !== (sess.branch || "").trim()) return false;
    } else if (roleBranchFilter && roleBranchFilter !== "ALL") {
      if (recBranch !== roleBranchFilter.trim()) return false;
    }
    if (roleTlFilter && roleTlFilter !== "ALL") {
      const targetTL = mtData.tls.find(t => t.id === roleTlFilter || up(t.name) === up(roleTlFilter));
      const targetTLName = up(targetTL ? targetTL.name : roleTlFilter);
      const matchesTL = (targetTL && recTLObj && recTLObj.id === targetTL.id) || recTLName === targetTLName || (targetTL && targetTL.sos.some(s => up(s.name) === recSO));
      if (!matchesTL) return false;
    }
  }

  if (!ignoreSoFilter && roleSoFilter && roleSoFilter !== "ALL") {
    if (recSO !== up(roleSoFilter)) return false;
  }
  return true;
}

function getFilteredVisits(sess, ignoreSoFilter = false) {
  return mtVisits.filter(v => matchesRoleScope(v, sess, ignoreSoFilter));
}
function getFilteredPlans(sess, ignoreSoFilter = false) {
  return mtPlans.filter(p => matchesRoleScope(p, sess, ignoreSoFilter));
}

function updateRoleKPIs(rows, planRows) {
  const kLbl = document.getElementById("kVisitsLbl");
  if (kLbl) kLbl.textContent = "Total Visits";
  const td = rows.filter(r => /Test Drive/i.test(r.outcome)).length;
  const hot = rows.filter(r => /Hot|Booked|Booking/i.test(r.outcome)).length;
  const hrs = (rows.reduce((s, r) => s + calcMins(r.start, r.end), 0) / 60).toFixed(1);
  document.getElementById("kVisits").textContent = rows.length;
  document.getElementById("kTD").textContent = td;
  document.getElementById("kHot").textContent = hot;
  document.getElementById("kHrs").textContent = hrs + "h";
  document.getElementById("kPlan").textContent = planRows.length;
}

function exportVisitsExcel(sess) {
  const rows = getFilteredVisits(sess);
  if (!rows.length) { showDlg("Notice", [{ label: "No visit data for current filter!", val: "OK" }], () => {}); return; }
  let tbl = '<table border="1"><tr><th>Date</th><th>Branch</th><th>TL</th><th>SO</th><th>Start</th><th>End</th><th>Customer</th><th>Mobile</th><th>Area</th><th>Model</th><th>Variant</th><th>Outcome</th><th>Remarks</th></tr>';
  rows.forEach(r => {
    tbl += `<tr><td>${esc(r.date)}</td><td>${esc(resolveRecordBranch(r))}</td><td>${esc(resolveRecordTLName(r))}</td><td>${esc(r.so)}</td><td>${esc(r.start)}</td><td>${esc(r.end)}</td><td>${esc(r.cust)}</td><td>${esc(r.mobile)}</td><td>${esc(r.area)}</td><td>${esc(r.model)}</td><td>${esc(r.variant)}</td><td>${esc(r.outcome)}</td><td>${esc(r.remarks)}</td></tr>`;
  });
  const fn = `MunjaniToyota_${sess.role}_${document.getElementById("visitDate")?.value || "all"}.xls`;
  const full = tbl + "</table>";
  if (window.AndroidShare && window.AndroidShare.shareExcel) {
    window.AndroidShare.shareExcel(fn, full);
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + full], { type: "application/vnd.ms-excel" }));
  a.download = fn;
  a.click();
}

function sendVisitsWhatsApp(sess) {
  const rows = getFilteredVisits(sess);
  const td = rows.filter(r => /Test Drive/i.test(r.outcome)).length;
  const hot = rows.filter(r => /Hot|Booked|Booking/i.test(r.outcome)).length;
  const selDate = roleAllDates ? "All Dates" : (document.getElementById("visitDate")?.value || "");
  const lines = rows.slice(0, 20).map((r, i) => `${i + 1}. ${r.so} | ${r.cust} (${r.model}${r.variant ? " " + r.variant : ""}) - ${r.outcome}`).join("\n");
  const msg = `*Munjani Toyota ${sess.role} Report*\nDate: ${selDate}\nBranch: ${roleBranchFilter}\nTotal Visits: ${rows.length} | Test Drives: ${td} | Hot/Booked: ${hot}\n\n${lines || "No visits logged"}`;
  window.location.href = "https://wa.me/?text=" + encodeURIComponent(msg);
}

function selectSOFromBreakdown(soName) {
  const sess = JSON.parse(localStorage.getItem("mt_session_v2") || "null");
  if (!sess) return;
  roleSoFilter = (up(roleSoFilter) === up(soName)) ? "ALL" : soName;
  const soSel = document.getElementById("soSelect");
  if (soSel && Array.from(soSel.options).some(o => up(o.value) === up(roleSoFilter))) {
    soSel.value = roleSoFilter;
  }
  renderRoleDashboard();
}

function renderRoleDashboard() {
  const sess = JSON.parse(localStorage.getItem("mt_session_v2") || "null");
  const wrap = document.getElementById("roleDashBody");
  if (!sess || !wrap) return;
  window._curPanelSess = sess;

  const isHOD = sess.role === "HOD";
  const isTL = sess.role === "TL";
  const p = sess.perms || {};
  const branches = getBranchesList();

  const rows = getFilteredVisits(sess, false);
  const planRows = getFilteredPlans(sess, false);
  updateRoleKPIs(rows, planRows);

  let html = `<div style="display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap;align-items:center">
    <button type="button" class="btn-xs ${hodTab === "activity" ? "btn-add" : "btn-swap"}" onclick="hodTab='activity';renderRoleDashboard()">📊 Activity &amp; Excel</button>
    ${(isHOD || p.editTeams) ? `<button type="button" class="btn-xs ${hodTab === "teams" ? "btn-add" : "btn-swap"}" onclick="hodTab='teams';renderRoleDashboard()">👥 Teams &amp; Logins</button>` : ""}
    ${isHOD ? `<button type="button" class="btn-xs ${hodTab === "rights" ? "btn-add" : "btn-swap"}" onclick="hodTab='rights';renderRoleDashboard()">🛡️ Manager Rights</button>` : ""}
    <button type="button" class="btn-xs btn-swap" onclick="syncAllCloud()">↻ Sync</button>
    <span class="sync-pill role-sync-pill" style="margin-left:auto">☁️ Live Synced</span>
  </div>`;

  if (hodTab === "activity" || isTL) {
    const viewLabel = isTL ? `TL View · ${sess.name}` : isHOD ? "HOD View" : `MANAGER View · ${sess.name}`;
    html += `<div class="tl-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
      <div>
        <b>${esc(viewLabel)}</b> · Visits: <b>${rows.length}</b>
        <div style="margin-top:4px;font-size:11.5px;color:#64748b">
          <label style="display:inline-flex;align-items:center;gap:5px;margin:0;cursor:pointer;font-weight:600">
            <input type="checkbox" ${roleAllDates ? "checked" : ""} onchange="roleAllDates=this.checked;renderRoleDashboard()" style="width:auto"> Show All Dates
          </label>
        </div>
      </div>
      <div style="display:flex;gap:6px">
        ${(isHOD || isTL || p.exportExcel) ? `<button type="button" class="btn-add" style="padding:7px 11px;font-size:12px" onclick="exportVisitsExcel(window._curPanelSess)">📥 Excel</button>` : ""}
        <button type="button" class="btn-xs" style="background:#16a34a;color:#fff;padding:7px 11px;font-size:12px" onclick="sendVisitsWhatsApp(window._curPanelSess)">💬 WhatsApp</button>
      </div>
    </div>`;

    // SO-wise breakdown for TL / Manager / HOD
    const teamScopeVisits = getFilteredVisits(sess, true);
    const teamScopePlans = getFilteredPlans(sess, true);
    const soList = getAvailableSOsForFilter(isTL ? sess.branch : roleBranchFilter, isTL ? (sess.tlId || sess.name) : roleTlFilter);

    if (soList.length) {
      html += `<div class="tl-card">
        <div style="font-weight:800;font-size:13px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center">
          <span>👥 SO-wise Performance (${soList.length} SOs)</span>
          ${roleSoFilter !== "ALL" ? `<button type="button" class="btn-xs btn-swap" onclick="selectSOFromBreakdown('ALL')">Show All</button>` : `<small style="color:#64748b;font-weight:600">Tap SO to filter</small>`}
        </div>`;
      soList.forEach(so => {
        const sv = teamScopeVisits.filter(v => up(v.so) === up(so.name));
        const sp = teamScopePlans.filter(pl => up(pl.so) === up(so.name));
        const td = sv.filter(v => /Test Drive/i.test(v.outcome)).length;
        const hot = sv.filter(v => /Hot|Booked|Booking/i.test(v.outcome)).length;
        const hrs = (sv.reduce((s, v) => s + calcMins(v.start, v.end), 0) / 60).toFixed(1);
        const isActive = up(roleSoFilter) === up(so.name);
        html += `<div class="so-stat-row ${isActive ? "active" : ""}" onclick="selectSOFromBreakdown('${esc(so.name)}')">
          <div style="font-weight:700;font-size:12.5px">${esc(so.name)}</div>
          <div class="so-badges">
            <span class="sb sb-red">V: ${sv.length}</span>
            <span class="sb sb-blue">TD: ${td}</span>
            <span class="sb sb-green">Hot/B: ${hot}</span>
            <span class="sb">${hrs}h</span>
            <span class="sb">P: ${sp.length}</span>
          </div>
        </div>`;
      });
      html += `</div>`;
    }

    if (!rows.length) {
      html += '<div class="tl-card" style="text-align:center;color:#64748b">No visits in this Branch / TL / Date filter yet.</div>';
    } else {
      rows.slice(0, 80).forEach(r => {
        const timeStr = (r.start || r.end) ? ` (${esc(r.start || "")}–${esc(r.end || "")})` : "";
        html += `<div class="tl-card" style="padding:10px;border-left:4px solid #dc2626">
          <div style="display:flex;justify-content:space-between;gap:6px;align-items:flex-start">
            <div><b>${esc(r.cust)}</b>${timeStr}${r.mobile ? ` · <a href="tel:${esc(r.mobile)}" style="color:#0f172a;text-decoration:none">${esc(r.mobile)}</a>` : ""}</div>
            <span style="color:#dc2626;font-weight:800;font-size:12px;white-space:nowrap">${esc(r.outcome)}</span>
          </div>
          <div style="font-size:12px;color:#475569;margin-top:4px">
            SO: <b>${esc(r.so)}</b> | TL: ${esc(resolveRecordTLName(r))} | ${esc(resolveRecordBranch(r))}<br>
            ${esc(r.model)}${r.variant ? " " + esc(r.variant) : ""} · ${esc(r.area || "-")} · ${esc(r.date)}${r.remarks ? " · " + esc(r.remarks) : ""}
          </div>
          ${r.photo ? `<img src="${r.photo}" class="thumb" onclick="openLB(this.src)">` : ""}
        </div>`;
      });
    }
  } else if(roleTab==="teams" && (isHOD || p.editTeams)){
    const branches=getBranchesList();
    const bOpts=branches.map(b=>`<option value="${b}" ${b===fBranch?'selected':''}>${b}</option>`).join("");
    if(isHOD){
      html += `<div class="tl-card" style="border-left:4px solid #0f172a"><div style="font-weight:700;margin-bottom:6px">🏢 + Add New Branch</div><div style="display:flex;gap:6px"><input id="newBrName" placeholder="Branch - City (e.g. Adajan - Surat)" style="flex:1;padding:7px;border:1px solid #cbd5e1;border-radius:8px"><button type="button" class="btn-add" style="background:#0f172a" onclick="addBranch()">+ Branch</button></div></div>`;
    }
    html += `<div class="tl-card" style="border-left:4px solid #dc2626"><div style="font-weight:700;margin-bottom:6px">+ Add Team Leader (TL)</div><div style="display:flex;gap:6px;flex-wrap:wrap"><input id="newTlName" placeholder="TL Name" style="flex:1;padding:7px;border:1px solid #cbd5e1;border-radius:8px"><select id="newTlBranch" style="flex:1;padding:7px;border:1px solid #cbd5e1;border-radius:8px">${bOpts}</select><button type="button" class="btn-add" onclick="addTL()">+ Add TL</button></div></div>`;
    if(fBranch==="ALL"){
      html += `<div class="tl-card" style="text-align:center;color:#475569;font-weight:700;padding:18px">👆 Upar se Branch select karein to view its TLs &amp; SOs</div>`;
    } else {
      const matched = mtData.tls.map((tl,ti)=>({tl,ti})).filter(x=>(x.tl.branch||"").trim()===fBranch.trim() && (fTL==="ALL"||x.tl.name===fTL));
      if(!matched.length) html += `<div class="tl-card" style="text-align:center;color:#64748b">No TLs in <b>${fBranch}</b> yet. Add a TL above!</div>`;
      matched.forEach(({tl,ti})=>{
        const tlBOpts=branches.map(b=>`<option value="${b}" ${b===tl.branch?'selected':''}>${b}</option>`).join("");
        const shownSOs = tl.sos.map((so,si)=>({so,si})).filter(x=>fSO==="ALL"||x.so.name===fSO);
        html += `<div class="tl-card"><div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap"><b style="color:#dc2626">👤 TL - ${tl.name} (${shownSOs.length})</b><div style="display:flex;gap:4px">${(isHOD||p.manageLogins)?`<button type="button" class="btn-xs" style="background:#fef3c7;color:#92400e" onclick="editTLLogin(${ti})">🔑 ${tl.user||'TL Login'}</button>`:''}<select onchange="mtData.tls[${ti}].branch=this.value;pushTeamsCloud()" style="padding:4px;border-radius:6px;border:1px solid #cbd5e1;font-size:11px">${tlBOpts}</select><button type="button" class="btn-xs btn-del" onclick="mtData.tls.splice(${ti},1);pushTeamsCloud()">🗑</button></div></div>`;
        shownSOs.forEach(({so,si})=>{
          const cred=so.user?`<small style="color:#16a34a;display:block">ID: ${so.user} | Pass: ${so.pass}</small>`:'<small style="color:#94a3b8;display:block">No login set</small>';
          html+=`<div class="so-chip"><div><span>${so.name}</span>${cred}</div><div style="display:flex;gap:4px">${(isHOD||p.manageLogins)?`<button type="button" class="btn-xs" style="background:#fef3c7;color:#92400e" onclick="editSOLogin(${ti},${si})">🔑 Login</button>`:''}<button type="button" class="btn-xs btn-swap" onclick="swapSO(${ti},${si})">⇄ Swap</button><button type="button" class="btn-xs btn-del" onclick="mtData.tls[${ti}].sos.splice(${si},1);pushTeamsCloud()">✕</button></div></div>`;
        });
        html += `<div style="display:flex;gap:5px;margin-top:8px;flex-wrap:wrap"><input id="addSo_${ti}" placeholder="SO Name" style="flex:2;padding:6px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px">${(isHOD||p.manageLogins)?`<input id="addSoU_${ti}" placeholder="ID" style="flex:1;padding:6px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px"><input id="addSoP_${ti}" placeholder="Pass" style="flex:1;padding:6px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px">`:`<input type="hidden" id="addSoU_${ti}"><input type="hidden" id="addSoP_${ti}">`}<button type="button" class="btn-add" style="padding:6px 10px;font-size:12px" onclick="addSO(${ti})">+ SO</button></div></div>`;
      });
    }
  } else if (hodTab === "rights" && isHOD) {
    const bOpts = branches.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join("");
    html += `<div class="tl-card" style="border-left:4px solid #dc2626"><div style="font-weight:700;margin-bottom:8px">+ Create Manager &amp; Assign Rights</div><div style="display:flex;gap:6px;flex-wrap:wrap"><input id="mName" placeholder="Manager Name" style="flex:1;min-width:120px;padding:7px;border:1px solid #cbd5e1;border-radius:8px"><input id="mUser" placeholder="Username" style="flex:1;min-width:90px;padding:7px;border:1px solid #cbd5e1;border-radius:8px"><input id="mPass" placeholder="Password" style="flex:1;min-width:90px;padding:7px;border:1px solid #cbd5e1;border-radius:8px"><select id="mBranch" style="flex:1;min-width:130px;padding:7px;border:1px solid #cbd5e1;border-radius:8px">${bOpts}</select><button type="button" class="btn-add" onclick="addManager()">+ Add Manager</button></div></div>`;
    mtData.managers.forEach((m, mi) => {
      const mp = m.perms || {};
      html += `<div class="tl-card"><div style="display:flex;justify-content:space-between;align-items:center"><b>👔 ${esc(m.name)}</b><small>ID: ${esc(m.user)} | Pass: ${esc(m.pass)} | ${esc(m.branch)}</small><button type="button" class="btn-xs btn-del" onclick="mtData.managers.splice(${mi},1);pushTeamsCloud()">🗑</button></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px;font-size:12px"><label><input type="checkbox" ${mp.allBranches ? "checked" : ""} onchange="mtData.managers[${mi}].perms.allBranches=this.checked;pushTeamsCloud()"> View All Branches</label><label><input type="checkbox" ${mp.editTeams ? "checked" : ""} onchange="mtData.managers[${mi}].perms.editTeams=this.checked;pushTeamsCloud()"> Edit/Swap Teams</label><label><input type="checkbox" ${mp.exportExcel ? "checked" : ""} onchange="mtData.managers[${mi}].perms.exportExcel=this.checked;pushTeamsCloud()"> Export Excel</label><label><input type="checkbox" ${mp.manageLogins ? "checked" : ""} onchange="mtData.managers[${mi}].perms.manageLogins=this.checked;pushTeamsCloud()"> Set SO/TL Logins</label></div></div>`;
    });
  }

  wrap.innerHTML = html;
}

function renderPanel() { renderRoleDashboard(); }

function addTL() {
  const n = document.getElementById("newTlName").value.trim().toUpperCase();
  const b = document.getElementById("newTlBranch").value;
  if (!n) return;
  mtData.tls.push({ id: "tl_" + Date.now(), name: n, branch: b, user: "", pass: "", sos: [] });
  pushTeamsCloud();
}
function addSO(ti) {
  const n = document.getElementById("addSo_" + ti).value.trim().toUpperCase();
  const u = document.getElementById("addSoU_" + ti).value.trim();
  const p = document.getElementById("addSoP_" + ti).value.trim();
  if (!n) return;
  mtData.tls[ti].sos.push({ name: n, user: u, pass: p });
  pushTeamsCloud();
}
function addManager() {
  const n = document.getElementById("mName").value.trim().toUpperCase();
  const u = document.getElementById("mUser").value.trim();
  const p = document.getElementById("mPass").value.trim();
  const b = document.getElementById("mBranch").value;
  if (!n || !u || !p) return;
  mtData.managers.push({ name: n, user: u, pass: p, branch: b, perms: { allBranches: false, editTeams: true, exportExcel: true, manageLogins: true } });
  pushTeamsCloud();
}
function editTLLogin(ti) {
  const t = mtData.tls[ti];
  showDlg("🔑 TL Login: " + t.name, [{ label: "Username", val: t.user || "" }, { label: "Password", val: t.pass || "" }], v => {
    t.user = v[0]; t.pass = v[1]; pushTeamsCloud();
  });
}
function editSOLogin(ti, si) {
  const s = mtData.tls[ti].sos[si];
  showDlg("🔑 SO Login: " + s.name, [{ label: "Username", val: s.user || "" }, { label: "Password", val: s.pass || "" }], v => {
    s.user = v[0]; s.pass = v[1]; pushTeamsCloud();
  });
}
function swapSO(ti, si) {
  const so = mtData.tls[ti].sos[si];
  const opts = mtData.tls.map((t, i) => ({ v: String(i), t: `TL ${t.name} (${t.branch})` })).filter((_, i) => i !== ti);
  if (!opts.length) { showDlg("Notice", [{ label: "Add another TL first!", val: "OK" }], () => {}); return; }
  showDlg("⇄ Move " + so.name, [{ label: "Select New Team Leader", type: "select", opts }], v => {
    const i = parseInt(v[0], 10);
    mtData.tls[ti].sos.splice(si, 1);
    mtData.tls[i].sos.push(so);
    pushTeamsCloud();
  });
}

window.addEventListener("DOMContentLoaded", () => {
  applyTheme(localStorage.getItem("mt_theme") || "light");
  applySession();
  syncAllCloud();
});
let _lastAutoDay = typeof localDateISO === "function" ? localDateISO() : new Date().toISOString().slice(0, 10);
function checkDayRollover() {
  const today = typeof localDateISO === "function" ? localDateISO() : new Date().toISOString().slice(0, 10);
  const vd = document.getElementById("visitDate");
  const sess = JSON.parse(localStorage.getItem("mt_session_v2") || "null");
  if (sess && sess.role === "SO" && vd && vd.value !== today) {
    vd.value = today; vd.disabled = true;
    if (typeof renderAll === "function") renderAll();
  } else if (today !== _lastAutoDay && vd && vd.value === _lastAutoDay) {
    vd.value = today;
    if (typeof renderAll === "function") renderAll();
  }
  _lastAutoDay = today;
}
setInterval(checkDayRollover, 30000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkDayRollover(); });
