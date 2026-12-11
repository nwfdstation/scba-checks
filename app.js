function err(k){return state.errors[k]?`<p class="err">${esc(state.errors[k])}</p>`:""}
function viewNew(){
  const latest=latestByPack();
  const sel=state.packNumber!==null?state.packs[state.packNumber]:null;
  const known=state.cylinders.find(c=>c.cylinderNumber.toLowerCase()===state.cylinderNumber.trim().toLowerCase());
  const cyls=[...state.cylinders].sort((a,b)=>(parseInt(String(a.cylinderNumber).replace(/\D/g,""),10)||0)-(parseInt(String(b.cylinderNumber).replace(/\D/g,""),10)||0));
  const latestCyl=new Map();for(const c of state.checks){if(c.cylinderNumber){const k=String(c.cylinderNumber).toLowerCase();if(!latestCyl.has(k))latestCyl.set(k,c)}}
  const cylButtons=cyls.map(c=>{const l=latestCyl.get(String(c.cylinderNumber).toLowerCase());const dot=l&&l.result==="pass"?"pass":"fail";return `<button type="button" aria-label="Cylinder ${esc(c.cylinderNumber)}" aria-pressed="${state.cylinderNumber===c.cylinderNumber}" data-cylinder="${esc(c.cylinderNumber)}">${esc(c.cylinderNumber)} — ${c.serialNumber?esc(c.serialNumber):"no serial"}<span class="dot ${dot}" title="${l?`Last check: ${l.result}`:"Not checked yet"}"></span></button>`}).join("");
  // Latest check per cylinder (checks are newest first): green dot only if
  // the most recent check passed, red if it failed or was never checked.
  return `<form id="check-form" novalidate>
  ${state.savedBanner?`<div class="banner" role="status"><p>${esc(state.savedBanner)}</p><button type="button" class="btn btn-ghost" data-goto-log>View log</button></div>`:""}
  <div class="grid2">
    <div class="field"><label for="member-name">Your name</label><input id="member-name" type="text" autocomplete="name" placeholder="Who checked it" value="${esc(state.memberName)}">${err("memberName")}</div>
    <div class="field"><label for="check-date">Date</label><input id="check-date" type="date" value="${esc(state.checkDate)}">${err("checkDate")}</div>
  </div>
  <fieldset style="border:0;padding:0;margin:1rem 0"><legend class="lab">What are you checking?</legend>
    <div class="seg">
      <button type="button" aria-pressed="${state.equipmentType==="scba"}" data-type="scba">SCBA</button>
      <button type="button" aria-pressed="${state.equipmentType==="cylinder"}" data-type="cylinder">Cylinders</button>
    </div>
    ${state.equipmentType==="scba"?`
    <p class="muted" style="margin:.75rem 0 0">Pack — tap one</p>
    <div class="packgrid" role="group" aria-label="Pack number">${PACK_IDS.map(n=>{const l=latest.get(n);return `<button type="button" aria-label="Pack ${n}" aria-pressed="${state.packNumber===n}" data-pack="${n}">${n}<span class="dot ${l&&l.result==="pass"?"pass":"fail"}" title="${l?`Last check: ${l.result}`:"Not checked yet"}"></span></button>`}).join("")}</div>
    <p class="muted" style="font-size:.8rem">Dot shows the pack's last logged result — green pass, red fail or not checked yet.</p>
    ${state.packNumber!==null?`<p style="background:var(--surface-alt);border-radius:8px;padding:.6rem .75rem;font-size:.9rem"><b>Pack ${state.packNumber}</b> · Serial ${sel&&sel.serialNumber?esc(sel.serialNumber):"not recorded"} · Flow check due ${sel&&sel.lastFlowCheckDate?fmtDate(sel.lastFlowCheckDate):"not recorded"}</p>`:""}
    ${err("packNumber")}`
    :`
    <p class="muted" style="margin:.75rem 0 0">Choose cylinder — tap one of the ${state.cylinders.length} loaded bottles</p>
    ${state.cylinders.length===0?`<p class="muted">No cylinders loaded yet. Add them in the Cylinders section first.</p>`
    :`<div class="cylgrid" role="group" aria-label="Cylinder">${cylButtons}</div>
    <p class="muted" style="font-size:.8rem">Dot shows the bottle's last logged result — green pass, red fail or not checked yet.</p>`}
    ${known?`<p style="background:var(--surface-alt);border-radius:8px;padding:.6rem .75rem;font-size:.9rem"><b>Cylinder ${esc(known.cylinderNumber)}</b> · Serial ${known.serialNumber?esc(known.serialNumber):"not recorded"} · Hydro date ${known.hydroDate?fmtDate(known.hydroDate):"not recorded"} · Last pressure ${known.pressurePsi!==null&&known.pressurePsi!==undefined?Number(known.pressurePsi).toLocaleString()+" psi":"not recorded"}</p>`:""}
    ${err("cylinderNumber")}`}
  </fieldset>
  <fieldset style="border:0;padding:0;margin:1rem 0"><legend class="lab">Cylinder</legend>
    <div class="grid2" style="margin-top:.5rem">
      ${state.equipmentType==="cylinder"?``:`<div class="field" style="grid-column:1 / -1"><span class="lab">Choose cylinder</span>${state.cylinders.length===0?`<p class="muted">No cylinders loaded yet. Add them in the Cylinders section first.</p>`
      :`<div class="cylgrid" role="group" aria-label="Cylinder">${cylButtons}</div>
      <p class="muted" style="font-size:.8rem">Dot shows the bottle's last logged result — green pass, red fail or not checked yet.</p>`}
      ${err("cylinderNumber")}
      ${known?`<p class="muted" style="margin:.25rem 0 0">Serial ${known.serialNumber?esc(known.serialNumber):"not recorded"} · Hydro date ${known.hydroDate?fmtDate(known.hydroDate):"not recorded — add it in the Cylinders section"}</p>`:""}</div>`}
      <div class="field"><label for="pressure">Cylinder pressure</label>
        <div style="display:flex;gap:.5rem;margin-top:.25rem"><input id="pressure" type="number" inputmode="numeric" placeholder="4500" value="${esc(state.pressure)}" style="font-size:1.8rem;font-weight:700;margin-top:0"><span style="display:flex;align-items:center;background:var(--surface-alt);border-radius:var(--radius);padding:0 1rem;font-weight:700;text-transform:uppercase;color:var(--dim)">psi</span></div>
      ${err("pressure")}</div>
      ${state.equipmentType==="scba"?`<div class="field" style="grid-column:1 / -1"><label for="flow-check-date">Flow check due date</label><input id="flow-check-date" type="month" value="${esc(state.checkFlowInput)}"><p class="muted" style="margin:.25rem 0 0">Saved to this pack when the check is logged.</p></div>`:""}
      ${state.equipmentType==="cylinder"?`<div class="field"><label for="hydro-date">Hydro date</label><input id="hydro-date" type="date" value="${esc(state.hydroInput)}"><p class="muted" style="margin:.25rem 0 0">Saved to this cylinder when the check is logged.</p></div>`:""}
    </div>
  </fieldset>
  <fieldset style="border:0;padding:0;margin:1rem 0">
    <div style="display:flex;justify-content:space-between;align-items:center"><legend class="lab" style="float:left">Checklist</legend><button type="button" class="btn btn-ghost" data-all-ok>Mark all OK</button></div>
    <div style="clear:both;border:1px solid var(--border);border-radius:var(--radius);background:var(--surface)">
    ${checklistItems().map(it=>`<div class="item"><p style="font-weight:600">${it.label}</p><p class="hint">${it.hint}</p><div class="opts">${["ok","issue","na"].map(s=>`<button type="button" class="${s}" aria-label="${it.label}: ${statusLabel(s)}" aria-pressed="${state.items[it.key]===s}" data-item="${it.key}" data-status="${s}">${statusLabel(s)}</button>`).join("")}</div></div>`).join("")}
    </div>${err("items")}
  </fieldset>
  <fieldset style="border:0;padding:0;margin:1rem 0"><legend class="lab">Overall result</legend>
    <div class="bigres">
      <button type="button" class="pass cond" aria-pressed="${state.result==="pass"}" data-result="pass">Pass</button>
      <button type="button" class="fail cond" aria-pressed="${state.result==="fail"}" data-result="fail">Fail</button>
    </div>${err("result")}
  </fieldset>
  <div class="field"><label for="notes">Notes${(state.result==="fail"||checklistItems().some(i=>state.items[i.key]==="issue"))?" — describe the issue":" (optional)"}</label>
  <textarea id="notes" rows="3" placeholder="${state.result==="fail"?"What failed, and what was done about it?":"Anything the next member should know"}">${esc(state.notes)}</textarea>${err("notes")}</div>
  ${state.saveError?`<p role="alert" style="color:var(--fail);font-weight:500">${esc(state.saveError)}</p>`:""}
  <button type="submit" class="btn btn-block cond" id="submit-check">Log this check</button>
  </form>`;
}
function viewPacks(){
  const latest=latestByPack();
  const failed=PACK_IDS.filter(n=>latest.get(n)?.result==="fail");
  const sel=state.selectedPack;
  const detail=sel!==null?state.packs[sel]:null;
  return `<section><p class="muted">23 SCBA packs, 4-1 through 6-5 plus C-1, C-2, C-3 and TR-1 through TR-5, with each pack's serial number, flow check due date, and last logged check. Tap a pack to record or update its serial number and flow check due date. Dot: green = last check passed, red = failed or not checked yet.</p>
  ${failed.length?`<p class="alert" role="alert">Failed their last check: ${failed.map(n=>"Pack "+n).join(", ")}</p>`:""}
  ${sel!==null?`<form id="pack-form" class="card" style="border:2px solid var(--accent);margin-top:1rem">
    <p class="cond" style="font-size:1.5rem;font-weight:700;text-transform:uppercase;margin:0">Pack ${sel} details</p>
    <div class="grid2" style="margin-top:.75rem">
      <div class="field"><label for="pack-serial">Serial number</label><input id="pack-serial" type="text" placeholder="Pack serial number" value="${esc(state.serialInput)}"></div>
      <div class="field"><label for="pack-flow-date">Flow check due date</label><input id="pack-flow-date" type="month" value="${esc(state.flowInput)}"></div>
    </div>
    ${state.packSaveMsg?`<p role="status" style="color:var(--pass);font-weight:500">${esc(state.packSaveMsg)}</p>`:""}
    ${state.packSaveError?`<p role="alert" style="color:var(--fail);font-weight:500">${esc(state.packSaveError)}</p>`:""}
    <div class="rowbtns"><button type="submit" class="btn cond">Save pack details</button><button type="button" class="btn btn-ghost cond" data-log-pack="${sel}">Log a check for Pack ${sel}</button><button type="button" class="btn btn-ghost" data-close-pack>Close</button></div>
  </form>`:""}
  <div class="packboard">${PACK_IDS.map(n=>{const l=latest.get(n);const d=state.packs[n];return `<button type="button" class="packtile" aria-pressed="${sel===n}" data-select-pack="${n}">
    <span style="display:flex;justify-content:space-between;align-items:flex-start"><span class="n cond"><span style="display:inline-block;height:12px;width:12px;border-radius:50%;background:${l&&l.result==="pass"?"var(--pass)":"var(--fail)"};margin-right:.4rem;vertical-align:middle" title="${l?`Last check: ${l.result}`:"Not checked yet"}"></span>${n}</span>${l?`<span class="pill ${l.result}">${l.result}</span>`:""}</span>
    <span class="d">Serial <b style="color:var(--text)">${d&&d.serialNumber?esc(d.serialNumber):"not recorded"}</b><br>Flow check due <b style="color:var(--text)">${d&&d.lastFlowCheckDate?fmtDate(d.lastFlowCheckDate):"not recorded"}</b><br>${l?`Checked ${fmtDate(l.checkDate)} · ${esc(l.memberName)}`:"No check logged"}</span>
  </button>`}).join("")}</div></section>`;
}
function viewCylinders(){
  const vis=state.cylinders.filter(c=>c.cylinderNumber.toLowerCase().includes(state.cylSearch.trim().toLowerCase()));
  return `<section><p class="muted">Every cylinder tracked by its cylinder number and serial number, with its last recorded pressure and hydro date. Logging a pack check updates that cylinder's pressure here. Dot: green = last check passed, red = failed or not checked yet.</p>
  <form id="cyl-form" class="card" style="margin-top:1rem">
    <p class="cond" style="font-size:1.5rem;font-weight:700;text-transform:uppercase;margin:0">${state.editingCylinder?`Edit Cylinder ${esc(state.editingCylinder)}`:"Add a cylinder"}</p>
    <div class="grid2" style="margin-top:.75rem">
      <div class="field"><label for="cyl-number">Cylinder number</label><input id="cyl-number" type="text" placeholder="Cylinder number" value="${esc(state.cylNumberInput)}" ${state.editingCylinder?"disabled":""}></div>
      <div class="field"><label for="cyl-serial">Serial number</label><input id="cyl-serial" type="text" placeholder="Serial number" value="${esc(state.cylSerialInput)}"></div>
      <div class="field"><label for="cyl-pressure">Pressure (psi)</label><input id="cyl-pressure" type="number" inputmode="numeric" placeholder="4500" value="${esc(state.cylPressureInput)}"></div>
      <div class="field"><label for="cyl-hydro">Hydro date</label><input id="cyl-hydro" type="date" value="${esc(state.cylHydroInput)}"></div>
    </div>
    ${state.cylSaveMsg?`<p role="status" style="color:var(--pass);font-weight:500">${esc(state.cylSaveMsg)}</p>`:""}
    ${state.cylSaveError?`<p role="alert" style="color:var(--fail);font-weight:500">${esc(state.cylSaveError)}</p>`:""}
    <div class="rowbtns"><button type="submit" class="btn cond">${state.editingCylinder?"Save cylinder":"Add cylinder"}</button>${state.editingCylinder?`<button type="button" class="btn btn-ghost" data-cancel-cyl>Cancel edit</button>`:""}</div>
  </form>
  ${state.cylinders.length?`<div class="field" style="margin-top:1rem"><label for="cyl-search">Search cylinders</label><input id="cyl-search" type="search" placeholder="Cylinder number" value="${esc(state.cylSearch)}"></div>`:""}
  ${state.cylinders.length===0?`<p class="muted" style="text-align:center;margin-top:2rem">No cylinders tracked yet. Add one above, or log a pack check and its cylinder will appear here.</p>`
   :vis.length===0?`<p class="muted" style="text-align:center;margin-top:2rem">No cylinder matches that search.</p>`
   :vis.map(c=>{const last=state.checks.find(x=>x.cylinderNumber.toLowerCase()===c.cylinderNumber.toLowerCase());const dot=last&&last.result==="pass"?"var(--pass)":"var(--fail)";return `<div class="cylitem">
     <div style="display:flex;justify-content:space-between;gap:.75rem"><p class="cond" style="font-size:1.5rem;font-weight:700;margin:0"><span style="display:inline-block;height:12px;width:12px;border-radius:50%;background:${dot};margin-right:.5rem;vertical-align:middle" title="${last?`Last check: ${last.result}`:"Not checked yet"}"></span>Cylinder ${esc(c.cylinderNumber)}</p><p class="cond" style="font-size:1.5rem;font-weight:700;margin:0">${c.pressurePsi!==null&&c.pressurePsi!==undefined?Number(c.pressurePsi).toLocaleString()+" psi":"— psi"}</p></div>
     <p class="muted" style="margin:.25rem 0 0">Serial <b style="color:var(--text)">${c.serialNumber?esc(c.serialNumber):"not recorded"}</b> · Hydro date <b style="color:var(--text)">${c.hydroDate?fmtDate(c.hydroDate):"not recorded"}</b>${last?` · Last checked ${fmtDate(last.checkDate)} on ${esc(last.equipmentId)} by ${esc(last.memberName)} (${last.result})`:""}</p>
     <div class="rowbtns"><button type="button" class="btn btn-ghost" data-edit-cyl="${esc(c.cylinderNumber)}">Edit</button>
     ${state.confirmDeleteCylinder===c.cylinderNumber?`<button type="button" class="btn" style="background:var(--fail)" data-confirm-del-cyl="${esc(c.cylinderNumber)}">Confirm remove</button><button type="button" class="btn btn-ghost" data-cancel-del-cyl>Keep it</button>`:`<button type="button" class="btn btn-danger" data-del-cyl="${esc(c.cylinderNumber)}">Remove</button>`}</div>
   </div>`}).join("")}
  </section>`;
}
function viewLog(){
  const today=state.checks.filter(c=>c.checkDate===todayLocal()).length;
  const visible=state.checks.filter(c=>{
    if(state.filter!=="all"&&c.result!==state.filter)return false;
    const q=state.search.trim().toLowerCase(); if(!q)return true;
    return c.memberName.toLowerCase().includes(q)||c.equipmentId.toLowerCase().includes(q)||(c.notes||"").toLowerCase().includes(q)||(c.cylinderNumber||"").toLowerCase().includes(q)||(c.packNumber!==null&&String(c.packNumber)===q);
  });
  return `<section>
  <div class="stats">
    <div><p class="num cond">${today}</p><p class="cap">Checked today</p></div>
    <div><p class="num cond" style="color:var(--pass)">${state.checks.filter(c=>c.result==="pass").length}</p><p class="cap">Passed</p></div>
    <div><p class="num cond" style="color:var(--fail)">${state.checks.filter(c=>c.result==="fail").length}</p><p class="cap">Failed</p></div>
  </div>
  <div style="margin-top:1rem;display:flex;flex-wrap:wrap;gap:.5rem;align-items:center">
    <button type="button" class="btn cond" id="export-btn">Export for Google Sheets (.xlsx)</button>
    <span class="muted" style="font-size:.85rem">One file, three tabs: Checks, Packs, Cylinders.</span>
  </div>
  ${state.exportMsg?`<p role="status" style="color:var(--pass);font-weight:500;margin:.5rem 0 0">${esc(state.exportMsg)}</p>`:""}
  <div class="field" style="margin-top:1rem"><label for="log-search">Search the log</label><input id="log-search" type="search" placeholder="Name, pack number, or equipment" value="${esc(state.search)}"></div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:.5rem" role="group" aria-label="Filter by result">
    ${[["all","All"],["pass","Pass"],["fail","Fail"]].map(([k,l])=>`<button type="button" aria-pressed="${state.filter===k}" data-filter="${k}" style="border:2px solid ${state.filter===k?"var(--accent)":"var(--border)"};border-radius:8px;padding:.5rem;background:${state.filter===k?"var(--accent)":"var(--surface)"};color:${state.filter===k?"var(--accent-ink)":"var(--dim)"};font-weight:700;text-transform:uppercase">${l}</button>`).join("")}
  </div>
  ${state.deleteError?`<p role="alert" style="color:var(--fail);font-weight:500">${esc(state.deleteError)}</p>`:""}
  ${state.checks.length===0?`<div style="text-align:center;margin-top:2rem"><p class="cond" style="font-size:1.5rem;font-weight:700;text-transform:uppercase">No checks logged yet</p><p class="muted">The first pack check a member logs will show up here.</p><button type="button" class="btn cond" style="margin-top:1rem" data-goto-new>Log a check</button></div>`
   :visible.length===0?`<p class="muted" style="text-align:center;margin-top:2rem">Nothing in the log matches that search.</p>`
   :`<ul style="list-style:none;padding:0;margin-top:1rem">${visible.map(c=>{const issues=itemsForCheck(c).filter(i=>c[i.key]==="issue");const exp=state.expandedId===c.id;return `<li class="logitem" style="border:1px solid var(--border);border-radius:var(--radius);background:var(--surface);padding:.75rem 1rem">
     <div style="display:flex;justify-content:space-between;gap:.75rem"><div><p class="cond" style="font-size:1.5rem;font-weight:700;margin:0">${esc(c.equipmentId)}</p><p class="muted" style="margin:0">${esc(c.memberName)} · ${fmtDate(c.checkDate)}${c.cylinderNumber?` · Cylinder ${esc(c.cylinderNumber)}`:""}${c.cylinderPressurePsi!==null&&c.cylinderPressurePsi!==undefined?` · ${Number(c.cylinderPressurePsi).toLocaleString()} psi`:""}${c.flowCheckDate?` · Flow check due ${fmtDate(c.flowCheckDate)}`:""}</p></div><span class="pill ${c.result}">${c.result}</span></div>
     ${issues.length?`<p style="background:var(--warn-bg);border-radius:8px;padding:.5rem .75rem;font-size:.9rem;font-weight:500;color:var(--warn)">Issue: ${issues.map(i=>i.label).join(", ")}</p>`:""}
     ${c.notes?`<p style="font-size:.9rem">${esc(c.notes)}</p>`:""}
     ${exp?`<ul style="display:grid;grid-template-columns:1fr 1fr;gap:.25rem 1rem;font-size:.9rem;padding:0;list-style:none">${itemsForCheck(c).map(it=>`<li style="display:flex;justify-content:space-between"><span class="muted">${it.label}</span><b style="color:${c[it.key]==="ok"?"var(--pass)":c[it.key]==="issue"?"var(--warn)":"var(--dim)"}">${statusLabel(c[it.key])}</b></li>`).join("")}</ul>`:""}
     <div class="rowbtns"><button type="button" class="btn btn-ghost" data-toggle-details="${c.id}">${exp?"Hide details":"Checklist details"}</button>
     ${state.confirmDeleteId===c.id?`<button type="button" class="btn" style="background:var(--fail)" data-confirm-del="${c.id}">Confirm delete</button><button type="button" class="btn btn-ghost" data-cancel-del>Keep it</button>`:`<button type="button" class="btn btn-danger" data-del="${c.id}">Delete</button>`}</div>
   </li>`}).join("")}</ul>`}
  </section>`;
}
function bind(){
  const q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)];
  qa("[data-goto-log]").forEach(b=>b.onclick=()=>{state.tab="log";render()});
  qa("[data-goto-new]").forEach(b=>b.onclick=()=>{state.tab="new";render()});
  const form=q("#check-form");
  if(form){
    q("#member-name").oninput=e=>state.memberName=e.target.value;
    q("#check-date").onchange=e=>state.checkDate=e.target.value;
    qa("[data-type]").forEach(b=>b.onclick=()=>{state.equipmentType=b.dataset.type;render()});
    qa("[data-pack]").forEach(b=>b.onclick=()=>{state.packNumber=b.dataset.pack;const d=state.packs[state.packNumber];state.checkFlowInput=d&&d.lastFlowCheckDate?d.lastFlowCheckDate:"";render()});
    qa("[data-cylinder]").forEach(b=>b.onclick=()=>{state.cylinderNumber=b.dataset.cylinder;const k=state.cylinders.find(c=>c.cylinderNumber.toLowerCase()===b.dataset.cylinder.toLowerCase());state.hydroInput=k&&k.hydroDate?k.hydroDate:"";render()});
    q("#pressure").oninput=e=>state.pressure=e.target.value;
    const fd=q("#flow-check-date"); if(fd) fd.onchange=e=>state.checkFlowInput=e.target.value;
    const hd=q("#hydro-date"); if(hd) hd.onchange=e=>state.hydroInput=e.target.value;
    qa("[data-all-ok]").forEach(b=>b.onclick=()=>{checklistItems().forEach(i=>state.items[i.key]="ok");render()});
    qa("[data-item]").forEach(b=>b.onclick=()=>{state.items[b.dataset.item]=b.dataset.status;render()});
    qa("[data-result]").forEach(b=>b.onclick=()=>{state.result=b.dataset.result;render()});
    q("#notes").oninput=e=>state.notes=e.target.value;
    form.onsubmit=submitCheck;
  }
  const pf=q("#pack-form");
  if(pf){
    q("#pack-serial").oninput=e=>state.serialInput=e.target.value;
    q("#pack-flow-date").onchange=e=>state.flowInput=e.target.value;
    pf.onsubmit=async e=>{e.preventDefault();try{await api(null,{action:"updatepackdetails",packNumber:state.selectedPack,serialNumber:state.serialInput.trim(),lastFlowCheckDate:state.flowInput||null});state.packSaveMsg=`Saved details for Pack ${state.selectedPack}.`;state.packSaveError=null;await load()}catch(err){state.packSaveError=err.message;render()}};
    qa("[data-log-pack]").forEach(b=>b.onclick=()=>{state.equipmentType="scba";state.packNumber=b.dataset.logPack;const d=state.packs[state.packNumber];state.checkFlowInput=d&&d.lastFlowCheckDate?d.lastFlowCheckDate:"";state.tab="new";render()});
    qa("[data-close-pack]").forEach(b=>b.onclick=()=>{state.selectedPack=null;render()});
  }
  qa("[data-select-pack]").forEach(b=>b.onclick=()=>{const n=b.dataset.selectPack;state.selectedPack=n;const d=state.packs[n];state.serialInput=d?d.serialNumber||"":"";state.flowInput=d?d.lastFlowCheckDate||"":"";state.packSaveMsg=null;state.packSaveError=null;render()});
  const cf=q("#cyl-form");
  if(cf){
    q("#cyl-number").oninput=e=>state.cylNumberInput=e.target.value;
    q("#cyl-serial").oninput=e=>state.cylSerialInput=e.target.value;
    q("#cyl-pressure").oninput=e=>state.cylPressureInput=e.target.value;
    q("#cyl-hydro").onchange=e=>state.cylHydroInput=e.target.value;
    const cs=q("#cyl-search"); if(cs) cs.oninput=e=>{state.cylSearch=e.target.value;render();const n=q("#cyl-search");if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length)}};
    cf.onsubmit=submitCylinder;
    qa("[data-cancel-cyl]").forEach(b=>b.onclick=()=>{state.editingCylinder=null;state.cylNumberInput="";state.cylSerialInput="";state.cylPressureInput="";state.cylHydroInput="";render()});
  }
  qa("[data-edit-cyl]").forEach(b=>b.onclick=()=>{const c=state.cylinders.find(x=>x.cylinderNumber===b.dataset.editCyl);if(!c)return;state.editingCylinder=c.cylinderNumber;state.cylNumberInput=c.cylinderNumber;state.cylSerialInput=c.serialNumber||"";state.cylPressureInput=c.pressurePsi===null?"":String(c.pressurePsi);state.cylHydroInput=c.hydroDate||"";state.cylSaveMsg=null;state.cylSaveError=null;render()});
  qa("[data-del-cyl]").forEach(b=>b.onclick=()=>{state.confirmDeleteCylinder=b.dataset.delCyl;render()});
  qa("[data-cancel-del-cyl]").forEach(b=>b.onclick=()=>{state.confirmDeleteCylinder=null;render()});
  qa("[data-confirm-del-cyl]").forEach(b=>b.onclick=async()=>{try{await api(null,{action:"deletecylinder",cylinderNumber:b.dataset.confirmDelCyl});state.confirmDeleteCylinder=null;await load()}catch(err){state.cylSaveError=err.message;render()}});
  const eb=q("#export-btn");
  if(eb) eb.onclick=async()=>{
    eb.disabled=true; eb.textContent="Preparing export…";
    try{
      const res=await fetch("/api/export");
      if(!res.ok) throw new Error("Export failed ("+res.status+")");
      const blob=await res.blob();
      const a=document.createElement("a");
      a.href=URL.createObjectURL(blob);
      const m=res.headers.get("content-disposition")?.match(/filename="([^"]+)"/);
      a.download=m?m[1]:"scba-checks-export.xlsx";
      document.body.appendChild(a); a.click(); a.remove();
      state.exportMsg="Downloaded — open it in Google Sheets (File → Import, or drag it into Google Drive).";
    }catch(err){ alert("Export failed: "+err.message); }
    render();
  };
  const ls=q("#log-search"); if(ls) ls.oninput=e=>{state.search=e.target.value;render();const n=q("#log-search");if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length)}};
  qa("[data-filter]").forEach(b=>b.onclick=()=>{state.filter=b.dataset.filter;render()});
  qa("[data-toggle-details]").forEach(b=>b.onclick=()=>{const id=Number(b.dataset.toggleDetails);state.expandedId=state.expandedId===id?null:id;render()});
  qa("[data-del]").forEach(b=>b.onclick=()=>{state.confirmDeleteId=Number(b.dataset.del);render()});
  qa("[data-cancel-del]").forEach(b=>b.onclick=()=>{state.confirmDeleteId=null;render()});
  qa("[data-confirm-del]").forEach(b=>b.onclick=async()=>{try{await api(null,{action:"deletecheck",id:Number(b.dataset.confirmDel)});state.confirmDeleteId=null;await load()}catch(err){state.deleteError=err.message;render()}});
}
async function submitCylinder(e){
  e.preventDefault();
  if(!state.cylNumberInput.trim()){state.cylSaveError="Enter the cylinder number.";render();return}
  const p=state.cylPressureInput.trim()===""?null:Number(state.cylPressureInput);
  if(p!==null&&(!Number.isInteger(p)||p<0||p>10000)){state.cylSaveError="Enter the pressure as a whole number of psi.";render();return}
  try{
    await api(null,{action:"upsertcylinder",cylinderNumber:state.cylNumberInput.trim(),serialNumber:state.cylSerialInput.trim(),pressurePsi:p,hydroDate:state.cylHydroInput||null});
    state.cylSaveMsg=`Saved Cylinder ${state.cylNumberInput.trim()}.`;state.cylSaveError=null;
    state.editingCylinder=null;state.cylNumberInput="";state.cylSerialInput="";state.cylPressureInput="";state.cylHydroInput="";
    await load();
  }catch(err){state.cylSaveError=err.message;render()}
}
async function submitCheck(e){
  e.preventDefault();
  const next={};
  if(!state.memberName.trim())next.memberName="Enter your name.";
  if(!state.checkDate)next.checkDate="Enter the date of the check.";
  if(state.equipmentType==="scba"&&state.packNumber===null)next.packNumber="Pick a pack.";
  if((state.equipmentType==="scba"||state.equipmentType==="cylinder")&&!state.cylinderNumber.trim())next.cylinderNumber="Choose a cylinder.";
  const pressure=state.pressure.trim()===""?null:Number(state.pressure);
  if((state.equipmentType==="scba"||state.equipmentType==="cylinder")&&pressure===null)next.pressure="Enter the cylinder pressure in psi.";
  if(pressure!==null&&(!Number.isInteger(pressure)||pressure<0||pressure>10000))next.pressure="Enter the pressure as a whole number of psi.";
  const unanswered=checklistItems().filter(i=>state.items[i.key]===null);
  if(unanswered.length)next.items="Mark every item OK, Issue, or N/A — still blank: "+unanswered.map(i=>i.label).join(", ")+".";
  if(state.result===null)next.result="Mark PASS or FAIL.";
  const hasIssue=checklistItems().some(i=>state.items[i.key]==="issue");
  if((state.result==="fail"||hasIssue)&&!state.notes.trim())next.notes="Describe the issue in the notes.";
  state.errors=next;
  if(Object.keys(next).length){state.saveError="A few things still need attention above.";render();return}
  state.saveError=null;
  const btn=document.getElementById("submit-check"); if(btn){btn.disabled=true;btn.textContent="Logging…"}
  try{
    const isCyl=state.equipmentType==="cylinder";
    const saved=await api(null,{action:"createcheck",memberName:state.memberName.trim(),checkDate:state.checkDate,equipmentType:state.equipmentType,packNumber:state.equipmentType==="scba"?state.packNumber:null,equipmentId:state.equipmentId.trim(),cylinderPressurePsi:pressure,cylinderNumber:state.cylinderNumber.trim(),hydroDate:isCyl?(state.hydroInput||null):null,flowCheckDate:state.equipmentType==="scba"?(state.checkFlowInput||null):null,regulatorStatus:isCyl?"na":state.items.regulatorStatus,passDeviceStatus:isCyl?"na":state.items.passDeviceStatus,strapsStatus:isCyl?"na":state.items.strapsStatus,cylinderValveStatus:state.items.cylinderValveStatus,gaugesStatus:isCyl?"na":state.items.gaugesStatus,batteriesStatus:isCyl?"na":state.items.batteriesStatus,scratchesStatus:isCyl?state.items.scratchesStatus:"na",result:state.result,notes:state.notes.trim()});
    const what=state.equipmentType==="scba"?`Pack ${state.packNumber}`:state.equipmentType==="cylinder"?`Cylinder ${state.cylinderNumber.trim()}`:state.equipmentId;
    // Show the check right away from the server's own reply, instead of
    // waiting on a re-fetch that the Blob CDN may serve stale. Then
    // refresh quietly in the background so the log settles to server state.
    if(saved&&saved.check){
      const c=saved.check;
      state.checks=[c,...state.checks.filter(x=>x.id!==c.id)].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
      if(c.equipmentType==="scba"&&c.flowCheckDate&&c.packNumber&&state.packs[c.packNumber]) state.packs[c.packNumber]={...state.packs[c.packNumber],lastFlowCheckDate:c.flowCheckDate};
      if(c.cylinderNumber&&c.cylinderPressurePsi!==null&&c.cylinderPressurePsi!==undefined){
        const cyl=state.cylinders.find(x=>x.cylinderNumber.toLowerCase()===String(c.cylinderNumber).toLowerCase());
        if(cyl){ cyl.pressurePsi=c.cylinderPressurePsi; if(c.hydroDate) cyl.hydroDate=c.hydroDate; }
      }
    }
    state.savedBanner=`Logged — ${what} ${state.result==="pass"?"PASSED":"FAILED"} by ${state.memberName.trim()}.`;
    state.errors={};state.packNumber=null;state.equipmentId="";state.pressure="";state.cylinderNumber="";state.hydroInput="";state.checkFlowInput="";ITEMS.forEach(i=>state.items[i.key]=null);CYLINDER_ITEMS.forEach(i=>state.items[i.key]=null);state.result=null;state.notes="";
    render();
    setTimeout(()=>load({silent:true}),2500);
  }catch(err){state.saveError=err.message;render()}
}
load();
