/* Quick-check answers are stored as one-way hashes, not as answers. */
window.VeloxQC=(function(){
  function sha256(str){
    const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    const enc = (typeof TextEncoder!=="undefined") ? new TextEncoder().encode(str) : Buffer.from(str,"utf8");
    const l = enc.length, bits = l*8;
    const n = (((l+9+63)>>6)<<6);
    const buf = new Uint8Array(n); buf.set(enc); buf[l]=0x80;
    const dv = new DataView(buf.buffer); dv.setUint32(n-4, bits>>>0); dv.setUint32(n-8, Math.floor(bits/4294967296));
    let h=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const w=new Array(64);
    const rr=(x,c)=>(x>>>c)|(x<<(32-c));
    for(let o=0;o<n;o+=64){
      for(let i=0;i<16;i++) w[i]=dv.getUint32(o+i*4);
      for(let i=16;i<64;i++){ const s0=rr(w[i-15],7)^rr(w[i-15],18)^(w[i-15]>>>3), s1=rr(w[i-2],17)^rr(w[i-2],19)^(w[i-2]>>>10); w[i]=(w[i-16]+s0+w[i-7]+s1)|0; }
      let [a,b,c,d,e,f,g,hh]=h;
      for(let i=0;i<64;i++){
        const S1=rr(e,6)^rr(e,11)^rr(e,25), ch=(e&f)^(~e&g), t1=(hh+S1+ch+K[i]+w[i])|0;
        const S0=rr(a,2)^rr(a,13)^rr(a,22), mj=(a&b)^(a&c)^(b&c), t2=(S0+mj)|0;
        hh=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0;
      }
      h=[(h[0]+a)|0,(h[1]+b)|0,(h[2]+c)|0,(h[3]+d)|0,(h[4]+e)|0,(h[5]+f)|0,(h[6]+g)|0,(h[7]+hh)|0];
    }
    return h.map(x=>(x>>>0).toString(16).padStart(8,"0")).join("");
  }
  return {right:function(q,n){
    const btns=q.querySelectorAll(".choice");
    for(let i=0;i<btns.length;i++){ if(sha256("velox-qc|"+n+"|"+q.dataset.id+"|"+i)===q.dataset.h) return i; }
    return -1;
  }};
})();
(function(){
  const store = {
    get(k, d){ try{ const v = localStorage.getItem("velox."+k); return v===null? d : JSON.parse(v);}catch(e){return d;} },
    set(k, v){
      try{
        const old = localStorage.getItem("velox."+k), nv = JSON.stringify(v);
        localStorage.setItem("velox."+k, nv);
        if(old!==nv && !k.startsWith("sys.")){
          // Only real work counts as unsaved: typed text, ticked boxes, answered questions, finished modules.
          if(/\.(f|qc)\./.test(k) ? !(v===""||v===false||v==null) : /\.done$/.test(k)) localStorage.setItem("velox.sys.dirty","1");
          if(window.progressChanged) progressChanged(k, v, old);
        }
      }catch(e){}
    }
  };
  window.store = store;
  /* Reviewer mode: module-N.html?review=1 opens the step bar for that module so evaluators can read every step.
     Any page with ?review=all opens it for all ten modules (for the instructor's own checking).
     It asks for a password once per browser. The page is static, so this is a speed bump, not real security.
     While it is on for a module, a gold pill stays on screen with a Turn off button. */
  try{
    const rm = location.pathname.match(/module-(\d+)\.html$/);
    const rvParam = new URLSearchParams(location.search).get("review");
    if(true){
      const N = rm ? rm[1] : "", FLAG = "sys.rv" + N;
      const REVIEW_HASH = "4a03ac2b94c4ff8841e9992f452ea36c73b487a626b4a694f9c46357dc7a122c", REVIEW_SALT = "acct4420-review-v1:";
      const sha = async s => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,"0")).join("");
      const authed = store.get("sys.reviewOK","")===REVIEW_HASH;
      const wants = (rm && rvParam==="1") || rvParam==="all";
      const turnOn = () => { (rvParam==="all" ? [1,2,3,4,5,6,7,8,9,10] : [N]).forEach(n=>{ store.set("m"+n+".max", 8); store.set("sys.rv"+n, true); }); };
      if(wants && authed){ turnOn(); }
      if(rm && authed && store.get(FLAG,false)){
        document.addEventListener("DOMContentLoaded", ()=>{
          const b = document.createElement("div");
          b.id = "rvPill"; b.setAttribute("role","status");
          b.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:58;background:#F1BE48;color:#000;border:2px solid #c99a2c;border-radius:14px;padding:10px 14px;max-width:min(340px,calc(100vw - 28px));font:600 14px/1.35 system-ui,sans-serif;box-shadow:0 3px 10px rgba(0,0,0,.25)";
          b.innerHTML = 'REVIEWER MODE IS ON for this module. Click any numbered step to read it. <button type="button" style="margin-left:6px;font:inherit;cursor:pointer">Turn off</button>';
          b.querySelector("button").addEventListener("click", ()=>{ store.set("m"+N+".max",1); store.set("m"+N+".step",1); store.set(FLAG,false); location.href = location.pathname; });
          document.body.appendChild(b);
        });
      }
      if(!rm && authed && [1,2,3,4,5,6,7,8,9,10].every(n=>store.get("sys.rv"+n,false))){
        document.addEventListener("DOMContentLoaded", ()=>{
          const b = document.createElement("div");
          b.id = "rvPill"; b.setAttribute("role","status");
          b.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:58;background:#F1BE48;color:#000;border:2px solid #c99a2c;border-radius:14px;padding:10px 14px;max-width:min(340px,calc(100vw - 28px));font:600 14px/1.35 system-ui,sans-serif;box-shadow:0 3px 10px rgba(0,0,0,.25)";
          b.innerHTML = 'REVIEWER MODE IS ON for all ten modules. Open any module and click any numbered step to read it. <button type="button" style="margin-left:6px;font:inherit;cursor:pointer">Turn off</button>';
          b.querySelector("button").addEventListener("click", ()=>{ [1,2,3,4,5,6,7,8,9,10].forEach(n=>{ store.set("m"+n+".max",1); store.set("m"+n+".step",1); store.set("sys.rv"+n,false); }); location.href = location.pathname; });
          document.body.appendChild(b);
        });
      }
      if(wants && !authed){
        document.addEventListener("DOMContentLoaded", ()=>{
          const m = document.createElement("div"); m.className = "bk-modal"; m.setAttribute("role","dialog"); m.setAttribute("aria-modal","true"); m.setAttribute("aria-label","Reviewer password");
          m.style.zIndex = "10000";
          m.innerHTML = '<div class="bk-modal-box"><h2 style="margin-top:0">Reviewer mode</h2><p><b>Type the reviewer password</b> your instructor gave you, then <b>click Open</b>. If you are a student taking the course, <b>click Cancel</b> and work through the steps in order.</p>' +
            '<p><label for="rvPw" class="lbl">Reviewer password</label><input type="password" id="rvPw" autocomplete="off" style="width:100%"></p><p id="rvMsg" role="alert" style="color:#C8102E;min-height:1.4em"></p>' +
            '<p style="margin-bottom:0"><button type="button" class="btn btn-red" id="rvGo">Open</button> <button type="button" class="btn btn-ghost btn-sm" id="rvNo" data-dismiss>Cancel</button></p></div>';
          document.body.appendChild(m);
          const pw = m.querySelector("#rvPw"); pw.focus();
          const go = async ()=>{
            if(await sha(REVIEW_SALT + pw.value.trim().toLowerCase()) === REVIEW_HASH){ store.set("sys.reviewOK", REVIEW_HASH); turnOn(); location.reload(); }
            else m.querySelector("#rvMsg").textContent = "That password is not right. Check it and try again.";
          };
          m.querySelector("#rvGo").addEventListener("click", go);
          pw.addEventListener("keydown", e=>{ if(e.key==="Enter") go(); });
          m.querySelector("#rvNo").addEventListener("click", ()=>{ location.href = location.pathname; });
        });
      }
    }
  }catch(e){}
  window.videoHtml = function(url, title){
    const u = String(url).replace(/&/g,"&amp;").replace(/"/g,"&quot;");
    // After the video is placed, add a plain link under it. If a phone, school network or browser will not play the
    // video inside the page, students can open the MP4 directly (phones then use their own full-screen player).
    setTimeout(function(){
      const h = document.getElementById("videoHelp");
      if(h && !h.querySelector(".video-direct")) h.insertAdjacentHTML("beforeend", ' <span class="video-direct">Video not playing? <a href="'+u+'" target="_blank" rel="noopener">Open the video by itself</a> (on a phone, <b>tap</b> the video, then the full-screen button).</span>');
    }, 0);
    // The poster is the first frame of the video. iPhones do not preload video, so without a poster they show a black box.
    if(/\.mp4(\?|$)/i.test(url)) return `<video controls playsinline preload="metadata" poster="${u.replace(/\.mp4(\?|$)/i, "-poster.jpg$1")}" title="${title}"><source src="${u}" type="video/mp4">Your browser cannot play this video. Use the transcript button below instead.</video>`;
    return `<iframe src="${u}" title="${title}" allow="fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe>`;
  };
  document.addEventListener("DOMContentLoaded", function(){
    // On phones the menu is one swipeable row; start it scrolled to the current page.
    const cur = document.querySelector('.topbar nav a[aria-current="page"]');
    if(cur && window.innerWidth <= 600) cur.parentElement.scrollLeft = Math.max(0, cur.offsetLeft - 20);
  });
  window.toast = function(msg){
    let t = document.querySelector(".toast");
    if(!t){ t = document.createElement("div"); t.className="toast"; t.setAttribute("role","status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(()=>t.classList.remove("show"), 2200);
  };

  // Explains which box is blocking "Next" and why; outlines it until the student edits it.
  window.explainUnmet = function(el){
    document.querySelectorAll(".needs-fix").forEach(n=>n.classList.remove("needs-fix"));
    if(!el || !el.classList) return "Still needed: finish the highlighted item.";
    el.classList.add("needs-fix");
    const wc = t => (String(t).trim().match(/\S+/g)||[]).length;
    const lb = (el.id && document.querySelector('label[for="'+el.id+'"]')) || (el.closest && el.closest("label"));
    let nm = el.dataset.need || (lb ? lb.textContent.replace(/\s+/g," ").trim() : (el.classList.contains("qc") ? "the quick check above" : ""));
    const bd = lb && el.type!=="checkbox" && lb.querySelector("b");
    if(bd && bd.textContent.trim().length>=6 && !el.dataset.need) nm = bd.textContent.replace(/\s+/g," ").trim();
    if(nm.length>90) nm = nm.slice(0,90)+"\u2026";
    nm = nm.replace(/[.:;\s]+$/,"");
    let why = "";
    if(el.classList.contains("qc")) why = "Click an answer.";
    else if(el.type==="checkbox") why = "Tick the box.";
    else if(el.tagName==="SELECT") why = "Choose an option.";
    else if(!el.dataset.scorer && typeof el.value==="string"){
      const v = el.value.trim(), w = wc(v);
      const minW = Number(el.dataset.minwords||0), maxW = Number(el.dataset.maxwords||0);
      const min = Number(el.dataset.min || (/^g[1-3]$/.test(el.id) ? 30 : 1));
      if(minW && w<minW) why = "Write at least "+minW+" words (you have "+w+").";
      else if(maxW && w>maxW) why = "Keep it to "+maxW+" words or fewer (you have "+w+").";
      else if(v.length<min) why = v.length ? "Add more: at least "+min+" characters (you have "+v.length+")." : (min>1 ? "Type your answer (at least "+min+" characters)." : "Type your answer.");
    }
    const nm2 = nm||"the highlighted item", end = /[?!\u2026]$/.test(nm2);
    return "Still needed: "+nm2+(why ? (end ? " " : ". ")+why : (end ? "" : "."));
  };
  document.addEventListener("input", e=>{ if(e.target && e.target.classList) e.target.classList.remove("needs-fix"); });
  document.addEventListener("click", e=>{ const q = e.target && e.target.closest && e.target.closest(".qc"); if(q) q.classList.remove("needs-fix"); });
  document.addEventListener("change", e=>{ if(e.target && e.target.classList) e.target.classList.remove("needs-fix"); });
  function manualCopy(text){
    let m = document.getElementById("copyFallback");
    if(m) m.remove();
    m = document.createElement("div"); m.id = "copyFallback"; m.setAttribute("role","dialog"); m.setAttribute("aria-modal","true"); m.setAttribute("aria-label","Copy this text");
    m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px";
    m.innerHTML = '<div style="background:#fff;border-radius:14px;max-width:640px;width:100%;padding:18px"><p style="margin:0 0 8px"><b>Your browser blocked automatic copying.</b> The text below is already selected. Press <b>Ctrl+C</b> (Windows) or <b>Cmd+C</b> (Mac), or on a phone touch and hold it and choose Copy. Then close this box.</p><textarea readonly aria-label="Text to copy" style="width:100%;height:240px;font:16px/1.4 monospace"></textarea><p style="margin:10px 0 0;text-align:right"><button type="button" data-dismiss class="btn btn-red btn-sm">Close</button></p></div>';
    document.body.appendChild(m);
    const ta = m.querySelector("textarea"); ta.value = text; ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
    m.querySelector("button").addEventListener("click", ()=>m.remove());
  }
  // Returns true if copied, false if the manual-copy box was shown.
  window.copyText = async function(text){
    try{
      if(navigator.clipboard && window.isSecureContext){ await navigator.clipboard.writeText(text); toast("Copied!"); return true; }
    }catch(e){}
    try{
      const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly","");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px"; document.body.appendChild(ta);
      ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
      const ok = document.execCommand("copy"); ta.remove();
      if(ok){ toast("Copied!"); return true; }
    }catch(_){}
    manualCopy(text); return false;
  };
  window.confetti = function(){
    const c = document.createElement("canvas"); c.id="confetti"; document.body.appendChild(c);
    const ctx = c.getContext("2d"); const W = c.width = innerWidth, H = c.height = innerHeight;
    const colors = ["#C8102E","#F1BE48","#ffffff","#9B0C23"];
    const bits = Array.from({length:140},()=>({x:Math.random()*W,y:-20-Math.random()*H*0.5,r:4+Math.random()*6,vy:2+Math.random()*4,vx:-2+Math.random()*4,col:colors[Math.floor(Math.random()*colors.length)],rot:Math.random()*6}));
    let n = 0;
    (function tick(){
      ctx.clearRect(0,0,W,H);
      bits.forEach(b=>{ b.x+=b.vx; b.y+=b.vy; b.rot+=.1; ctx.save(); ctx.translate(b.x,b.y); ctx.rotate(b.rot); ctx.fillStyle=b.col; ctx.fillRect(-b.r/2,-b.r/2,b.r,b.r*1.6); ctx.restore(); });
      if(++n<220) requestAnimationFrame(tick); else c.remove();
    })();
  };

  // ---- Progress backup and restore -------------------------------------------------
  // All progress lives in this browser's localStorage under "velox.*". The backup file is a
  // plain JSON copy of those items so a student can move to another browser or recover.
  const BK_APP = "acct4420-velox-progress";
  const sysGet = k => { try{ return localStorage.getItem("velox.sys."+k); }catch(e){ return null; } };
  const sysSet = (k,v) => { try{ localStorage.setItem("velox.sys."+k, v); }catch(e){} };
  const progressKeys = () => { try{ return Object.keys(localStorage).filter(k=>k.startsWith("velox.") && !k.startsWith("velox.sys.")); }catch(e){ return []; } };
  // Pages write default values (step 1, empty fields) when they load, so "has progress" means real
  // typing, ticked boxes, answered questions, or having moved past step 1.
  function hasRealWork(){
    return progressKeys().some(k=>{
      let v; try{ v = JSON.parse(localStorage.getItem(k)); }catch(e){ return true; }
      if(/\.(step|max)$/.test(k)) return Number(v) > 1;
      return !(v==="" || v===false || v==null);
    });
  }
  function backupJson(){
    if(!hasRealWork()) return null;
    const data = {}; progressKeys().forEach(k=>{ data[k] = localStorage.getItem(k); });
    return JSON.stringify({app:BK_APP, version:1, saved:new Date().toISOString(), data}, null, 1);
  }
  function saveBackup(auto){
    const text = backupJson();
    if(!text){ if(!auto) toast("Nothing to back up yet. Type something first."); return false; }
    const now = new Date();
    const blob = new Blob([text], {type:"application/json"});
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = "acct4420-progress-backup-" + now.toISOString().slice(0,10) + (auto ? "-" + String(now.getHours()).padStart(2,"0") + String(now.getMinutes()).padStart(2,"0") : "") + ".json";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
    sysSet("lastBackup", now.toISOString()); sysSet("dirty", "0"); refreshBackupUi();
    toast(auto ? "Auto-save is not working right now, so a backup copy was saved to your Downloads folder." : "Backup saved. Check your Downloads folder.");
    return true;
  }
  function parseBackup(text){
    let o; try{ o = JSON.parse(text); }catch(e){ return null; }
    if(!o || o.app!==BK_APP || !o.data || typeof o.data!=="object") return null;
    const keys = Object.keys(o.data).filter(k=>k.startsWith("velox.") && !k.startsWith("velox.sys.") && typeof o.data[k]==="string");
    return keys.length ? {saved:o.saved, keys, data:o.data} : null;
  }
  // Returns true if the page is about to reload with restored data.
  function applyBackup(b, ask){
    const when = b.saved ? new Date(b.saved).toLocaleString() : "an unknown date";
    if(ask && !confirm("Restore your progress from the backup saved on " + when + "?\n\nThis replaces everything currently saved in this browser with the contents of that file. Continue?")) return false;
    try{
      progressKeys().forEach(k=>localStorage.removeItem(k));
      b.keys.forEach(k=>localStorage.setItem(k, b.data[k]));
      sysSet("lastBackup", new Date().toISOString()); sysSet("dirty","0");
    }catch(e){ alert("Your browser would not let this page save the restored data. Check that private browsing is off and try again."); return false; }
    alert("Your progress is restored. The page will reload now."); location.reload();
    return true;
  }
  function restoreBackup(file){
    const rd = new FileReader();
    rd.onload = ()=>{
      const b = parseBackup(rd.result);
      if(!b){ alert("That file is not a progress backup from this course. Choose the file named acct4420-progress-backup-(date).json or acct4420-progress.json that you saved earlier."); return; }
      applyBackup(b, true);
    };
    rd.readAsText(file);
  }

  // ---- Automatic saving to a file on the student's computer ------------------------
  // Chrome and Edge on a computer can keep a file handle the student picks once; the page then
  // rewrites that file whenever progress changes. Other browsers keep the manual backup button.
  const FS_OK = typeof window.showSaveFilePicker === "function" && window.isSecureContext && !!window.indexedDB;
  const AUTO_PICK = {suggestedName:"acct4420-progress.json", startIn:"documents", types:[{description:"Course progress", accept:{"application/json":[".json"]}}]};
  const idb = {
    db(){ return new Promise((res,rej)=>{ const r = indexedDB.open("acct4420-autosave",1); r.onupgradeneeded=()=>r.result.createObjectStore("h"); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); },
    async get(k){ const d = await this.db(); return new Promise((res,rej)=>{ const q = d.transaction("h").objectStore("h").get(k); q.onsuccess=()=>res(q.result); q.onerror=()=>rej(q.error); }); },
    async set(k,v){ const d = await this.db(); return new Promise((res,rej)=>{ const t = d.transaction("h","readwrite"); t.objectStore("h").put(v,k); t.oncomplete=()=>res(); t.onerror=()=>rej(t.error); }); },
    async del(k){ const d = await this.db(); return new Promise((res,rej)=>{ const t = d.transaction("h","readwrite"); t.objectStore("h").delete(k); t.oncomplete=()=>res(); t.onerror=()=>rej(t.error); }); }
  };
  let autoHandle = null, autoState = FS_OK ? "init" : "none", autoTimer, autoName = "";   // none | off | on | paused | error
  function setAuto(st){ autoState = st; refreshBackupUi(); }
  // Writes never overlap (not within this page, and not across two module tabs), a failed write is
  // retried before the student sees a problem, and a lost permission is "paused", never "error".
  let writing = false, again = false, autoErr = "", retryTimer;
  const sleep = ms => new Promise(r=>setTimeout(r,ms));
  async function writeOnce(text){
    const w = await autoHandle.createWritable();
    try{ await w.write(text); await w.close(); }catch(e){ try{ await w.abort(); }catch(_){} throw e; }
  }
  async function writeAuto(){
    if(!autoHandle || autoState==="paused") return;
    if(writing){ again = true; return; }
    writing = true;
    try{
      do{
        again = false;
        if(!backupJson()) break;   // never replace a good file with an empty one
        let ok = false, err = null;
        for(let i=0; i<4 && !ok; i++){
          try{
            const job = ()=>writeOnce(backupJson());
            if(navigator.locks && navigator.locks.request) await navigator.locks.request("acct4420-autosave", job); else await job();
            ok = true;
          }catch(e){
            err = e;
            let p = "granted"; try{ p = await autoHandle.queryPermission({mode:"readwrite"}); }catch(_){}
            if(p!=="granted"){ setAuto("paused"); return; }
            if(e && e.name==="NotFoundError") break;   // file moved or deleted: retrying cannot help
            await sleep([500,1500,4000][i] || 0);
          }
        }
        if(ok){ autoErr = ""; clearTimeout(retryTimer); sysSet("lastAuto", new Date().toISOString()); sysSet("dirty","0"); setAuto("on"); }
        else{
          autoErr = (err && err.name) ? err.name : "UnknownError"; setAuto("error");
          clearTimeout(retryTimer); retryTimer = setTimeout(()=>{ if(autoState==="error") writeAuto(); }, 30000);   // keep trying quietly
        }
      }while(again);
    }finally{ writing = false; }
  }
  function scheduleAuto(){ if(autoHandle){ clearTimeout(autoTimer); autoTimer = setTimeout(writeAuto, 1200); } }
  async function readAutoFile(){
    try{ const f = await autoHandle.getFile(); return f.size ? parseBackup(await f.text()) : null; }catch(e){ return null; }
  }
  async function enableAuto(){
    let fh;
    try{ fh = await window.showSaveFilePicker(AUTO_PICK); }catch(e){ return; }   // student cancelled
    autoHandle = fh; autoName = fh.name || "";
    try{ await idb.set("handle", fh); }catch(e){}
    try{ if(navigator.storage && navigator.storage.persist) navigator.storage.persist(); }catch(e){}
    if(!hasRealWork()){          // new browser or cleared data: the file may already hold the work
      const b = await readAutoFile();
      if(b && applyBackup(b, true)) return;
    }
    setAuto("on");                       // the student just granted access to this file
    await writeAuto();
    if(autoState==="on") toast("Automatic saving is on.");
  }
  async function resumeAuto(){
    if(!autoHandle) return enableAuto();
    let p = "denied"; try{ p = await autoHandle.requestPermission({mode:"readwrite"}); }catch(e){}
    if(p!=="granted"){ setAuto("paused"); return; }
    setAuto("on");
    if(!hasRealWork()){ const b = await readAutoFile(); if(b && applyBackup(b, true)) return; }
    await writeAuto();
  }
  async function disableAuto(){
    clearTimeout(autoTimer); autoHandle = null; autoName = "";
    try{ await idb.del("handle"); }catch(e){}
    setAuto("off");
  }
  async function initAutoCore(){
    try{ if(navigator.storage && navigator.storage.persist) navigator.storage.persist(); }catch(e){}
    if(!FS_OK) return;
    let h = null; try{ h = await idb.get("handle"); }catch(e){}
    if(!h){ setAuto("off"); return; }
    autoHandle = h; autoName = h.name || "";
    let p = "prompt"; try{ p = await h.queryPermission({mode:"readwrite"}); }catch(e){}
    if(p!=="granted"){ setAuto("paused"); return; }
    setAuto("on");
    if(!hasRealWork()){          // storage was cleared but the file is still here
      const b = await readAutoFile();
      if(b && applyBackup(b, true)) return;
    }
    await writeAuto();
  }
  async function initAuto(){
    try{ await initAutoCore(); }catch(e){}
    showStartPrompt();
  }
  document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="hidden" && autoState==="on") writeAuto(); });
  window.addEventListener("pagehide", ()=>{ if(autoState==="on") writeAuto(); });

  // Reminder shown on every module page, every visit: is automatic saving on?
  const isCoursePage = () => !!document.querySelector("main > .wrap") && (!!document.querySelector(".step") || !!document.getElementById("startBtn"));
  function renderStatusBar(){
    if(!isCoursePage() || autoState==="none" || autoState==="init") return;
    const host = document.querySelector("main > .wrap");
    let bar = document.getElementById("bkBar");
    if(!bar){
      bar = document.createElement("div"); bar.id = "bkBar"; bar.setAttribute("role","status");
      bar.innerHTML = '<span class="bk-bar-txt"></span> <button type="button" class="btn btn-sm bk-bar-btn"></button>';
      host.insertBefore(bar, host.firstChild);
      bar.querySelector("button").addEventListener("click", ()=>{ if(autoState==="paused") resumeAuto(); else if(autoState==="on") window.openBackupPanel && openBackupPanel(); else if(autoState==="error" && autoErr!=="NotFoundError") saveBackup(); else enableAuto(); });
    }
    const t = bar.querySelector(".bk-bar-txt"), b = bar.querySelector("button");
    const where = autoName ? " to " + autoName : "";
    if(autoState==="on"){ bar.className = "bk-bar ok"; t.innerHTML = "<b>Auto-save is ON.</b> Your work is being saved" + where + " as you type."; b.textContent = "Details"; b.className = "btn btn-ghost btn-sm bk-bar-btn"; }
    else if(autoState==="paused"){ bar.className = "bk-bar bad"; t.innerHTML = "<b>Auto-save is PAUSED.</b> Click Resume before you keep working, or your new work will not be saved to your file."; b.textContent = "Resume auto-save"; b.className = "btn btn-red btn-sm bk-bar-btn"; }
    else if(autoState==="error"){
      const gone = autoErr==="NotFoundError";
      bar.className = gone ? "bk-bar bad" : "bk-bar warn";
      t.innerHTML = gone ? "<b>Auto-save cannot find your file.</b> It may have been moved or deleted. Your work is still saved in this browser. Choose a save location again."
        : "<b>Auto-save is having trouble</b> (the browser said: " + autoErr + "). Your work is still saved in this browser and the page keeps trying. <b>Download a backup now to be safe.</b>";
      b.textContent = gone ? "Choose a save location" : "Download a backup"; b.className = gone ? "btn btn-red btn-sm bk-bar-btn" : "btn btn-gold btn-sm bk-bar-btn";
    }
    else { bar.className = "bk-bar bad"; t.innerHTML = "<b>Auto-save is OFF.</b> Turn it on before you start working, or you could lose your work."; b.textContent = "Turn on auto-save"; b.className = "btn btn-red btn-sm bk-bar-btn"; }
  }
  let startPromptShown = false;
  function showStartPrompt(){
    if(startPromptShown || autoState==="on" || autoState==="none" || autoState==="init" || !document.querySelector(".step")) return;
    startPromptShown = true;
    const m = document.createElement("div"); m.id = "bkStart"; m.setAttribute("role","dialog"); m.setAttribute("aria-modal","true"); m.setAttribute("aria-label","Turn on automatic saving");
    m.className = "bk-modal";
    const paused = autoState==="paused";
    m.innerHTML = '<div class="bk-modal-box"><h2 style="margin-top:0">' + (paused ? "Welcome back. Resume auto-save." : "Before you start: turn on auto-save") + '</h2>' +
      '<p>' + (paused
        ? "Chrome needs your permission again before it can keep saving your work to your file. <b>Click the red button below.</b> Chrome then shows a small box about <code>acct4420-progress.json</code> with three choices. <b>Click Allow on every visit</b> (the choice that covers future visits). Do not click the \"this time\" choice, or Chrome will ask you again next time."
        : "Everything you type in this course is kept in this browser only. <b>If auto-save is off, you can lose your work.</b> It takes about 30 seconds to turn on: <b>click the red button, choose the Documents folder (or another plain folder you will not delete), and click Save</b>. If Chrome asks about permission afterward, choose <b>Allow on every visit</b>.") + '</p>' +
      '<p style="margin-bottom:0"><button type="button" class="btn btn-red" id="bkStartGo">' + (paused ? "Resume auto-save" : "Turn on auto-save") + '</button> <button type="button" class="btn btn-ghost btn-sm" id="bkStartLater" data-dismiss>Not now (not recommended)</button></p></div>';
    document.body.appendChild(m);
    const close = () => { m.remove(); };
    m.querySelector("#bkStartGo").addEventListener("click", async ()=>{ close(); await (paused ? resumeAuto() : enableAuto()); });
    m.querySelector("#bkStartLater").addEventListener("click", close);
    m.querySelector("#bkStartGo").focus();
  }
  let panel, fab;
  function refreshBackupUi(){
    const last = sysGet("lastBackup"), dirty = sysGet("dirty")==="1", lastAuto = sysGet("lastAuto");
    if(fab){
      const t = {on:"Progress auto-saved", paused:"Auto-save paused: click to fix", error:"Auto-save trouble: click", off:"Turn on auto-save"}[autoState]
        || (dirty ? "Save a backup (not saved yet)" : "Progress backup");
      fab.classList.toggle("unsaved", autoState==="paused" || autoState==="error" || autoState==="off" || (autoState==="none" && dirty));
      fab.classList.toggle("ok", autoState==="on");
      fab.querySelector(".lbl-txt").textContent = t;
    }
    const st = document.getElementById("bkStatus");
    if(st) st.textContent = last ? "Last backup file saved: " + new Date(last).toLocaleString() + (dirty ? ". You have typed more since then, so save a new one." : ". Nothing new since then.") : "You have not saved a backup file yet.";
    const as = document.getElementById("autoStatus");
    if(as){
      const where = autoName ? " (" + autoName + ")" : "";
      as.textContent = {
        on: "Automatic saving is ON" + where + (lastAuto ? ". Last saved " + new Date(lastAuto).toLocaleTimeString() + "." : "."),
        paused: "Automatic saving is PAUSED. Your browser needs your permission again. Click Resume.",
        error: "The last automatic save did not work (the browser said: " + autoErr + "). Your work is still saved in this browser and the page keeps trying. Use Save my progress to a file below to be safe, or click Choose a save location.",
        off: "Automatic saving is OFF. Your work is saved only in this browser until you turn it on.",
        none: "Automatic saving needs Chrome or Edge on a computer. Use the manual backup below instead."
      }[autoState] || "";
      as.className = "bk-auto " + (autoState==="on" ? "ok" : "warn");
    }
    renderStatusBar();
    const q = id => document.getElementById(id);
    if(q("autoOn")) q("autoOn").hidden = !(autoState==="off" || autoState==="error");
    if(q("autoResume")) q("autoResume").hidden = autoState!=="paused";
    if(q("autoOff")) q("autoOff").hidden = !(autoState==="on" || autoState==="paused" || autoState==="error");
  }
  function buildBackupUi(){
    fab = document.createElement("button"); fab.type="button"; fab.className="bk-fab";
    fab.innerHTML = '<span class="lbl-txt"></span>'; fab.setAttribute("aria-haspopup","dialog");
    panel = document.createElement("div"); panel.className="bk-panel"; panel.hidden = true; panel.setAttribute("role","dialog"); panel.setAttribute("aria-label","Protect your work");
    panel.innerHTML = '<h3>Protect your work</h3>' +
      '<p>What you type is kept <b>in this browser on this computer</b>. If you switch computers or browsers, use a private window, or clear your browser data, it is gone, unless you save it to a file.</p>' +
      '<div id="autoBox"><h4>Automatic saving (recommended)</h4>' +
      '<p id="autoStatus" class="bk-auto"></p>' +
      '<p><button type="button" class="btn btn-red btn-sm" id="autoOn">Turn on automatic saving</button><button type="button" class="btn btn-red btn-sm" id="autoResume">Resume automatic saving</button> <button type="button" class="btn btn-ghost btn-sm" id="autoOff">Turn off</button></p>' +
      '<p class="hint">When you click <b>Turn on automatic saving</b>, a Save window opens. <b>Choose the Documents folder</b> (or another plain folder you will not delete) and <b>click Save</b>. Avoid folders that sync to OneDrive, iCloud or Google Drive, because syncing can interrupt saving. After that the file <code>acct4420-progress.json</code> updates by itself whenever you type. Only you can see that file. If Chrome later asks for permission, choose <b>Allow on every visit</b> when you see it.</p></div>' +
      '<h4>Manual backup file</h4>' +
      '<p id="bkStatus" class="hint"></p>' +
      '<p><button type="button" class="btn btn-ghost btn-sm" id="bkSave">Save my progress to a file</button></p>' +
      '<h4>Get your work back</h4>' +
      '<p>On a new computer or browser, <b>open this course site, click the button below, and choose your backup file</b> (<code>acct4420-progress.json</code> or a file named <code>acct4420-progress-backup-(date).json</code>). If you use automatic saving on a computer that already has your file, you can also just turn it on and pick that same file.</p>' +
      '<p><label class="btn btn-ghost btn-sm" for="bkFile" style="cursor:pointer">Restore my progress from a file</label><input type="file" id="bkFile" accept=".json,application/json" hidden></p>' +
      '<p class="hint">One file covers every module. Your backup is not your submission: upload the Word file from the module page to Canvas.</p>' +
      '<p style="text-align:right;margin:0"><button type="button" class="btn btn-ghost btn-sm" id="bkClose">Close</button></p>';
    document.body.appendChild(panel); document.body.appendChild(fab);
    const show = on => { panel.hidden = !on; fab.setAttribute("aria-expanded", on?"true":"false"); if(on) refreshBackupUi(); };
    fab.addEventListener("click", ()=>{
      if(panel.hidden && autoState==="paused"){ resumeAuto(); }       // the click is the permission gesture
      show(panel.hidden);
    });
    panel.querySelector("#bkClose").addEventListener("click", ()=>{ show(false); fab.focus(); });
    panel.querySelector("#bkSave").addEventListener("click", saveBackup);
    panel.querySelector("#autoOn").addEventListener("click", enableAuto);
    panel.querySelector("#autoResume").addEventListener("click", resumeAuto);
    panel.querySelector("#autoOff").addEventListener("click", ()=>{ if(confirm("Turn off automatic saving? Your existing file stays where it is, but it will stop updating.")) disableAuto(); });
    panel.querySelector("#bkFile").addEventListener("change", e=>{ const f = e.target.files[0]; if(f) restoreBackup(f); e.target.value=""; });
    document.addEventListener("keydown", e=>{ if(e.key==="Escape" && !panel.hidden){ show(false); fab.focus(); } });
    window.openBackupPanel = ()=>show(true);
    refreshBackupUi();
    initAuto();
    // The course asks for Chrome or Edge on a computer; say so plainly on module pages in any other browser.
    const host = document.querySelector("main > .wrap");
    if(!FS_OK && host && document.querySelector(".step")){
      const n = document.createElement("div"); n.className = "bk-browser";
      // A phone or tablet is fine for watching and reading; the work itself happens on a computer.
      const phone = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      if(phone){
        n.className = "bk-browser bk-phone";
        n.setAttribute("role","note");
        n.innerHTML = "<b>You are on a phone or tablet.</b> Here you can <b>watch the video and read the page</b>. <b>Do the steps, build your Word file, and upload to Canvas on a computer</b> with Google Chrome or Microsoft Edge. Anything you click or type on this phone stays on this phone and will not show on your computer, so <b>start your steps on the computer</b>.";
      } else {
        n.setAttribute("role","alert");
        n.innerHTML = "<b>Please switch browsers.</b> This course requires <b>Google Chrome or Microsoft Edge on a computer</b>. Your browser cannot save your work automatically, so you could lose it. <b>Open this page in Chrome or Edge.</b>";
      }
      host.insertBefore(n, host.firstChild);
    }
  }
  // Nudge after a student finishes a step (the step counter or "done" flag advances).
  let nudgeTimer;
  window.progressChanged = function(k, v, old){
    scheduleAuto();
    refreshBackupUi();
    if(!/(^|\.)(max|done)$/.test(k)) return;
    if(old==null || (k.endsWith("max") ? !(Number(v) > Number(JSON.parse(old))) : v!==true)) return;   // not a first-visit default
    // Fallback: if the file auto-save is paused or in trouble, save a backup copy automatically (at most once every 2 minutes).
    if(autoState==="paused" || autoState==="error"){
      const lb = sysGet("lastBackup");
      if(!lb || Date.now() - new Date(lb).getTime() > 120000) saveBackup(true);
    }
    let b = document.getElementById("bkNudge");
    if(!b){
      b = document.createElement("div"); b.id="bkNudge"; b.className="bk-nudge"; b.setAttribute("role","status");
      b.innerHTML = '<span id="bkNudgeTxt"></span> <button type="button" class="btn btn-gold btn-sm" id="bkNudgeSave"></button> <button type="button" class="btn btn-ghost btn-sm" id="bkNudgeX" aria-label="Dismiss">Later</button>';
      document.body.appendChild(b);
      b.querySelector("#bkNudgeX").addEventListener("click", ()=>b.classList.remove("show"));
    }
    const auto = autoState==="off" || autoState==="paused" || autoState==="error";
    b.querySelector("#bkNudgeTxt").innerHTML = auto ? "<b>Step finished.</b> Turn on automatic saving so you cannot lose your work." : autoState==="on" ? "<b>Step finished.</b> Auto-save has you covered. For extra safety, download a backup copy too." : "<b>Step finished.</b> Save a backup so you cannot lose your work.";
    const btn = b.querySelector("#bkNudgeSave"); btn.textContent = auto ? "Turn on automatic saving" : "Download backup";
    btn.onclick = ()=>{ b.classList.remove("show"); if(auto) (autoState==="paused" ? resumeAuto() : enableAuto()); else saveBackup(); };
    b.classList.add("show"); clearTimeout(nudgeTimer); nudgeTimer = setTimeout(()=>b.classList.remove("show"), 30000);
  };
  window.addEventListener("beforeunload", e=>{
    if(autoState!=="on" && sysGet("dirty")==="1" && hasRealWork()){ e.preventDefault(); e.returnValue = ""; }
  });
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", buildBackupUi); else buildBackupUi();
})();


