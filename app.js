const STATUS_OPTIONS=[
  "Not Started","Requested from Subcontractor","Received / Internal Review","Submitted to PAPL",
  "Comments Received","Revise & Resubmit","Approved","Approved with Comments","Not Required"
];
const PRIORITIES=["Critical","High","Normal","Low"];
const EDITS_KEY="remoteLoungeSamplesEditsV2";
const DB_NAME="RemoteLoungeSamplesPhotos";
const DB_STORE="photos";
let baseSamples=[],samples=[],filtered=[],activeView="all",activeId=null,cardMode=false,photoDB=null;
const $=q=>document.querySelector(q);
const esc=v=>String(v??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]));
const uniq=a=>[...new Set(a.filter(Boolean))].sort((a,b)=>a.localeCompare(b));
function tagClass(statusOrPriority){
  const s=String(statusOrPriority).toLowerCase();
  if(s==="critical")return"critical"; if(s==="high")return"high";
  if(s.startsWith("approved"))return"approved"; if(s==="submitted to papl")return"submitted";
  if(s==="revise & resubmit")return"revise"; return"";
}
function localEdits(){try{return JSON.parse(localStorage.getItem(EDITS_KEY)||"{}")}catch{return{}}}
function applyEdits(){
  const edits=localEdits();
  samples=baseSamples.map(s=>({...s,...(edits[s.id]||{})}));
}
function saveEdit(id,data){
  const edits=localEdits(); edits[id]={...(edits[id]||{}),...data};
  localStorage.setItem(EDITS_KEY,JSON.stringify(edits)); applyEdits();
}
function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,1);
    req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(DB_STORE))db.createObjectStore(DB_STORE,{keyPath:"key"})};
    req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error);
  });
}
function photoKey(sampleId,id){return `${sampleId}:${id}`}
async function getPhotos(sampleId){
  if(!photoDB)return[];
  return new Promise((resolve,reject)=>{
    const tx=photoDB.transaction(DB_STORE,"readonly"),store=tx.objectStore(DB_STORE),req=store.getAll();
    req.onsuccess=()=>resolve(req.result.filter(x=>x.sampleId===sampleId).sort((a,b)=>a.created-b.created));
    req.onerror=()=>reject(req.error);
  });
}
async function addPhoto(sampleId,file){
  const data=await file.arrayBuffer();
  const rec={key:photoKey(sampleId,crypto.randomUUID()),sampleId,name:file.name,type:file.type||"image/jpeg",data,created:Date.now()};
  return new Promise((resolve,reject)=>{
    const tx=photoDB.transaction(DB_STORE,"readwrite");tx.objectStore(DB_STORE).put(rec);
    tx.oncomplete=()=>resolve(rec);tx.onerror=()=>reject(tx.error);
  });
}
async function deletePhoto(key){
  return new Promise((resolve,reject)=>{
    const tx=photoDB.transaction(DB_STORE,"readwrite");tx.objectStore(DB_STORE).delete(key);
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
  });
}
async function photoCounts(){
  if(!photoDB)return{};
  return new Promise((resolve,reject)=>{
    const tx=photoDB.transaction(DB_STORE,"readonly"),req=tx.objectStore(DB_STORE).getAll();
    req.onsuccess=()=>{const c={};for(const x of req.result)c[x.sampleId]=(c[x.sampleId]||0)+1;resolve(c)};req.onerror=()=>reject(req.error);
  });
}
async function init(){
  try{
    const res=await fetch("samples.json",{cache:"no-store"});
    if(!res.ok)throw new Error(`samples.json returned ${res.status}`);
    baseSamples=await res.json();
    applyEdits();
    try{photoDB=await openDB()}catch(e){console.warn("IndexedDB unavailable",e)}
    populateFilters(); bind(); await render();
  }catch(err){
    console.error(err);
    document.body.innerHTML=`<div style="font-family:system-ui;padding:40px"><h2>Register could not load</h2><p>${esc(err.message)}</p><p>Confirm <b>index.html</b>, <b>app.js</b>, <b>styles.css</b> and <b>samples.json</b> are all in the repository root.</p></div>`;
  }
}
function populateFilters(){
  uniq(samples.map(x=>x.discipline)).forEach(v=>$("#discipline").add(new Option(v,v)));
  uniq(samples.map(x=>x.package)).forEach(v=>$("#package").add(new Option(v,v)));
  STATUS_OPTIONS.forEach(v=>$("#status").add(new Option(v,v)));
  PRIORITIES.forEach(v=>$("#priority").add(new Option(v,v)));
  STATUS_OPTIONS.forEach(v=>$("#editStatus").add(new Option(v,v)));
}
function bind(){
  ["search"].forEach(id=>$("#"+id).addEventListener("input",render));
  ["discipline","package","status","priority"].forEach(id=>$("#"+id).addEventListener("change",render));
  document.querySelectorAll(".nav-item").forEach(b=>b.onclick=()=>setView(b.dataset.view));
  $("#clearFilters").onclick=()=>{["search","discipline","package","status","priority"].forEach(id=>$("#"+id).value="");render()};
  $("#tableViewBtn").onclick=()=>setCardMode(false);$("#cardViewBtn").onclick=()=>setCardMode(true);
  $("#closeDrawer").onclick=closeDrawer;$("#drawerBackdrop").onclick=closeDrawer;
  $("#saveSample").onclick=saveCurrent;$("#photoInput").onchange=handlePhotos;
  $("#exportBtn").onclick=exportCSV;$("#helpBtn").onclick=()=>$("#helpDialog").showModal();$("#closeHelp").onclick=()=>$("#helpDialog").close();
  $("#resetLocal").onclick=resetLocal;$("#menuBtn").onclick=()=>$("#sidebar").classList.toggle("open");
}
function setCardMode(v){cardMode=v;$("#tableViewBtn").classList.toggle("active",!v);$("#cardViewBtn").classList.toggle("active",v);$("#tableWrap").classList.toggle("hidden",v);$("#cardGrid").classList.toggle("hidden",!v)}
function setView(v){
  activeView=v;
  document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===v));
  const names={all:"All Samples",outstanding:"Outstanding Samples",submitted:"Submitted Samples",approved:"Approved Samples",photos:"Samples with Photos"};
  $("#pageTitle").textContent=names[v];$("#sidebar").classList.remove("open");render();
}
async function render(){
  const counts=await photoCounts();
  const approved=samples.filter(x=>x.status.startsWith("Approved")).length;
  const submitted=samples.filter(x=>x.status==="Submitted to PAPL").length;
  const outstanding=samples.filter(x=>!x.status.startsWith("Approved")&&x.status!=="Not Required").length;
  const withPhotos=Object.keys(counts).filter(k=>counts[k]>0).length;
  $("#navAll").textContent=samples.length;$("#navOutstanding").textContent=outstanding;$("#navSubmitted").textContent=submitted;$("#navApproved").textContent=approved;$("#navPhotos").textContent=withPhotos;
  const high=samples.filter(x=>["Critical","High"].includes(x.priority)).length;
  $("#heroStats").innerHTML=[
    [samples.length,"Total requirements"],[outstanding,"Outstanding"],[approved,"Approved"],[high,"High / critical"]
  ].map(([n,l])=>`<div class="hero-stat"><div class="num">${n}</div><div class="lbl">${l}</div></div>`).join("");
  const q=$("#search").value.trim().toLowerCase(),d=$("#discipline").value,p=$("#package").value,st=$("#status").value,pr=$("#priority").value;
  filtered=samples.filter(x=>{
    let viewOk=true;
    if(activeView==="outstanding")viewOk=!x.status.startsWith("Approved")&&x.status!=="Not Required";
    if(activeView==="submitted")viewOk=x.status==="Submitted to PAPL";
    if(activeView==="approved")viewOk=x.status.startsWith("Approved");
    if(activeView==="photos")viewOk=(counts[x.id]||0)>0;
    const hay=[x.id,x.item,x.requirement,x.package,x.discipline,x.document,x.clause,x.sourceRequirement,x.responsibleSubcontractor,x.aconexRef].join(" ").toLowerCase();
    return viewOk&&(!q||hay.includes(q))&&(!d||x.discipline===d)&&(!p||x.package===p)&&(!st||x.status===st)&&(!pr||x.priority===pr);
  });
  $("#resultHeading").textContent=`${filtered.length} sample${filtered.length===1?"":"s"}`;
  $("#resultSubheading").textContent=filtered.length===samples.length?"Complete specification-backed register.":"Filtered view of the project samples register.";
  $("#emptyState").classList.toggle("hidden",filtered.length>0);$("#tableWrap").classList.toggle("hidden",cardMode||filtered.length===0);$("#cardGrid").classList.toggle("hidden",!cardMode||filtered.length===0);
  $("#tableBody").innerHTML=filtered.map(x=>`<tr data-id="${x.id}">
    <td><span class="sample-id">${x.id}</span></td>
    <td><div class="sample-name">${esc(x.item)}</div><div class="sample-sub">${esc(x.requirement)}</div></td>
    <td>${esc(x.package)}<div class="sample-sub">${esc(x.discipline)}</div></td>
    <td><span class="tag ${tagClass(x.priority)}">${esc(x.priority)}</span></td>
    <td><span class="tag ${tagClass(x.status)}">${esc(x.status)}</span></td>
    <td>${esc(x.responsibleSubcontractor||"—")}</td>
    <td><span class="photo-count">▧ ${counts[x.id]||0}</span></td></tr>`).join("");
  $("#cardGrid").innerHTML=filtered.map(x=>`<article class="sample-card" data-id="${x.id}">
    <div class="sample-card-top"><span class="sample-id">${x.id}</span><span class="tag ${tagClass(x.priority)}">${esc(x.priority)}</span></div>
    <h4>${esc(x.item)}</h4><p>${esc(x.package)} · ${esc(x.discipline)}</p>
    <div class="card-footer"><span class="tag ${tagClass(x.status)}">${esc(x.status)}</span><span class="photo-count">▧ ${counts[x.id]||0}</span></div></article>`).join("");
  document.querySelectorAll("[data-id]").forEach(el=>el.onclick=()=>openSample(el.dataset.id));
}
async function openSample(id){
  const x=samples.find(s=>s.id===id);if(!x)return;activeId=id;
  $("#drawerId").textContent=`${x.id} · ${x.priority.toUpperCase()} PRIORITY`;$("#drawerTitle").textContent=x.item;$("#drawerMeta").textContent=`${x.discipline} · ${x.package}`;
  $("#drawerRequirement").textContent=x.requirement;$("#editStatus").value=x.status;$("#editSubcontractor").value=x.responsibleSubcontractor||"";
  $("#editTarget").value=x.targetSubmissionDate||"";$("#editActual").value=x.actualSubmissionDate||"";$("#editAconex").value=x.aconexRef||"";$("#editApproved").value=x.approvedDate||"";
  $("#editComments").value=x.comments||"";$("#sourceDocument").textContent=x.document;$("#sourceClause").textContent=`${x.clause}${x.pdfPage?` · PDF page ${x.pdfPage}`:""}`;
  $("#sourceRequirement").textContent=x.sourceRequirement;$("#sourceRef").textContent=x.sourceReference||"";
  $("#coordinationSection").classList.toggle("hidden",!x.coordinationNote);$("#coordinationNote").textContent=x.coordinationNote||"";
  await renderPhotos();$("#saveMessage").textContent="";
  $("#sampleDrawer").classList.add("open");$("#drawerBackdrop").classList.add("open");$("#sampleDrawer").setAttribute("aria-hidden","false");document.body.style.overflow="hidden";
}
function closeDrawer(){$("#sampleDrawer").classList.remove("open");$("#drawerBackdrop").classList.remove("open");$("#sampleDrawer").setAttribute("aria-hidden","true");document.body.style.overflow="";activeId=null;render()}
function saveCurrent(){
  if(!activeId)return;
  saveEdit(activeId,{status:$("#editStatus").value,responsibleSubcontractor:$("#editSubcontractor").value.trim(),targetSubmissionDate:$("#editTarget").value,
    actualSubmissionDate:$("#editActual").value,aconexRef:$("#editAconex").value.trim(),approvedDate:$("#editApproved").value,comments:$("#editComments").value.trim()});
  $("#saveMessage").textContent="Saved locally ✓";render();
}
async function handlePhotos(e){
  if(!activeId||!photoDB)return;
  const files=[...e.target.files];for(const f of files){if(f.type.startsWith("image/"))await addPhoto(activeId,f)}
  e.target.value="";await renderPhotos();await render();
}
async function renderPhotos(){
  const grid=$("#photoGrid");const recs=await getPhotos(activeId);
  if(!recs.length){grid.innerHTML='<div class="no-photo">No photos attached yet.<br>Use <b>+ Add photo</b> above.</div>';return}
  grid.innerHTML=recs.map(r=>{const url=URL.createObjectURL(new Blob([r.data],{type:r.type}));return `<div class="photo-card"><img src="${url}" alt="${esc(r.name)}"><button data-photo="${esc(r.key)}" title="Delete photo">×</button></div>`}).join("");
  grid.querySelectorAll("[data-photo]").forEach(b=>b.onclick=async ev=>{ev.stopPropagation();await deletePhoto(b.dataset.photo);await renderPhotos();await render()});
}
function exportCSV(){
  const cols=["id","discipline","package","item","requirement","requirementType","priority","responsibleSubcontractor","targetSubmissionDate","actualSubmissionDate","aconexRef","status","approvedDate","document","clause","pdfPage","sourceReference","comments"];
  const q=v=>`"${String(v??"").replaceAll('"','""')}"`;const csv=[cols.join(","),...filtered.map(x=>cols.map(c=>q(x[c])).join(","))].join("\r\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="remote-lounge-samples-register.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);
}
async function resetLocal(){
  if(!confirm("Reset all locally saved statuses, comments, dates and photos on this browser?"))return;
  localStorage.removeItem(EDITS_KEY);
  if(photoDB){await new Promise((resolve,reject)=>{const tx=photoDB.transaction(DB_STORE,"readwrite");tx.objectStore(DB_STORE).clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
  applyEdits();closeDrawer();render();
}
init();