/* Accessibility helpers (added Dec 2026): dialogs, announcements, step headings, scroll boxes, labels.
   Everything here is idempotent and runs from one MutationObserver, so the module scripts need no changes. */
(function(){
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
  const vis = e => !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length);
  let userActed = false, hadModal = false, live = null, enhancing = false, queued = false;
  const pending = new Set();
  ["pointerdown","keydown"].forEach(t => document.addEventListener(t, ()=>{ userActed = true; }, true));

  /* ---- dialogs: keep focus inside, Esc closes, background inert, focus goes back afterwards ---- */
  const topModal = () => { const a = Array.from(document.querySelectorAll('[role=dialog][aria-modal=true]')).filter(vis); return a[a.length-1] || null; };
  const outside = [];
  document.addEventListener("focusin", e=>{ if(!e.target.closest || !e.target.closest('[role=dialog][aria-modal=true]')){ outside.push(e.target); if(outside.length > 8) outside.shift(); } });
  document.addEventListener("keydown", e=>{
    const m = topModal(); if(!m) return;
    if(e.key === "Escape"){ const d = m.querySelector('[data-dismiss]'); if(d){ e.preventDefault(); d.click(); } return; }
    if(e.key !== "Tab") return;
    const f = Array.from(m.querySelectorAll(FOCUSABLE)).filter(vis);
    if(!f.length){ e.preventDefault(); return; }
    const first = f[0], last = f[f.length-1], a = document.activeElement;
    if(!m.contains(a)){ e.preventDefault(); first.focus(); }
    else if(e.shiftKey && a === first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && a === last){ e.preventDefault(); first.focus(); }
  }, true);
  function syncModal(){
    const m = topModal();
    Array.from(document.body.children).forEach(c=>{
      if(/^(SCRIPT|STYLE|LINK)$/.test(c.tagName) || c.id === "sr-live" || (m && (c === m || c.contains(m)))) return;
      if(m){ if(!c.inert){ c.inert = true; c.setAttribute("data-a11y-inert",""); } }
      else if(c.hasAttribute("data-a11y-inert")){ c.inert = false; c.removeAttribute("data-a11y-inert"); }
    });
    if(m && !m.contains(document.activeElement)){ const f = Array.from(m.querySelectorAll(FOCUSABLE)).filter(vis)[0]; if(f) f.focus(); }
    if(!m && hadModal){
      // Most recent element that is still on the page (a temporary copy box may have been removed meanwhile).
      let t = null; for(let i = outside.length - 1; i >= 0 && !t; i--){ const c = outside[i]; if(c !== document.body && document.contains(c) && vis(c)) t = c; }
      if(!t){ t = document.querySelector("h1"); if(t) t.setAttribute("tabindex","-1"); }
      if(t) t.focus({preventScroll:true});
    }
    hadModal = !!m;
  }

  /* ---- announcements: quick-check feedback and toasts ---- */
  function announce(txt){
    if(!live){ live = document.createElement("div"); live.id = "sr-live"; live.className = "sr-only"; live.setAttribute("role","status"); live.setAttribute("aria-live","polite"); live.setAttribute("aria-atomic","true"); document.body.appendChild(live); }
    live.textContent = ""; setTimeout(()=>{ live.textContent = txt; }, 60);
  }
  let annTimer = null;
  function queueAnnounce(el){
    pending.add(el);
    clearTimeout(annTimer);
    annTimer = setTimeout(()=>{ const t = Array.from(pending).map(x=>(x.textContent||"").replace(/\s+/g," ").trim()).filter(Boolean); pending.clear(); if(t.length) announce(t.join(" ")); }, 80);
  }
  document.addEventListener("click", e=>{
    const c = e.target.closest && e.target.closest(".choice");
    if(c && c.parentElement) c.parentElement.querySelectorAll(".choice").forEach(x=>x.setAttribute("aria-pressed", x===c ? "true" : "false"));
  });

  /* ---- step headings, step dot names, scroll boxes, new-tab notice ---- */
  function enhance(){
    enhancing = true;
    document.querySelectorAll("#dots .dot").forEach(d=>{
      // Visible text stays "1 Brief"; hidden words add "Step" and the state so the name reads "Step 1 Brief (current step)".
      let pre = d.querySelector("[data-a11y-pre]"), st = d.querySelector("[data-a11y-state]");
      if(!pre){ pre = document.createElement("span"); pre.className = "sr-only"; pre.setAttribute("data-a11y-pre",""); pre.textContent = "Step "; d.insertBefore(pre, d.firstChild); }
      if(!st){ st = document.createElement("span"); st.className = "sr-only"; st.setAttribute("data-a11y-state",""); d.appendChild(st); }
      const txt = d.getAttribute("aria-current")==="step" ? " (current step)" : d.disabled ? " (not available yet)" : d.classList.contains("done") ? " (done)" : "";
      if(st.textContent !== txt) st.textContent = txt;
    });
    document.querySelectorAll("table.t").forEach(t=>{
      if(!t.parentElement.classList.contains("tbl-wrap")){ const w = document.createElement("div"); w.className = "tbl-wrap"; t.parentNode.insertBefore(w, t); w.appendChild(t); }
    });
    const scrollable = (el, label)=>{
      if(!vis(el)) return;
      const over = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
      if(over && !el.hasAttribute("tabindex")){ el.setAttribute("tabindex","0"); el.setAttribute("role","region"); el.setAttribute("aria-label", label); el.setAttribute("data-a11y-scroll",""); }
      else if(!over && el.hasAttribute("data-a11y-scroll")){ el.removeAttribute("tabindex"); el.removeAttribute("role"); el.removeAttribute("aria-label"); el.removeAttribute("data-a11y-scroll"); }
    };
    const boxes = Array.from(document.querySelectorAll(".copybox"));
    boxes.forEach((b,i)=>{
      const sm = b.closest("details") && b.closest("details").querySelector("summary");
      scrollable(b, (sm ? sm.textContent.trim() + ": " : "") + "text that the Copy button copies, box " + (i+1) + " (use the arrow keys to scroll)");
    });
    const wraps = Array.from(document.querySelectorAll(".tbl-wrap"));
    wraps.forEach((w,i)=>scrollable(w, "Table " + (i+1) + " (use the arrow keys to scroll sideways)"));
    document.querySelectorAll('a[target="_blank"]').forEach(a=>{
      if(!/new tab/i.test(a.textContent) && !a.querySelector("[data-nt]")){ const s = document.createElement("span"); s.className = "sr-only"; s.setAttribute("data-nt",""); s.textContent = " (opens in a new tab)"; a.appendChild(s); }
    });
    // Speaker labels: a hidden colon so "Jordan" and the message do not run together for a screen reader.
    document.querySelectorAll(".jordan .bubble b.who, .cfo > b:first-child").forEach(w=>{
      if(!w.querySelector("[data-a11y-sep]")){ const s = document.createElement("span"); s.className = "sr-only"; s.setAttribute("data-a11y-sep",""); s.textContent = ": "; w.appendChild(s); }
    });
    // Repeated fields (ten "Category" lists, five "Why?" boxes, ...): when a step has several fields with the same label,
    // give each one a name that says which item it belongs to. The visible label text stays inside the name.
    const labelOf = e => { const l = (e.id && document.querySelector('label[for="' + e.id + '"]')) || e.closest("label"); return l ? l.textContent.replace(/\s+/g, " ").trim() : ""; };
    document.querySelectorAll(".step").forEach(st=>{
      const groups = new Map();
      st.querySelectorAll("input:not([type=hidden]),select,textarea").forEach(e=>{
        if(e.hasAttribute("aria-label") && !e.hasAttribute("data-a11y-name")) return;
        const n = labelOf(e); if(!n) return;
        if(!groups.has(n)) groups.set(n, []);
        groups.get(n).push(e);
      });
      groups.forEach((els, n)=>{
        els.forEach((e, i)=>{
          if(els.length < 2){ if(e.hasAttribute("data-a11y-name")){ e.removeAttribute("aria-label"); e.removeAttribute("data-a11y-name"); } return; }
          let ctx = "";
          const task = e.closest(".task"), num = task && task.querySelector(".n");
          if(num) ctx = (document.getElementById("tasks") ? "Task " : "Item ") + num.textContent.trim();
          if(!ctx){ const card = e.closest(".card"), h = card && card.querySelector("h3,h4"); if(h) ctx = h.textContent.replace(/\s+/g, " ").trim().slice(0, 60); }
          if(!ctx) ctx = "Item " + (i + 1) + " of " + els.length;
          const nm = ctx + ": " + n;
          if(e.getAttribute("aria-label") !== nm){ e.setAttribute("aria-label", nm); e.setAttribute("data-a11y-name", ""); }
        });
      });
    });
    syncModal();
    enhancing = false;
  }
  function schedule(){ if(queued) return; queued = true; requestAnimationFrame(()=>{ queued = false; enhance(); obs.takeRecords(); }); }
  const obs = new MutationObserver(recs=>{
    if(enhancing) return;
    let changed = false;
    recs.forEach(r=>{
      const t = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      if(!t || t.id === "sr-live" || (t.closest && t.closest("#sr-live"))) return;
      changed = true;
      const fb = t.closest && t.closest(".fb.show, .toast.show");
      if(fb) queueAnnounce(fb);
      if(r.type === "attributes" && r.attributeName === "class" && t.classList.contains("step") && t.classList.contains("active") && !/(^|\s)active(\s|$)/.test(r.oldValue || "") && userActed){
        const h = t.querySelector("h2"); if(h){ h.setAttribute("tabindex","-1"); h.focus({preventScroll:true}); }
      }
    });
    if(changed) schedule();
  });
  function start(){ obs.observe(document.body, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:["class","disabled","aria-current","open"], attributeOldValue:true}); enhance(); }
  window.addEventListener("resize", schedule);
  window.addEventListener("load", schedule);
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
