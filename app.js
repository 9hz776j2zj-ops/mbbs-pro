'use strict';
{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLORS=['#b03a2e','#1f6fb2','#8e1d99','#b86e00','#0e7f63','#4f46e5','#9a5b13','#b0185a','#0369a1','#6d3fd6','#3f7d20','#8a3412','#475569'];
const DEF_SUBJ=['Medicine','Surgery','Pediatrics','OBG','ENT','Ophthalmology','Orthopaedics','Community Medicine'];
const CATS=[{k:'case',n:'Case book'},{k:'std',n:'Standard book'},{k:'ind',n:'Indian book'},{k:'coach',n:'Coaching notes'},{k:'lect',n:'Lecture notes'},{k:'mine',n:'My notes'},{k:'other',n:'Other'}];
const CATC={case:'#2f6db3',std:'#3b2766',ind:'#b4511f',coach:'#0f6f8f',lect:'#7a5a00',mine:'#a3175a',other:'#555b66'};
const catName=k=>(CATS.find(c=>c.k===k)||CATS[CATS.length-1]).n;
const catRank=k=>{const i=CATS.findIndex(c=>c.k===k);return i<0?9:i};
let subjects=DEF_SUBJ.slice(),cur='Medicine',scopeAll=false,catFilter='all';
const lib=new Map(),marks=new Map(),tracker=new Map();
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const colorOf=s=>COLORS[Math.max(0,subjects.indexOf(s))%COLORS.length];
const fmtSize=b=>b>=1e9?(b/1e9).toFixed(2)+' GB':b>=1e6?(b/1e6).toFixed(1)+' MB':Math.max(1,Math.round(b/1e3))+' KB';
const tick=()=>new Promise(r=>setTimeout(r,0));
const CH=20; // pages per stored chunk
let prefs={copy:true,ocr:true,cat:'case',night:0,rate:1};
try{Object.assign(prefs,JSON.parse(localStorage.getItem('mbbs-pro-prefs')||'{}'))}catch(e){}
const savePrefs=()=>{try{localStorage.setItem('mbbs-pro-prefs',JSON.stringify(prefs))}catch(e){}};

/* ================= text helpers ================= */
const norm=s=>String(s).normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[’']s\b/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const stem=w=>{
  if(w.length>4&&w.endsWith('ies'))w=w.slice(0,-3)+'y';else if(w.length>3&&w.endsWith('s')&&!/(ss|us|is)$/.test(w))w=w.slice(0,-1);
  // British / American spellings: haemorrhage=hemorrhage, oedema=edema, tumour=tumor, -ise=-ize
  w=w.replace(/ae/g,'e').replace(/oe/g,'e');
  if(w.length>5&&w.endsWith('our'))w=w.slice(0,-3)+'or';
  return w.replace(/isation$/,'ization').replace(/ise$/,'ize').replace(/ised$/,'ized');
};
const toks=s=>{const n=norm(s);return n?n.split(' ').map(stem):[]};
const STOP=new Set('of to a an the and in with for on at by or vs its is are was were be been being what which who whom whose how why when where does do did that this these those than from into'.split(' '));
const SOFT=new Set('case cases approach patient chapter topic long short discussion clinical'.split(' '));
const AMBIG=new Set(['as','all','ms','pa','pv','pe','ra','dr','rd','cp','ie','ac','cd','uc','mr','ar','ca','cf','gb','hl','rs','dm','ns','hf','ent']);
const ABBR={mi:['myocardial infarction'],ihd:['ischemic heart disease','ischaemic heart disease'],cad:['coronary artery disease'],chf:['congestive heart failure'],ccf:['congestive cardiac failure','carotid cavernous fistula'],hf:['heart failure'],htn:['hypertension'],dm:['diabetes mellitus'],t2dm:['type 2 diabetes'],dka:['diabetic ketoacidosis'],ckd:['chronic kidney disease'],crf:['chronic renal failure'],aki:['acute kidney injury'],arf:['acute renal failure'],copd:['chronic obstructive pulmonary disease'],ards:['acute respiratory distress syndrome'],tb:['tuberculosis'],ptb:['pulmonary tuberculosis'],cvs:['cardiovascular system'],rs:['respiratory system'],cns:['central nervous system','nervous system'],git:['gastrointestinal','abdomen'],gi:['gastrointestinal'],pa:['per abdomen','abdominal examination'],pv:['per vaginal','per vaginum','vaginal examination'],ms:['mitral stenosis','multiple sclerosis'],mr:['mitral regurgitation'],as:['aortic stenosis'],ar:['aortic regurgitation'],vsd:['ventricular septal defect'],asd:['atrial septal defect'],pda:['patent ductus arteriosus'],tof:['tetralogy of fallot'],rhd:['rheumatic heart disease'],ie:['infective endocarditis'],cld:['chronic liver disease'],uti:['urinary tract infection'],aom:['acute otitis media'],csom:['chronic suppurative otitis media'],ome:['otitis media with effusion'],dns:['deviated nasal septum'],gerd:['gastroesophageal reflux','gastro oesophageal reflux'],ibd:['inflammatory bowel disease'],uc:['ulcerative colitis'],sle:['systemic lupus erythematosus'],ra:['rheumatoid arthritis'],itp:['immune thrombocytopenic purpura','idiopathic thrombocytopenic purpura'],dic:['disseminated intravascular coagulation'],ida:['iron deficiency anemia','iron deficiency anaemia'],cml:['chronic myeloid leukemia','chronic myeloid leukaemia'],all:['acute lymphoblastic leukemia','acute lymphoblastic leukaemia'],aml:['acute myeloid leukemia','acute myeloid leukaemia'],cll:['chronic lymphocytic leukemia'],nhl:['non hodgkin lymphoma'],bph:['benign prostatic hyperplasia','benign prostatic hypertrophy'],pph:['postpartum hemorrhage','postpartum haemorrhage'],aph:['antepartum hemorrhage','antepartum haemorrhage'],pih:['pregnancy induced hypertension'],gdm:['gestational diabetes'],lscs:['lower segment caesarean section','caesarean section','cesarean section'],iugr:['intrauterine growth restriction','fetal growth restriction'],fgr:['fetal growth restriction'],prom:['premature rupture of membranes'],pprom:['preterm premature rupture of membranes'],ctg:['cardiotocography'],hcc:['hepatocellular carcinoma'],pud:['peptic ulcer disease','peptic ulcer'],aaa:['abdominal aortic aneurysm'],dvt:['deep vein thrombosis'],pe:['pulmonary embolism'],poag:['primary open angle glaucoma'],pacg:['primary angle closure glaucoma'],dr:['diabetic retinopathy'],amd:['age related macular degeneration'],armd:['age related macular degeneration'],rd:['retinal detachment'],crao:['central retinal artery occlusion'],crvo:['central retinal vein occlusion'],sam:['severe acute malnutrition'],mam:['moderate acute malnutrition'],pem:['protein energy malnutrition'],ddh:['developmental dysplasia of hip'],ctev:['congenital talipes equinovarus','club foot'],cp:['cerebral palsy'],nec:['necrotizing enterocolitis','necrotising enterocolitis'],rds:['respiratory distress syndrome'],hie:['hypoxic ischemic encephalopathy','hypoxic ischaemic encephalopathy'],ntd:['neural tube defect'],ns:['nephrotic syndrome'],agn:['acute glomerulonephritis'],psgn:['post streptococcal glomerulonephritis'],gbs:['guillain barre syndrome'],cva:['cerebrovascular accident','stroke'],tia:['transient ischemic attack','transient ischaemic attack'],sah:['subarachnoid hemorrhage','subarachnoid haemorrhage'],ca:['carcinoma','cancer'],osa:['obstructive sleep apnea','obstructive sleep apnoea'],ent:['ear nose throat'],cf:['cystic fibrosis'],pcos:['polycystic ovary','polycystic ovarian syndrome'],pid:['pelvic inflammatory disease'],aub:['abnormal uterine bleeding'],ivf:['in vitro fertilization'],gb:['gallbladder','gall bladder'],cbd:['common bile duct'],hl:['hodgkin lymphoma','hearing loss'],ttn:['transient tachypnea of newborn']};
// groups of words that mean the same thing in a textbook
const EQUIV=[['most common','commonest','most frequent','most frequently'],['least common','rarest','least frequent'],['drug of choice','doc','treatment of choice'],['investigation of choice','ioc','gold standard','best investigation'],['earliest sign','first sign','earliest feature'],['x ray','xray','radiograph'],['usg','ultrasound','ultrasonography','sonography'],['ct','computed tomography'],['mri','magnetic resonance imaging'],['ecg','ekg','electrocardiogram','electrocardiography'],['eeg','electroencephalogram','electroencephalography'],['cxr','chest x ray','chest radiograph'],['lft','liver function test'],['rft','renal function test','kidney function test'],['cbc','complete blood count'],['bp','blood pressure'],['hb','hemoglobin'],['jvp','jugular venous pressure'],['b12','cobalamin'],['csf','cerebrospinal fluid'],['abg','arterial blood gas'],['ivc','inferior vena cava'],['svc','superior vena cava'],['etiology','causes','cause'],['clinical features','symptoms and signs','clinical presentation'],['management','treatment'],['differential diagnosis','differential diagnoses','differentials']];
const GROUPS=Object.entries(ABBR).map(([a,ex])=>[a,...ex]).concat(EQUIV);
const PHRASE=new Map();
GROUPS.forEach((g,gi)=>{for(const p of g){const k=toks(p).filter(t=>!STOP.has(t)).join(' ');if(k&&!PHRASE.has(k))PHRASE.set(k,gi)}});

function buildQuery(q){
  const rawWords=String(q).replace(/[’']s\b/gi,'').replace(/[^A-Za-z0-9]+/g,' ').trim().split(' ').filter(Boolean);
  const st=rawWords.map(w=>stem(norm(w))),slots=[],soft=[];
  const upper=w=>w.length>1&&w===w.toUpperCase()&&/[A-Z]/.test(w);
  for(let i=0;i<st.length;){
    let done=false;
    for(let k=Math.min(6,st.length-i);k>=1&&!done;k--){
      const part=st.slice(i,i+k);
      if(k===1&&STOP.has(part[0])&&!upper(rawWords[i]))continue;
      const ph=(k===1?part:part.filter(t=>!STOP.has(t))).join(' ');
      if(!ph||!PHRASE.has(ph))continue;
      const alts=[];
      for(const p of GROUPS[PHRASE.get(ph)]){const a=toks(p).filter(t=>!STOP.has(t));if(!a.length)continue;
        if(a.length===1&&AMBIG.has(a[0])&&!(k===1&&a[0]===ph&&upper(rawWords[i])))continue;
        if(!alts.some(x=>x.join(' ')===a.join(' ')))alts.push(a)}
      if(k>1&&!alts.some(a=>a.join(' ')===ph))alts.unshift(ph.split(' '));
      if(alts.length){slots.push({alts,label:rawWords.slice(i,i+k).join(' ')});i+=k;done=true}
    }
    if(done)continue;
    const t=st[i],w=rawWords[i];i++;
    if(!t||STOP.has(t))continue;
    if(SOFT.has(t)){soft.push(t);continue}
    slots.push({alts:[[t]],label:w});
  }
  if(!slots.length&&soft.length)soft.splice(0).forEach(t=>slots.push({alts:[[t]],label:t}));
  return finishQuery({slots,soft});
}
function finishQuery(Q){Q.phrase=Q.slots.map(s=>s.alts[0].join(' ')).join(' ');Q.words=[...new Set(Q.slots.flatMap(s=>s.alts.flat()))];return Q}


/* ================= PDF access (chunked, so huge files never load whole) ================= */
const pdfjs=window.pdfjsLib;
if(pdfjs)pdfjs.GlobalWorkerOptions.workerSrc='pdf.worker.min.js';
class BlobRange extends (pdfjs?pdfjs.PDFDataRangeTransport:class{}){
  constructor(blob){super(blob.size,null);this.blob=blob}
  requestDataRange(a,b){this.blob.slice(a,b).arrayBuffer().then(buf=>this.onDataRange(a,new Uint8Array(buf))).catch(e=>console.error(e))}
}
function openPdf(blob){
  if(blob.size<48*1024*1024)return blob.arrayBuffer().then(b=>pdfjs.getDocument({data:new Uint8Array(b),isEvalSupported:false}).promise);
  return pdfjs.getDocument({range:new BlobRange(blob),length:blob.size,rangeChunkSize:1<<20,disableAutoFetch:true,disableStream:true,isEvalSupported:false}).promise;
}

/* ================= OCR for scanned pages (runs on the device) ================= */
const hasSimd=(()=>{try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))}catch(e){return false}})();
let ocrWorker=null,ocrFailed=false;
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('Could not load '+src));document.head.appendChild(s)})}
async function getOcr(){
  if(ocrWorker)return ocrWorker;if(ocrFailed)return null;
  try{
    if(!window.Tesseract)await loadScript('tesseract.min.js');
    const base=new URL('./',location.href).href;
    ocrWorker=await Tesseract.createWorker('eng',1,{workerPath:base+'tess-worker.min.js',corePath:base+(hasSimd?'tesseract-core-simd-lstm.wasm.js':'tesseract-core-lstm.wasm.js'),langPath:base,gzip:true,workerBlobURL:false});
    return ocrWorker;
  }catch(e){console.error('OCR unavailable',e);ocrFailed=true;return null}
}
async function ocrPage(page){
  const w=await getOcr();if(!w)return null;
  const v1=page.getViewport({scale:1}),sc=Math.min(3,1800/Math.max(1,v1.width)),vp=page.getViewport({scale:sc});
  const c=document.createElement('canvas');c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);
  const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
  await page.render({canvasContext:ctx,viewport:vp}).promise;
  const{data}=await w.recognize(c,{},{blocks:true,text:false});
  c.width=c.height=0;
  const out=[];
  for(const b of data.blocks||[])for(const p of b.paragraphs||[])for(const l of p.lines||[]){
    const t=(l.text||'').replace(/\s+/g,' ').trim();if(!t||l.confidence<35)continue;
    const bb=l.bbox,h=(bb.y1-bb.y0)/sc;
    out.push({t,top:bb.y0/sc,y:bb.y1/sc,sz:h*0.8,x:bb.x0/sc});
  }
  return out;
}

/* ================= reading one page's text lines ================= */
async function textLines(page,vp){
  const tc=await page.getTextContent(),items=[],sx=Math.hypot(vp.transform[0],vp.transform[1]);
  for(const it of tc.items){if(!it.str||!it.str.trim())continue;const t=pdfjs.Util.transform(vp.transform,it.transform);const sz=Math.hypot(t[2],t[3])||it.height||10;items.push({s:it.str,x:t[4],y:t[5],sz,w:it.width*sx})}
  items.sort((a,b)=>a.y-b.y||a.x-b.x);
  const raw=[],lines=[];
  for(const it of items){let L=raw[raw.length-1];if(!L||Math.abs(it.y-L.y)>Math.max(2,Math.min(it.sz,L.sz0)*0.45)){L={y:it.y,sz0:it.sz,parts:[]};raw.push(L)}L.parts.push(it)}
  for(const L of raw){
    L.parts.sort((a,b)=>a.x-b.x);let seg=[],end=-1e9;const segs=[seg];
    for(const it of L.parts){if(seg.length&&it.x-end>Math.max(28,it.sz*2.2)){seg=[];segs.push(seg)}seg.push(it);end=it.x+it.w}
    for(const sg of segs){
      let s='',e=-1e9,best=0,sz=sg[0].sz;
      for(const it of sg){if(s&&it.x-e>it.sz*0.18&&!/\s$/.test(s))s+=' ';s+=it.s;e=it.x+it.w;if(it.s.length>best){best=it.s.length;sz=it.sz}}
      const t=s.replace(/\s+/g,' ').trim();if(t)lines.push({t,y:L.y,sz,x:sg[0].x,top:L.y-sz});
    }
  }
  const mid=vp.width/2,twoCol=lines.filter(l=>l.x>mid*0.98).length>lines.length*0.3&&lines.filter(l=>l.x<mid*0.6).length>lines.length*0.3;
  if(twoCol)lines.sort((a,b)=>((a.x>=mid*0.95)-(b.x>=mid*0.95))||a.y-b.y);
  return lines;
}

/* ================= storage on this device ================= */
let IDB=null,OPFS=null;
function idbOpen(){return new Promise((res,rej)=>{try{const r=indexedDB.open('mbbs-clinical-pro',1);r.onupgradeneeded=()=>{const d=r.result;for(const s of['meta','file','pages','heads','inv','kv','marks','topics'])if(!d.objectStoreNames.contains(s))d.createObjectStore(s)};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}})}
function tx(store,mode,fn){return new Promise((res,rej)=>{if(!IDB)return rej(new Error('Storage is not available'));try{const t=IDB.transaction(store,mode),req=fn(t.objectStore(store));t.oncomplete=()=>res(req&&req.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error||new Error('Saving failed. The device may be out of space.'))}catch(e){rej(e)}})}
async function opfsInit(){try{if(!navigator.storage||!navigator.storage.getDirectory||!('createWritable' in FileSystemFileHandle.prototype))return null;return await(await navigator.storage.getDirectory()).getDirectoryHandle('pro-pdfs',{create:true})}catch(e){return null}}
const mem={file:new Map()};
const saveMeta=rec=>{const{_p,...r}=rec;return tx('meta','readwrite',s=>s.put(r,rec.id))};
async function freeSpace(){try{const e=await navigator.storage.estimate();return e.quota?e.quota-e.usage:Infinity}catch(e){return Infinity}}
async function storeFile(id,file,onProg){
  if(OPFS){
    const fh=await OPFS.getFileHandle(id+'.pdf',{create:true}),w=await fh.createWritable();
    try{const C=16*1024*1024;for(let a=0;a<file.size;a+=C){await w.write(new Uint8Array(await file.slice(a,Math.min(file.size,a+C)).arrayBuffer()));onProg(Math.min(file.size,a+C),file.size)}await w.close()}
    catch(e){try{await w.abort()}catch(_){}try{await OPFS.removeEntry(id+'.pdf')}catch(_){}throw e}
    return 'opfs';
  }
  onProg(0,0);await tx('file','readwrite',s=>s.put(file,id));return 'idb';
}
async function storedFile(rec){
  if(mem.file.has(rec.id))return mem.file.get(rec.id);
  let f=null;
  if(rec.where==='opfs'&&OPFS)try{f=await(await OPFS.getFileHandle(rec.id+'.pdf')).getFile()}catch(e){}
  else if(rec.where==='idb')f=await tx('file','readonly',s=>s.get(rec.id));
  else if(rec.where==='cases')f=await casesFile(rec.id);
  else if(rec.where==='att')f=await attPdf(rec.att);
  if(f)mem.file.set(rec.id,f);return f;
}
// a PDF kept by the MBBS Cases app (same web address account): read it from there, never copy or delete it
async function casesFile(id){
  try{const d=await(await navigator.storage.getDirectory()).getDirectoryHandle('pdfs');return await(await d.getFileHandle(id+'.pdf')).getFile()}catch(e){}
  try{const db=await openOldDb();if(db){try{return(await oldGet(db,'file',s=>s.get(id)))||null}finally{db.close()}}}catch(e){}
  return null;
}
async function removeBook(id){
  const rec=lib.get(id);if(!rec)return;lib.delete(id);mem.file.delete(id);bookCache.delete(id);
  for(const k of[...chunkCache.keys()])if(k.startsWith(id+':'))chunkCache.delete(k);
  if(docCache.has(id)){docCache.get(id).destroy();docCache.delete(id)}
  const range=IDBKeyRange.bound(id+':',id+':￿');
  try{await tx('pages','readwrite',s=>s.delete(range))}catch(e){}
  for(const s of['meta','file','heads','inv'])try{await tx(s,'readwrite',o=>o.delete(id))}catch(e){}
  if(OPFS)try{await OPFS.removeEntry(id+'.pdf')}catch(e){}
  if(panes.some(p=>p.rec&&p.rec.id===id))closeReader();
  inkDrop(id);
  for(const m of[...marks.values()])if(m.bid===id){marks.delete(m.id);tx('marks','readwrite',o=>o.delete(m.id)).catch(()=>{})}
  render();setStatus();runSearch();
}
const saveSubjects=()=>tx('kv','readwrite',s=>s.put(subjects,'subjects')).catch(()=>{});

/* ================= indexing: page by page, saved as it goes, so it can resume ================= */
async function indexPages(rec,doc,onProg){
  const n=rec.pages;let chunk=Math.floor((rec.next-1)/CH),buf=[];
  if((rec.next-1)%CH){buf=((await tx('pages','readonly',s=>s.get(rec.id+':'+chunk)))||[]).slice(0,(rec.next-1)%CH)}
  for(let p=rec.next;p<=n;p++){
    let pr={w:595,h:842,ln:[],o:0};
    try{
      const page=await doc.getPage(p),vp=page.getViewport({scale:1});pr.w=Math.round(vp.width);pr.h=Math.round(vp.height);
      let lines=await textLines(page,vp);
      if(rec.ocr&&lines.reduce((a,l)=>a+l.t.length,0)<40){onProg(p,n,true);const ol=await ocrPage(page);if(ol&&ol.length){lines=ol;pr.o=1}}
      pr.ln=lines.map(L=>[Math.max(0,Math.round(L.top)),L.t,Math.round(L.x),Math.round(L.sz*10),(L.y<vp.height*0.09||L.top>vp.height*0.91)?1:0]);
      page.cleanup();
    }catch(e){console.warn('page',p,e)}
    buf.push(pr);
    if(buf.length===CH||p===n){const k=rec.id+':'+chunk,v=buf;await tx('pages','readwrite',s=>s.put(v,k));rec.next=p+1;await saveMeta(rec);buf=[];chunk++}
    onProg(p,n,false);
    if(p%3===0)await tick();
  }
}
const noiseKey=t=>norm(t).replace(/\d+/g,'#');
async function finalize(rec,doc){
  const n=rec.pages,pages=[];
  for(let c=0;c*CH<n;c++){const arr=(await tx('pages','readonly',s=>s.get(rec.id+':'+c)))||[];for(const pg of arr)pages.push(pg)}
  while(pages.length<n)pages.push({w:595,h:842,ln:[],o:0});
  const hist=new Map(),marg=new Map();let empty=0,ocrd=0;
  for(const pg of pages){if(!pg.ln.length)empty++;if(pg.o)ocrd++;
    for(const l of pg.ln){const k=Math.round(l[3]/5)/2;hist.set(k,(hist.get(k)||0)+l[1].length);if(l[4]){const m=noiseKey(l[1]);if(m)marg.set(m,(marg.get(m)||0)+1)}}}
  let body=10,bc=-1;for(const[k,v]of hist)if(v>bc){bc=v;body=k}
  const noise=new Set([...marg].filter(([,c])=>c>=3).map(([k])=>k));
  const isNoise=l=>l[4]===1&&noise.has(noiseKey(l[1]));
  const heads=[],toc=new Uint8Array(n),W=[],H=[],inv=new Map();
  for(let i=0;i<n;i++){
    const pg=pages[i],L=pg.ln;W.push(pg.w);H.push(pg.h);
    let tl=0;for(const l of L)if(/(\.{3,}|\s\d{1,4})$/.test(l[1]))tl++;
    if(L.length>=5&&tl/L.length>0.4){toc[i]=1;continue}
    const s=new Set();
    for(let j=0;j<L.length;j++){if(isNoise(L[j]))continue;for(const t of toks(L[j][1]))s.add(t);if(j+1<L.length&&/[a-z]-$/i.test(L[j][1]))for(const t of toks(L[j][1].replace(/-$/,'')+L[j+1][1]))s.add(t)}
    for(const t of s){let a=inv.get(t);if(!a)inv.set(t,a=[]);a.push(i)}
    let prev=null;
    for(const l of L){
      if(isNoise(l)){prev=null;continue}
      const t=l[1],sz=l[3]/10,top=l[0],letters=(t.match(/[A-Za-z]/g)||[]).length,words=t.split(' ').length;
      if(letters<3||t.length>110||words>16||letters<t.length*0.45){prev=null;continue}
      const r=sz/body;let hr=0;
      if(r>=1.12)hr=r;else if(r>=0.9&&words<=9&&letters>=4&&(t.match(/[A-Z]/g)||[]).length>=letters*0.85)hr=1.05;
      if(!hr){prev=null;continue}
      if(prev&&Math.abs(prev.sz-sz)<0.6&&top-prev.bottom<sz*1.1&&top>prev.bottom-2&&prev.h.t.split(' ').length+words<=20){prev.h.t=(prev.h.t.endsWith('-')?prev.h.t.slice(0,-1):prev.h.t+' ')+t;prev.bottom=top+sz;prev.h.hg=prev.bottom-prev.h.y;continue}
      const h={t,p:i+1,y:top,r:Math.round(hr*100)/100,src:0,hg:Math.round(sz*1.25)};if(pg.o)h.o=1;heads.push(h);prev={h,sz,bottom:top+sz};
    }
  }
  const outline=[];
  try{
    const ol=await doc.getOutline();
    const walk=async(arr,d,par)=>{for(const o of arr||[]){if(outline.length>8000)return;let p=0,y=0;
      try{let dest=o.dest;if(typeof dest==='string')dest=await doc.getDestination(dest);if(Array.isArray(dest)){p=(typeof dest[0]==='number'?dest[0]:await doc.getPageIndex(dest[0]))+1;if(dest[1]&&dest[1].name==='XYZ'&&dest[3]!=null)y=Math.max(0,Math.round(H[p-1]-dest[3]))}}catch(e){}
      const t=(o.title||'').replace(/\s+/g,' ').trim();if(p&&t)outline.push({t,p,y,r:1.5-Math.min(d,3)*0.1,src:1,ctx:par||'',d,hg:24});
      if(o.items&&o.items.length)await walk(o.items,d+1,t)}};
    await walk(ol,0,'');
  }catch(e){}
  const stack=[],ob=outline.slice().sort((a,b)=>a.p-b.p||a.y-b.y);let oi=0,chap='';
  for(const h of heads){
    while(oi<ob.length&&(ob[oi].p<h.p||(ob[oi].p===h.p&&ob[oi].y<=h.y+4))){if(ob[oi].d<=1)chap=ob[oi].t;oi++}
    while(stack.length&&stack[stack.length-1].r<=h.r+(h.o?0.2:0.04))stack.pop();
    const par=stack.length?stack[stack.length-1].t:'';
    h.ctx=[par,chap&&chap!==par&&chap!==h.t?chap:''].filter(Boolean).join(' · ');
    stack.push(h);
  }
  const terms=[...inv.keys()],off=new Uint32Array(terms.length+1);let tot=0;
  terms.forEach((t,i)=>{off[i]=tot;tot+=inv.get(t).length});off[terms.length]=tot;
  const post=new Uint32Array(tot);terms.forEach((t,i)=>post.set(inv.get(t),off[i]));
  await tx('heads','readwrite',s=>s.put({n,w:W,h:H,body,heads:heads.concat(outline.map(({d,...o})=>o)),toc,noise:[...noise]},rec.id));
  await tx('inv','readwrite',s=>s.put({terms,off,post},rec.id));
  rec.scanned=empty>n*0.5;rec.ocrPages=ocrd;rec.status='ready';delete rec.err;await saveMeta(rec);
}

/* ================= loading a book's index for searching ================= */
const bookCache=new Map(),chunkCache=new Map();
async function loadBook(rec){
  let B=bookCache.get(rec.id);if(B){bookCache.delete(rec.id);bookCache.set(rec.id,B);return B}
  const hd=await tx('heads','readonly',s=>s.get(rec.id)),iv=await tx('inv','readonly',s=>s.get(rec.id));if(!hd||!iv)return null;
  for(const h of hd.heads){const tk=toks(h.t);h.H=new Set(tk);h.C=new Set(toks(h.ctx||''));h.sn=' '+tk.join(' ')+' ';h.nw=tk.filter(t=>!STOP.has(t)).length||1}
  const map=new Map();iv.terms.forEach((t,i)=>map.set(t,i));
  B={rec,hd,map,terms:iv.terms,off:iv.off,post:iv.post,noise:new Set(hd.noise)};
  bookCache.set(rec.id,B);while(bookCache.size>18)bookCache.delete(bookCache.keys().next().value);
  return B;
}
const postings=(B,t)=>{const i=B.map.get(t);return i==null?null:B.post.subarray(B.off[i],B.off[i+1])};
async function getPageRec(rec,i){
  const k=rec.id+':'+Math.floor(i/CH);let c=chunkCache.get(k);
  if(!c){c=(await tx('pages','readonly',s=>s.get(k)))||[];chunkCache.set(k,c);while(chunkCache.size>240)chunkCache.delete(chunkCache.keys().next().value)}
  return c[i%CH];
}

/* ================= search ================= */
function scoreHead(h,Q){
  let tot=0,inHead=0,used=0;
  for(const s of Q.slots){let b=0,len=0;for(const a of s.alts){if(a.every(t=>h.H.has(t))){b=1;len=a.length;break}if(a.every(t=>h.H.has(t)||h.C.has(t)))b=Math.max(b,0.6)}
    if(!b)return 0;tot+=b;if(b===1){inHead++;used+=len}}
  if(!inHead)return 0;
  let sc=60*tot/Q.slots.length;
  if(Q.phrase&&h.sn.includes(' '+Q.phrase+' '))sc+=25;
  sc+=20*Math.min(1,used/h.nw);
  sc+=Math.min(14,Math.max(0,(h.r-1)*28));
  if(h.src)sc+=10;
  if(h.nw>12)sc-=20;
  for(const t of Q.soft)if(h.H.has(t)||h.C.has(t))sc+=4;
  return sc;
}
const has=(str,a)=>a.every(t=>str.includes(' '+t+' '));
const slotIn=(str,s)=>s.alts.some(a=>has(str,a));
function slotPages(B,s){
  const out=new Set();
  for(const a of s.alts){let cur=null;for(const t of a){const p=postings(B,t);if(!p){cur=[];break}if(!cur)cur=Array.from(p);else{const ps=new Set(p);cur=cur.filter(x=>ps.has(x))}if(!cur.length)break}if(cur)for(const x of cur)out.add(x)}
  return out;
}
function joinedText(L,a,b){let s='';for(let j=a;j<=b;j++){const t=L[j][1];s+=(j<b&&/[a-z]-$/i.test(t))?t.slice(0,-1):t+' '}return s}
// Finds the lines where the words of a fact sit together (one sentence, about 3 lines),
// weighting rare words above common ones, best pages first.
async function lineSearch(B,Q,heads){
  const N=Math.max(1,B.hd.n),sl=Q.slots.map(s=>{const pages=slotPages(B,s);return{s,pages,w:Math.log(1+N/(1+pages.size))}});
  const present=sl.filter(x=>x.pages.size);if(!present.length)return[];
  const totalW=sl.reduce((a,x)=>a+(x.pages.size?x.w:Math.log(1+N)),0);
  const anchor=present.reduce((a,b)=>b.w>a.w?b:a),multi=Q.slots.length>1;
  const ps=new Map();for(const x of present)for(const p of x.pages)ps.set(p,(ps.get(p)||0)+x.w);
  const cand=[...anchor.pages].sort((a,b)=>ps.get(b)-ps.get(a)||a-b).slice(0,160).sort((a,b)=>a-b);
  const isNoise=l=>l[4]===1&&B.noise.has(noiseKey(l[1]));
  const hits=[];
  for(const i of cand){
    if(B.hd.toc[i])continue;
    const pg=await getPageRec(B.rec,i);if(!pg)continue;
    const L=pg.ln,S=pg._S||(pg._S=L.map(l=>' '+toks(l[1]).join(' ')+' '));let last=null;
    for(let j=0;j<L.length;j++){
      if(isNoise(L[j]))continue;
      let isA=slotIn(S[j],anchor.s);
      if(!isA&&j+1<L.length&&/[a-z]-$/i.test(L[j][1]))isA=slotIn(' '+toks(joinedText(L,j,j+1)).join(' ')+' ',anchor.s);
      if(!isA)continue;
      const a=Math.max(0,j-1),b=Math.min(L.length-1,j+1),W=' '+toks(joinedText(L,a,b)).join(' ')+' ';
      let mw=0;const miss=[];for(const x of sl){if(x.pages.size&&slotIn(W,x.s))mw+=x.w;else miss.push(x.s.label)}
      const cov=mw/totalW,exact=!miss.length;
      if(!exact&&(!multi||cov<0.55||Q.slots.length-miss.length<2))continue;
      let f=-1,l=-1;for(let k=a;k<=b;k++){if(Q.slots.some(s=>s.alts.some(al=>al.some(t=>S[k].includes(' '+t+' '))))){if(f<0)f=k;l=k}}
      if(f<0)f=l=j;
      let sc=cov*100;if(multi&&Q.phrase&&W.includes(' '+Q.phrase+' '))sc+=20;
      if(Q.slots.every(s=>slotIn(S[j],s)))sc+=10;
      sc-=(l-f)*2;
      const y=L[f][0];
      if(l===f&&heads.some(h=>h.p===i+1&&Math.abs(h.y-y)<14))continue;
      const hit={B,p:i+1,y,hg:Math.max(12,L[l][0]+L[l][3]/10*1.3-y),sc,exact,miss,f,l,o:pg.o,text:joinedText(L,f,Math.min(L.length-1,Math.max(l,f+1))).trim()};
      if(last&&hit.f<=last.l+1){if(hit.sc>last.sc){hits[hits.indexOf(last)]=hit;last=hit}continue}
      hits.push(hit);last=hit;
    }
  }
  hits.sort((a,b)=>b.sc-a.sc||a.p-b.p);
  return hits.filter(h=>h.exact).slice(0,60).concat(hits.filter(h=>!h.exact).slice(0,12));
}
async function searchBook(B,Q){
  const hs=[];
  for(const h of B.hd.heads){const s=scoreHead(h,Q);if(s>=58)hs.push({h,s})}
  hs.sort((a,b)=>b.s-a.s||a.h.p-b.h.p);
  const heads=[];for(const x of hs){if(heads.some(o=>o.h.p===x.h.p&&Math.abs(o.h.y-x.h.y)<60))continue;heads.push(x);if(heads.length>=5)break}
  const lines=await lineSearch(B,Q,heads.map(x=>x.h));
  return{heads:heads.map(x=>({B,h:x.h,s:x.s})),lines};
}
function editDist(a,b,max){if(Math.abs(a.length-b.length)>max)return max+1;let prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const cur=[i];let mn=i;for(let j=1;j<=b.length;j++){cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));if(cur[j]<mn)mn=cur[j]}if(mn>max)return max+1;prev=cur}return prev[b.length]}
function fixSpelling(Q,Bs){
  const fixes=[];
  for(const s of Q.slots){
    if(s.alts.some(a=>a.every(t=>Bs.some(B=>B.map.has(t)))))continue;
    if(s.alts.length!==1||s.alts[0].length!==1)continue;
    const t=s.alts[0][0];if(t.length<5||/\d/.test(t))continue;
    const max=t.length>=8?2:1;let best=null,bd=max+1,bf=0;
    for(const B of Bs.slice(0,40))for(let i=0;i<B.terms.length;i++){const w=B.terms[i];if(w[0]!==t[0]&&w[1]!==t[1])continue;if(Math.abs(w.length-t.length)>max)continue;const d=editDist(t,w,max);if(d>max)continue;const f=B.off[i+1]-B.off[i];if(d<bd||(d===bd&&f>bf)){best=w;bd=d;bf=f}}
    if(best){s.alts.push([best]);fixes.push(best)}
  }
  if(fixes.length)finishQuery(Q);
  return fixes;
}

/* ================= adding books: a queue that copies, reads and indexes one PDF at a time ================= */
const jobs=[];let running=false,wl=null;
async function wake(on){try{if(on&&'wakeLock' in navigator&&!wl){wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>{wl=null})}else if(!on&&wl){await wl.release();wl=null}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&running)wake(true)});
function addFiles(files){
  for(const f of files){
    if(!/\.pdf$/i.test(f.name)&&f.type!=='application/pdf')continue;
    jobs.push({kind:'new',file:f,subject:cur,cat:'case',copy:prefs.copy,ocr:prefs.ocr,id:'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),stage:'Waiting',done:0,total:0});
  }
  render();runJobs();
}
async function runJobs(){
  if(running)return;running=true;wake(true);
  if(navigator.storage&&navigator.storage.persist)try{await navigator.storage.persist()}catch(e){}
  while(jobs.length){const j=jobs[0];try{await doJob(j)}catch(e){console.error(e);j.err=errText(e);if(j.rec){j.rec.status='paused';j.rec.err=j.err;try{await saveMeta(j.rec)}catch(_){}}}
    if(!j.err)jobs.shift();else{jobs.shift();if(!j.rec)failed.push(j)}render();setStatus()}
  running=false;wake(false);
  if(ocrWorker){try{await ocrWorker.terminate()}catch(e){}ocrWorker=null}
}
const failed=[];
const errText=e=>(e&&e.name==='PasswordException')?'This PDF is password protected. Remove the password and add it again.':(e&&e.name==='QuotaExceededError')?'The device ran out of space while saving this PDF.':(e&&e.message)||'Could not read this PDF.';
function prog(j,stage,done,total,unit){j.stage=stage;j.done=done;j.total=total;j.unit=unit;paintJob(j)}
async function doJob(j){
  let rec=j.rec,file=j.file;
  if(j.kind==='new'){
    const free=await freeSpace();let where='link',note='';
    if(j.copy){if(free<j.file.size*1.1+200e6){note='There was not enough space to keep a copy, so only the search index was saved.'}else{prog(j,'Copying into the app',0,j.file.size,'bytes');where=await storeFile(j.id,j.file,(d,t)=>prog(j,'Copying into the app',d,t,'bytes'))}}
    rec={id:j.id,name:j.file.name.replace(/\.pdf$/i,''),fname:j.file.name,subject:j.subject,cat:j.cat,size:j.file.size,added:Date.now(),where,ocr:j.ocr,status:'indexing',next:1,pages:0};
    if(note)rec.note=note;
    if(j.nf){rec.nf=true;rec.box=j.box||'lect';rec.folder=j.folder||''}
    if(where==='link')mem.file.set(rec.id,j.file);else file=await storedFile(rec);
    j.rec=rec;lib.set(rec.id,rec);await saveMeta(rec);render();
    if(j.openNow){j.openNow=false;if($('#nfPanel').classList.contains('open')){nfReopen=true;closeNf()}openBook(rec,{p:1,y:0})}
  }
  if(!file)file=await storedFile(rec)||mem.file.get(rec.id);
  if(!file)throw new Error('Choose the PDF file again to continue.');
  prog(j,'Opening',0,0,'pages');
  const doc=await openPdf(file);
  try{
    rec.pages=doc.numPages;rec.status='indexing';delete rec.err;await saveMeta(rec);
    if(rec.next<=rec.pages)await indexPages(rec,doc,(d,t,ocr)=>prog(j,ocr?'Reading scanned page (OCR)':'Reading',d,t,'pages'));
    prog(j,'Building the search index',rec.pages,rec.pages,'pages');await tick();
    await finalize(rec,doc);
  }finally{doc.destroy()}
  bookCache.delete(rec.id);
  if($('#q').value.trim())runSearch();
}
function paintJob(j){
  const el=document.getElementById('job-'+j.id);if(!el)return;
  el.querySelector('span').textContent=j.unit==='bytes'?(j.total?`${j.stage}: ${fmtSize(j.done)} of ${fmtSize(j.total)}`:`${j.stage}…`):j.total?`${j.stage}: page ${j.done} of ${j.total}`:`${j.stage}…`;
  el.querySelector('.bar>div').style.width=(j.total?100*j.done/j.total:2)+'%';
}

/* ================= moving books from the first version of this app ================= */
let oldAvail=null,importing=false;
function openOldDb(){return new Promise(res=>{try{let up=false;const r=indexedDB.open('mbbs-cases-app');r.onupgradeneeded=()=>{up=true;try{r.transaction.abort()}catch(_){}};r.onsuccess=()=>{if(up){r.result.close();res(null)}else res(r.result)};r.onerror=()=>res(null)}catch(e){res(null)}})}
const oldGet=(db,st,fn)=>new Promise((res,rej)=>{try{const t=db.transaction(st,'readonly'),q=fn(t.objectStore(st));t.oncomplete=()=>res(q.result);t.onerror=()=>rej(t.error)}catch(e){rej(e)}});
async function scanOld(){
  oldAvail=null;const db=await openOldDb();if(!db)return;
  try{if(db.objectStoreNames.contains('meta')){const recs=((await oldGet(db,'meta',s=>s.getAll()))||[]).filter(r=>!lib.has(r.id));if(recs.length)oldAvail={n:recs.length,size:recs.reduce((a,r)=>a+(r.size||0),0)}}}catch(e){}
  db.close();
}
async function importFromCases(mode){
  if(importing)return;importing=true;const db=await openOldDb();if(!db){importing=false;return}
  let n=0,linked=0;
  try{
    const recs=((await oldGet(db,'meta',s=>s.getAll()))||[]).filter(r=>!lib.has(r.id));
    try{const subs=await oldGet(db,'kv',s=>s.get('subjects'));if(Array.isArray(subs))for(const x of subs)if(!subjects.includes(x))subjects.push(x);await saveSubjects()}catch(e){}
    let oldDir=null;try{oldDir=await(await navigator.storage.getDirectory()).getDirectoryHandle('pdfs')}catch(e){}
    for(const r of recs){
      const msg=t=>{const el=$('#impMsg');if(el)el.textContent=`${mode==='share'?'Adding':'Copying'} ${n+1} of ${recs.length}: ${r.name}${t?' · '+t:''}`};msg('');
      try{
        const ix=await oldGet(db,'idx',s=>s.get(r.id));if(!ix||!ix.ln)continue;
        let file=null;
        if(r.where==='opfs'&&oldDir)try{file=await(await oldDir.getFileHandle(r.id+'.pdf')).getFile()}catch(e){}
        if(!file)try{file=await oldGet(db,'file',s=>s.get(r.id))}catch(e){}
        let where='link';
        if(mode==='share'){if(file)where='cases';else linked++}
        else if(file&&(await freeSpace())>file.size*1.1+200e6){where=await storeFile(r.id,file,(d,t)=>msg(`${fmtSize(d)} of ${fmtSize(t)}`))}else linked++;
        if(where==='link'&&file)mem.file.set(r.id,file);
        await importOld(r,ix,where);n++;render();
      }catch(e){console.warn('Could not copy',r.name,e)}
    }
  }finally{db.close();importing=false}
  await scanOld();render();setStatus();
  dialog(`<h2>${n} book${n===1?'':'s'} ${mode==='share'?'added':'copied'}</h2><p>${n?(mode==='share'?'They are ready to search in Clinical Pro, using the same PDFs as MBBS Cases, so no extra space is used. Keep them in MBBS Cases: if you remove a book there, Clinical Pro will ask you to choose that PDF again.':'They are ready to search in Clinical Pro. Your MBBS Cases app is not changed.'):'Nothing was copied.'}${linked?` ${linked} were saved as index only because there was not enough space; choose those PDFs again when you open them.`:''}</p><div class="row"><button class="btn" data-ok>OK</button></div>`,()=>{});
}
async function importOld(r,ix,where){
  const n=ix.n,body=ix.body||10,sz=Math.round(body*10),pages=[];
  for(let i=0;i<n;i++)pages.push({w:ix.w[i]||595,h:ix.h[i]||842,ln:(ix.ln[i]||[]).map(l=>[l[0],l[1],l[2],sz,0]),o:0});
  for(let c=0;c*CH<n;c++){const part=pages.slice(c*CH,(c+1)*CH);await tx('pages','readwrite',s=>s.put(part,r.id+':'+c))}
  const toc=Uint8Array.from(ix.toc||[]),inv=new Map();
  for(let i=0;i<n;i++){
    if(toc[i])continue;const L=pages[i].ln,set=new Set();
    for(let j=0;j<L.length;j++){for(const t of toks(L[j][1]))set.add(t);if(j+1<L.length&&/[a-z]-$/i.test(L[j][1]))for(const t of toks(L[j][1].replace(/-$/,'')+L[j+1][1]))set.add(t)}
    for(const t of set){let a=inv.get(t);if(!a)inv.set(t,a=[]);a.push(i)}
  }
  const terms=[...inv.keys()],off=new Uint32Array(terms.length+1);let tot=0;
  terms.forEach((t,i)=>{off[i]=tot;tot+=inv.get(t).length});off[terms.length]=tot;
  const post=new Uint32Array(tot);terms.forEach((t,i)=>post.set(inv.get(t),off[i]));
  const heads=(ix.heads||[]).map(h=>Object.assign({},h,{hg:Math.round(body*(h.r||1)*1.25)}));
  await tx('heads','readwrite',s=>s.put({n,w:ix.w,h:ix.h,body,heads,toc,noise:[]},r.id));
  await tx('inv','readwrite',s=>s.put({terms,off,post},r.id));
  const rec={id:r.id,name:r.name,fname:r.name+'.pdf',subject:r.subject||'Medicine',cat:'case',size:r.size||0,added:r.added||Date.now(),where,ocr:true,status:'ready',next:n+1,pages:n,scanned:!!r.scanned,ocrPages:r.ocrPages||0};
  await saveMeta(rec);lib.set(rec.id,rec);if(!subjects.includes(rec.subject))subjects.push(rec.subject);
}
let clin={skills:{},pf:{},my:[],vids:{},ovr:{}};
const saveClin=()=>tx('kv','readwrite',s=>s.put(clin,'clin')).catch(()=>{});

/* ================= start-up ================= */
async function init(){
  try{IDB=await idbOpen()}catch(e){IDB=null}
  OPFS=await opfsInit();
  if(IDB){
    try{const s=await tx('kv','readonly',o=>o.get('subjects'));if(Array.isArray(s)&&s.length)subjects=s}catch(e){}
    try{for(const r of(await tx('meta','readonly',s=>s.getAll()))||[]){lib.set(r.id,r);if(!subjects.includes(r.subject))subjects.push(r.subject)}}catch(e){}
    try{for(const m of(await tx('marks','readonly',s=>s.getAll()))||[])marks.set(m.id,m)}catch(e){}
    try{for(const t of(await tx('topics','readonly',s=>s.getAll()))||[])tracker.set(t.id,t)}catch(e){}
  }
  try{await scanOld()}catch(e){}
  try{const n=await tx('kv','readonly',o=>o.get('notes'));if(n&&Array.isArray(n.folders))notes=Object.assign({folders:[],files:[]},n)}catch(e){}
  try{const u=await tx('kv','readonly',o=>o.get('ui'));if(u)ui=Object.assign({boxes:[],order:null},u)}catch(e){}
  try{const a=await tx('kv','readonly',o=>o.get('att'));if(a&&typeof a==='object')att=a}catch(e){}
  try{const y=await tx('kv','readonly',o=>o.get('ytl'));if(Array.isArray(y))ytl=y}catch(e){}
  try{const r=await tx('kv','readonly',o=>o.get('recent'));if(Array.isArray(r))recent=r}catch(e){}
  try{const r=await tx('kv','readonly',o=>o.get('inklb'));if(Array.isArray(r))inkLb=r}catch(e){}
  setTimeout(()=>recRecover().catch(()=>{}),1500);
  try{const c=await tx('kv','readonly',o=>o.get('clin'));if(c)clin=Object.assign({skills:{},pf:{},my:[],vids:{},ovr:{}},c)}catch(e){}
  if(!subjects.includes(cur))cur=subjects[0]||'Medicine';
  renderTools();render();setStatus();
  // carry on with books whose reading was interrupted
  for(const r of lib.values())if(r.status==='indexing'&&r.where!=='link'){jobs.push({kind:'resume',rec:r,id:r.id,stage:'Waiting',done:0,total:0})}
  if(jobs.length)runJobs();
  if('serviceWorker'in navigator&&location.protocol==='https:'){const had=!!navigator.serviceWorker.controller;navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')r.update().catch(()=>{})})}).catch(()=>{});let done=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had||done)return;done=true;if(!jobs.length&&!importing&&!recSt)toast('App updated. Reloading…'),setTimeout(()=>location.reload(),900)})}
}
async function setStatus(){
  const all=[...lib.values()],n=all.length,sz=all.reduce((a,r)=>a+(r.size||0),0);let extra='';
  try{const e=await navigator.storage.estimate();extra=` · app storage ${fmtSize(e.usage||0)} used, about ${fmtSize(Math.max(0,(e.quota||0)-(e.usage||0)))} free`}catch(e){}
  $('#status').textContent=(n?`${n} PDF${n>1?'s':''} (${fmtSize(sz)})${extra}`:'Your library is empty. Pick a subject below and add PDFs.')+` · version ${APP_VER}`;
  $('#storeNote').textContent=IDB?'Everything stays on this device and works offline. Books saved as “index only” use about 1% of their size, and you choose the PDF again when you open one.':'This browser is not letting the app keep files. Open it from the home screen icon, not a private tab.';
}

/* ================= render ================= */
function dueCount(){const now=Date.now();let n=0;for(const m of marks.values())if(m.card&&m.card.due<=now)n++;return n}
function paintTools(){const n=dueCount();$('#reviseBtn').textContent=n?`Revise flashcards (${n} due)`:'Flashcards';$('#figBtn').setAttribute('aria-pressed',figMode)}
function render(){try{paintRecent()}catch(e){}
  const all=[...lib.values()];
  $('#tabs').innerHTML=subjects.map(s=>{const n=all.filter(r=>r.subject===s).length;return`<button class="tab" role="tab" style="--c:${colorOf(s)}" aria-selected="${s===cur}" data-s="${esc(s)}">${esc(s)}${n?` <small>${n}</small>`:''}</button>`}).join('')+`<button class="tab add" id="addSubj" type="button">+ Subject</button>`;
  const books=all.filter(r=>r.subject===cur&&!r.nf);
  $('#shH').innerHTML=`<span>Books in ${esc(cur)}</span>${books.length||all.some(r=>r.subject===cur)||notes.folders.some(f=>f.subject===cur)||notes.files.some(f=>f.subject===cur)||jobs.some(j=>j.subject===cur)?'':`<button class="x" id="delSubj" type="button">Remove this subject</button>`}`;
  $('#optCopy').checked=prefs.copy;$('#optOcr').checked=prefs.ocr;
  const linkWait=books.filter(r=>r.where==='link'&&r.status==='ready'&&!mem.file.has(r.id)).length;
  let h=oldAvail&&!prefs.noImport?`<div class="banner"><span id="impMsg">${importing?'Copying…':`Your MBBS Cases app has ${oldAvail.n} book${oldAvail.n>1?'s':''} (${fmtSize(oldAvail.size)}). Use them here too? “Same PDFs” uses no extra space; “Separate copies” uses ${fmtSize(oldAvail.size)} more but keeps working if you remove them from MBBS Cases.`}</span>${importing?'':'<span><button class="btn sm" id="impShare" type="button">Use the same PDFs (no extra space)</button> <button class="btn ghost sm" id="impYes" type="button">Separate copies</button> <button class="btn ghost sm" id="impNo" type="button">No thanks</button></span>'}</div>`:'';
  h+=linkWait?`<div class="banner"><span>${linkWait} book${linkWait>1?'s are':' is'} saved as index only. Search works now. To open ${linkWait>1?'them':'it'}, choose the PDF${linkWait>1?'s':''} once each time you open the app.</span><button class="btn sm" id="relinkAll" type="button">Choose PDFs</button></div>`:'';
  const pend=jobs.filter(j=>!j.nf&&(j.rec?j.rec.subject:j.subject)===cur&&!(j.rec&&lib.has(j.rec.id)));
  if(pend.length||failed.some(j=>!j.nf&&j.subject===cur))h+=`<p class="cathead"><span>Adding</span><span>${jobs.length} in queue</span></p><ul class="shelf">${pend.map(j=>jobRow(j)).join('')}${failed.filter(j=>!j.nf&&j.subject===cur).map(j=>`<li class="book" style="--c:var(--bad)"><i></i><div><b>${esc(j.file.name)}</b><span class="warn">${esc(j.err)}</span></div><div class="acts"><button class="btn ghost sm" data-dismiss="${j.id}">OK</button></div></li>`).join('')}</ul>`;
  for(const c of CATS){
    const bs=books.filter(r=>(r.cat||'other')===c.k).sort((a,b)=>a.added-b.added);if(!bs.length)continue;
    h+=`<p class="cathead"><span>${c.n}</span><span>${bs.length}</span></p><ul class="shelf">${bs.map(r=>{
      const j=jobs.find(x=>x.rec===r||x.id===r.id);if(j)return jobRow(j,r);
      const st=r.status==='ready'?`${r.pages} pages · ${fmtSize(r.size)}${r.ocrPages?` · ${r.ocrPages} pages read by OCR`:''}`:r.status==='indexing'||r.status==='paused'?`Stopped at page ${Math.min(r.next,r.pages)} of ${r.pages||'?'}`:'';
      return`<li class="book" style="--c:${CATC[r.cat]||CATC.other}"><i></i><div><b>${esc(r.name)}${r.where==='link'?'<span class="tag">index only</span>':r.where==='cases'?'<span class="tag">shared with MBBS Cases</span>':''}</b><span>${st}</span>${r.note?`<span class="warn"><br>${esc(r.note)}</span>`:''}${r.err?`<span class="warn"><br>${esc(r.err)}</span>`:''}${r.status==='ready'&&r.scanned?'<span class="warn"><br>Most pages have no readable text. Add it again with OCR turned on.</span>':''}</div><div class="acts">${r.status==='ready'?`<button class="btn ghost sm" data-open="${r.id}">Open</button>`:`<button class="btn ghost sm" data-resume="${r.id}">Continue</button>`}<button class="btn ghost sm" data-edit="${r.id}" aria-label="Options for ${esc(r.name)}">⋯</button></div></li>`}).join('')}</ul>`;
  }
  if(!books.length&&!pend.length)h+=`<p class="note">No case books in ${esc(cur)} yet. Tap Add case book PDFs. Lecture PDFs and other PDFs go in the 📁 folder buttons at the top.</p>`;
  $('#shelf').innerHTML=h;
  paintNotes();
  jobs.forEach(paintJob);paintTools();
  if(!$('#q').value.trim())renderIntro();
}
function jobRow(j,r){
  const name=r?r.name:j.file.name.replace(/\.pdf$/i,'');
  return`<li class="book" id="job-${j.id}" style="--c:${CATC[(r||j).cat]||CATC.other}"><i></i><div><b>${esc(name)}</b><span>${esc(j.stage)}…</span><div class="bar"><div></div></div></div><div></div></li>`;
}
function renderIntro(){
  const books=[...lib.values()].filter(r=>scopeAll||r.subject===cur);
  $('#resH').textContent='Results';
  $('#results').innerHTML=books.length?`<div class="empty"><b>Search with the white box at the top.</b><br>${figMode?'Figures mode is on: type a topic, for example “Colles fracture” or “Ryle tube”, to see pages with figures, X-rays and specimens about it.':'Type a topic like “nephrotic syndrome” and the chapter in each book comes first. Type a fact like “drug of choice for absence seizures”, an eponym like “Battle sign”, or any word, and you get the exact lines where it is written. Abbreviations like CVS, COPD, PPH, DOC and IOC work too.'}<br><br>After searching a case, tap <b>Viva &amp; OSPE</b> for viva questions, questions made from your books, demonstration steps and videos. In the reader, tap any line to highlight it, add a note, make a viva question or a flashcard.</div>`
   :`<div class="empty"><b>No PDFs in ${esc(scopeAll?'your library':cur)} yet.</b><br>Tap <b>Add case book PDFs</b> for case books, or the <b>📁 Lecture PDFs</b> and <b>📁 Other PDFs</b> buttons at the top for everything else. You can add many at once. They are read one after another, so keep the app open until they finish.</div>`;
}

/* ================= figures and spotters ================= */
const CAPTION=/^\s*(fig(ure)?s?\.?\s*[\dIVX]|plate\s*\d|photo(graph)?s?\b|x-?\s?ray|radiograph|skiagram|ct\b|cect\b|mri\b|ultrasound|usg\b|specimen|instrument|image\b|picture\b|clinical photo|flowchart|diagram\b)/i;
async function figureSearch(B,Q){
  const N=Math.max(1,B.hd.n),sl=Q.slots.map(s=>{const pages=slotPages(B,s);return{s,pages,w:Math.log(1+N/(1+pages.size))}});
  const present=sl.filter(x=>x.pages.size);if(!present.length)return[];
  const totalW=sl.reduce((a,x)=>a+(x.pages.size?x.w:Math.log(1+N)),0);
  const ps=new Map();for(const x of present)for(const p of x.pages)ps.set(p,(ps.get(p)||0)+x.w);
  const cand=[...ps.keys()].sort((a,b)=>ps.get(b)-ps.get(a)||a-b).slice(0,220).sort((a,b)=>a-b);
  const out=[];
  for(const i of cand){
    if(B.hd.toc[i])continue;const pg=await getPageRec(B.rec,i);if(!pg)continue;const L=pg.ln;
    for(let j=0;j<L.length;j++){
      if(!CAPTION.test(L[j][1]))continue;
      const cap=joinedText(L,j,Math.min(L.length-1,j+1)).trim(),C=' '+toks(cap).join(' ')+' ';
      let mw=0;for(const x of sl)if(x.pages.size&&slotIn(C,x.s))mw+=x.w;
      const capCov=mw/totalW,pageCov=ps.get(i)/totalW;
      if(capCov<0.3&&pageCov<0.99)continue;
      out.push({B,p:i+1,y:L[j][0],hg:Math.max(14,L[j][3]/10*2.6),text:cap,sc:capCov*100+pageCov*30,fig:1,o:pg.o,exact:capCov>0.99,miss:[]});
    }
  }
  out.sort((a,b)=>b.sc-a.sc||a.p-b.p);
  const seen=new Set();return out.filter(h=>{const k=h.p;if(seen.has(k))return false;seen.add(k);return true}).slice(0,40);
}

/* ================= your notes and exam tags inside search ================= */
function pyqAt(bid,p,y,hg){
  const ys=new Set();
  for(const m of marks.values()){if(m.bid!==bid||m.p!==p||!m.pyq||!m.pyq.length)continue;
    if(m.kind==='page'||(y==null)||(m.y<=y+(hg||20)+4&&m.y+m.hg>=y-4))m.pyq.forEach(v=>ys.add(v))}
  return[...ys].sort();
}
function matchMarks(Q){
  const out=[];
  for(const m of marks.values()){
    const rec=lib.get(m.bid);if(!rec||!(scopeAll||rec.subject===cur))continue;
    const S=' '+toks((m.text||'')+' '+(m.note||'')+' '+(m.card&&m.card.q||'')+' '+(m.viva&&m.viva.q||'')).join(' ')+' ';
    if(Q.slots.every(s=>slotIn(S,s)))out.push(m);
  }
  return out.sort((a,b)=>b.created-a.created);
}
function matchTracker(Q){
  const out=[];for(const t of tracker.values()){if(!(scopeAll||t.subject===cur))continue;const S=' '+toks(t.name).join(' ')+' ';if(Q.slots.every(s=>slotIn(S,s)))out.push(t)}return out;
}

/* ================= results ================= */
let sTimer=0,sGen=0,lastResults=null,showTopics=8,showLines=12,figMode=false;
async function runSearch(){
  const q=$('#q').value.trim();$('.main').classList.toggle('q',!!q);if(!q){renderIntro();return}
  const g=++sGen,Q=buildQuery(q);
  if(!Q.slots.length){$('#results').innerHTML='<div class="empty">Type a few more letters.</div>';return}
  const recs=[...lib.values()].filter(r=>r.status==='ready'&&(scopeAll||r.subject===cur));
  $('#resH').textContent=figMode?`Figures for “${q}”`:`Results for “${q}”`;
  const Bs=[];
  for(let i=0;i<recs.length;i++){let B=null;try{B=await loadBook(recs[i])}catch(e){}if(g!==sGen)return;if(B)Bs.push(B);if(i%4===3){if(recs.length>6)$('#results').innerHTML=`<div class="empty">Searching book ${i+1} of ${recs.length}…</div>`;await tick();if(g!==sGen)return}}
  const fixes=fixSpelling(Q,Bs);
  const topics=[],lines=[];
  for(const B of Bs){
    if(figMode)lines.push(...await figureSearch(B,Q));
    else{const r=await searchBook(B,Q);topics.push(...r.heads);lines.push(...r.lines)}
    if(g!==sGen)return;await tick();if(g!==sGen)return;
  }
  topics.sort((a,b)=>b.s-a.s||catRank(a.B.rec.cat)-catRank(b.B.rec.cat));
  const firsts=[],rest=[],seen=new Set();for(const t of topics){if(seen.has(t.B.rec.id))rest.push(t);else{seen.add(t.B.rec.id);firsts.push(t)}}
  lines.sort((a,b)=>(b.exact-a.exact)||b.sc-a.sc||catRank(a.B.rec.cat)-catRank(b.B.rec.cat)||a.p-b.p);
  for(const x of firsts.concat(rest))x.pyq=pyqAt(x.B.rec.id,x.h.p,x.h.y,x.h.hg);
  for(const x of lines)x.pyq=pyqAt(x.B.rec.id,x.p,x.y,x.hg);
  lastResults={q,Q,topics:figMode?[]:firsts.concat(rest),lines,fixes,nBooks:Bs.length,mine:figMode?[]:matchMarks(Q),trk:matchTracker(Q),fig:figMode};
  showTopics=8;showLines=figMode?12:12;
  paintResults();
}
const yearsTag=ys=>ys&&ys.length?`<span class="pyq">Asked ${ys.map(esc).join(', ')}</span>`:'';
function paintResults(){
  if(!lastResults)return;
  const{q,Q,topics,lines,fixes,nBooks,mine,trk,fig}=lastResults;
  const hl=t=>esc(t).replace(/[A-Za-z0-9]+/g,w=>Q.words.includes(stem(w.toLowerCase()))?`<mark>${w}</mark>`:w);
  const cats=new Map();for(const x of topics.concat(lines))cats.set(x.B.rec.cat,(cats.get(x.B.rec.cat)||0)+1);
  const nP=topics.concat(lines).filter(x=>x.pyq.length).length+mine.filter(m=>m.pyq&&m.pyq.length).length;
  if(catFilter==='pyq'&&!nP)catFilter='all';
  if(catFilter!=='all'&&catFilter!=='pyq'&&!cats.has(catFilter))catFilter='all';
  const keep=x=>catFilter==='all'||(catFilter==='pyq'?x.pyq.length>0:x.B.rec.cat===catFilter);
  const T=topics.filter(keep),L=lines.filter(keep),M=catFilter==='pyq'?mine.filter(m=>m.pyq&&m.pyq.length):catFilter==='all'?mine:[];
  lastResults.T=T;lastResults.L=L;lastResults.M=M;
  const meta=x=>`<span class="chip" style="--c:${CATC[x.B.rec.cat]||CATC.other}">${esc(catName(x.B.rec.cat))}</span><b>${esc(x.B.rec.name)}</b>${scopeAll?' · '+esc(x.B.rec.subject):''}`;
  let h=fixes.length?`<p class="note" style="margin:0 0 10px">Also showing matches for the closest spelling in your books: <b>${fixes.map(esc).join(', ')}</b></p>`:'';
  const tr=trk.find(t=>norm(t.name)===norm(q));
  h+=`<div class="rtools">${!fig?'<button class="btn sm" id="vivaBtn" type="button">Viva &amp; OSPE</button>':''}${!fig&&(topics.length||lines.length)?'<button class="btn ghost sm" id="sumBtn" type="button">Case summary</button>':''}${ytLink(fig?q+' x ray spotter':q,'Videos')}${tr?`<span class="pill">In tracker: ${esc(STATUS[tr.status])}${tr.pyq&&tr.pyq.length?' · asked '+tr.pyq.map(esc).join(', '):''}</span>`:`<button class="btn ghost sm" id="trackBtn" type="button">Add “${esc(q)}” to case tracker</button>`}</div>`;
  if(cats.size>1||nP)h+=`<div class="filters" role="group" aria-label="Filter results">${[['all','All',topics.length+lines.length],...CATS.filter(c=>cats.has(c.k)).map(c=>[c.k,c.n,cats.get(c.k)]),...(nP?[['pyq','Asked in exams',nP]]:[])].map(([k,n,c])=>`<button type="button" data-f="${k}" aria-pressed="${catFilter===k}">${n} (${c})</button>`).join('')}</div>`;
  if(T.length)h+=`<div class="sect"><h3><span>Topic</span><small>chapters and headings, best first</small></h3>${T.slice(0,showTopics).map((x,i)=>`<button class="hit${i===0?' best':''}" data-t="${i}"><span class="t">${hl(x.h.t)}</span><span class="pg">p. ${x.h.p} →</span><span class="c">${meta(x)}${x.h.ctx?' · in '+esc(x.h.ctx):''} ${yearsTag(x.pyq)}</span></button>`).join('')}${T.length>showTopics?`<button class="more" data-moret>Show ${Math.min(20,T.length-showTopics)} more headings</button>`:''}</div>`;
  if(M.length)h+=`<div class="sect"><h3><span>Your highlights and notes</span><small>${M.length}</small></h3>${M.slice(0,8).map((m,i)=>{const r=lib.get(m.bid);return`<button class="hit ln" data-m="${i}"><span class="t"><i class="sw ${esc(m.color||'none')}"></i>${hl(m.kind==='page'?'Bookmarked page':m.text)}${m.note?`<br><em>${hl(m.note)}</em>`:''}</span><span class="pg">p. ${m.p} →</span><span class="c"><b>${esc(r?r.name:'')}</b> ${yearsTag(m.pyq)}</span></button>`}).join('')}</div>`;
  const Y=fig?[]:matchYt(Q),IL=fig?[]:matchInkLb(Q),SV=fig?[]:matchSkVid(Q);lastResults.IL=IL;
  if(IL.length)h+=`<div class="sect"><h3><span>Your handwritten notes</span><small>${IL.length}</small></h3>${IL.slice(0,8).map((x,i)=>`<button class="hit ln" data-il="${i}"><span class="t">✏️ ${hl(x.t)}</span><span class="pg">p. ${x.p} →</span><span class="c"><b>${x.kind==='att'?'📎 ':''}${esc(x.name)}</b>${scopeAll?' · '+esc(x.subject):''}</span></button>`).join('')}</div>`;
  if(Y.length)h+=`<div class="sect"><h3><span>Your YouTube lectures</span><small>${Y.length}</small></h3>${Y.slice(0,6).map(y=>`<a class="hit" href="${esc(y.url)}" target="_blank" rel="noopener"><span class="t">▶ ${hl(y.title)}${y.note?`<br><em>${esc(y.note)}</em>`:''}${y.tr?`<br><em>${hl(trSnippet(y.tr,Q))}</em>`:''}</span><span class="pg">Watch →</span><span class="c">${y.watched?'Watched ✓':'To watch'}${scopeAll?' · '+esc(y.subject):''}</span></a>`).join('')}</div>`;
  if(SV.length)h+=`<div class="sect"><h3><span>Your OSPE skill videos</span><small>${SV.length}</small></h3>${SV.slice(0,6).map(({v,k})=>`<a class="hit" href="${esc(v.u)}" target="_blank" rel="noopener"><span class="t">▶ ${hl(v.t||'YouTube video')}${v.tr?`<br><em>${hl(trSnippet(v.tr,Q))}</em>`:''}</span><span class="pg">Watch →</span><span class="c">${esc(k.n)}</span></a>`).join('')}</div>`;
  if(L.length&&fig)h+=`<div class="figs">${L.slice(0,showLines).map((x,i)=>`<button class="fig" data-l="${i}"><canvas data-th="${i}" width="10" height="10"></canvas><span class="t">${hl(x.text)}</span><span class="c">${meta(x)} · p. ${x.p} ${yearsTag(x.pyq)}</span></button>`).join('')}</div>${L.length>showLines?`<button class="more" data-morel style="border:1px solid var(--line);border-radius:12px">Show more figures</button>`:''}`;
  else if(L.length){const ex=L.filter(x=>x.exact).length;
    h+=`<div class="sect"><h3><span>${T.length?'Facts and mentions':'Where it is written'}</span><small>${ex?`${ex} line${ex>1?'s':''} with all your words`:'no line has every word; closest lines'}</small></h3>${L.slice(0,showLines).map((x,i)=>`<button class="hit ln" data-l="${i}"><span class="t">${hl(x.text)}</span><span class="pg">p. ${x.p} →</span><span class="c">${meta(x)}${x.miss.length?` · missing: ${x.miss.map(esc).join(', ')}`:''} ${yearsTag(x.pyq)}</span></button>`).join('')}${L.length>showLines?`<button class="more" data-morel>Show ${Math.min(30,L.length-showLines)} more lines</button>`:''}</div>`}
  if(!T.length&&!L.length&&!M.length&&!Y.length&&!IL.length&&!SV.length)h+=`<div class="empty"><b>${fig?'No figures found':'Nothing found'} for “${esc(q)}” in ${nBooks} book${nBooks===1?'':'s'}.</b><br>${fig?'Figures are found from their captions (Fig., X-ray, Photograph, Specimen…). Try a shorter topic, or turn Figures off to search the text.':'Check the spelling, try fewer words, or switch to All subjects.'}</div>`;
  $('#results').innerHTML=h;
  if(fig)paintThumbs();
}
let thumbGen=0;
async function paintThumbs(){
  const g=++thumbGen,L=lastResults.L;
  for(const c of document.querySelectorAll('canvas[data-th]')){
    if(g!==thumbGen)return;const x=L[+c.dataset.th];if(!x)continue;
    try{
      const rec=x.B.rec,f=await storedFile(rec)||mem.file.get(rec.id);
      if(!f){c.replaceWith(Object.assign(document.createElement('span'),{className:'nothumb',textContent:'Choose this PDF (Choose PDFs on the shelf) to see the picture'}));continue}
      const doc=await getDoc(rec,f),page=await doc.getPage(x.p),v1=page.getViewport({scale:1}),dpr=Math.min(2,devicePixelRatio||1),sc=300*dpr/v1.width,vp=page.getViewport({scale:sc});
      c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
    }catch(e){console.warn(e)}
  }
}
const docCache=new Map();
async function getDoc(rec,file){
  let doc=docCache.get(rec.id);if(doc){docCache.delete(rec.id);docCache.set(rec.id,doc);return doc}
  doc=await openPdf(file);docCache.set(rec.id,doc);
  while(docCache.size>3){const[k,d]=docCache.entries().next().value;if(panes.some(p=>p.rec&&p.rec.id===k)&&docCache.size<=4)break;docCache.delete(k);try{d.destroy()}catch(e){}}
  return doc;
}

/* ================= reader: one or two panes side by side ================= */
const panes=[];let activePane=null,relinkFor=null;
const STATUS=['Not seen','Seen','Presented','Revised'];
const COLS=[['yellow','Yellow'],['green','Green'],['pink','Pink'],['blue','Blue'],['none','No colour']];
function setActive(p){activePane=p;panes.forEach(x=>x.el.classList.toggle('active',x===p&&panes.length>1))}
function applyTheme(){const t=prefs.theme;document.documentElement.style.colorScheme=(t==='light'||t==='dark')?t:''}
function applyNight(){const v=$('#vw');v.classList.toggle('sepia',prefs.night===1);v.classList.toggle('night',prefs.night===2);$('#vNight').textContent=['Day','Sepia','Night'][prefs.night||0]}
function openReader(){if(!$('#vw').classList.contains('open')){$('#vw').classList.add('open');document.body.style.overflow='hidden';try{history.pushState({reader:1},'','#reader')}catch(e){}}if(!panes.length)addPane();applyNight()}
function addPane(){const p=new Pane();panes.push(p);$('#panes').appendChild(p.el);$('#panes').classList.toggle('two',panes.length>1);panes.forEach(x=>x.el.querySelector('[data-a=close]').hidden=panes.length<2);setActive(p);return p}
function removePane(p){const i=panes.indexOf(p);if(i<0)return;p.destroy();panes.splice(i,1);$('#panes').classList.toggle('two',panes.length>1);panes.forEach(x=>{x.el.querySelector('[data-a=close]').hidden=panes.length<2;x.relayout()});setActive(panes[0])}
function closeReader(fromPop){
  if(!$('#vw').classList.contains('open'))return;
  stopSpeak();hideSel();if(inkOn)setInk(false);
  for(const pn of panes)if(pn.rec&&pn.pages.length)recentPage(pn.rec,pn.curPage());
  $('#vw').classList.remove('open');document.body.style.overflow='';
  while(panes.length>1)removePane(panes[panes.length-1]);
  relinkFor=null;
  if(!fromPop&&location.hash==='#reader')history.back();
  if(nfReopen){nfReopen=false;openNf()}
  $('#vw').classList.remove('vtop');document.body.classList.remove('rtop');
  for(const pn of panes)if(pn.rec&&pn.rec.where==='att'){pn.rec=null;pn.scr.innerHTML=''}
  if(afterReader){const f=afterReader;afterReader=null;f()}
}
async function openBook(rec,target,targets,pane){
  openReader();pane=pane||panes[0];setActive(pane);$('#vAddPg').hidden=!canEdit(rec);recentAdd(rec,target&&target.p);await pane.open(rec,target,targets);
}
class Pane{
  constructor(){
    const el=document.createElement('div');el.className='pane';
    el.innerHTML=`<div class="pbar"><button data-a="toc" aria-label="Contents">☰</button><button data-a="find">Find</button><div class="nm"></div><button data-a="prev" aria-label="Previous match">‹</button><button data-a="next" aria-label="Next match">›</button><input class="pgin" inputmode="numeric" aria-label="Page number"><span class="of"></span><button data-a="out" aria-label="Zoom out">−</button><button data-a="in" aria-label="Zoom in">+</button><button data-a="close" aria-label="Close this side" hidden>✕</button></div><div class="pbody"><nav class="side"></nav><div class="scr"></div></div>`;
    Object.assign(this,{el,scr:el.querySelector('.scr'),side:el.querySelector('.side'),nm:el.querySelector('.nm'),pgin:el.querySelector('.pgin'),rec:null,doc:null,hd:null,B:null,zoom:1,scale:1,pages:[],gen:0,targets:[],ti:0,target:null,io:null,sideMode:''});
    el.addEventListener('pointerdown',()=>setActive(this),true);
    el.querySelector('.pbar').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)this.act(b.dataset.a)});
    this.pgin.addEventListener('change',()=>{if(!this.pages.length)return;const p=Math.max(1,Math.min(this.pages.length,parseInt(this.pgin.value)||1));this.goTo({p,y:0})});
    let t=0;this.scr.addEventListener('scroll',()=>{clearTimeout(t);t=setTimeout(()=>{if(this.pages.length&&document.activeElement!==this.pgin)this.pgin.value=this.curPage()},80)},{passive:true});
    this.scr.addEventListener('click',e=>this.onTap(e));pinchable(this);inkable(this);
    this.side.addEventListener('click',e=>this.onSide(e));
    this.side.addEventListener('submit',e=>{e.preventDefault();this.find(this.side.querySelector('input').value)});
  }
  destroy(){if(this.io)this.io.disconnect();this.el.remove()}
  async open(rec,target,targets){
    this.targets=targets||[];this.ti=Math.max(0,this.targets.indexOf(target));this.nm.textContent=rec.name;this.paintNav();
    if(this.rec!==rec){
      this.rec=null;this.side.classList.remove('open');this.scr.innerHTML='<p class="msg">Opening…</p>';
      try{
        const file=await storedFile(rec);
        if(!file){relinkFor={pane:this,rec,target,targets};this.scr.innerHTML=`<div class="relink"><h2 style="justify-content:center">Choose this PDF</h2><p>“${esc(rec.name)}” ${rec.where==='cases'?'was shared with MBBS Cases, but that app no longer has it.':'is saved as index only.'} Choose the file <b>${esc(rec.fname||rec.name+'.pdf')}</b> from Files to open it at the right place. You only need to do this once each time you open the app.</p><button class="btn wide relinkOne" type="button">Choose the PDF</button></div>`;return}
        const doc=await getDoc(rec,file),B=await loadBook(rec);
        Object.assign(this,{rec,doc,B,hd:B?B.hd:null,zoom:1});this.layout();
      }catch(e){console.error(e);this.scr.innerHTML=`<p class="msg" style="color:var(--bad)">${esc(e.message||'Could not open this PDF')}</p>`;return}
    }
    this.goTo(target||{p:1,y:0});
  }
  paintNav(){this.el.querySelector('[data-a=prev]').hidden=this.el.querySelector('[data-a=next]').hidden=this.targets.length<2}
  relayout(){if(!this.doc)return;const p=this.curPage();this.layout();this.goTo(this.target&&this.target.p===p?this.target:{p,y:0})}
  layout(){
    const hd=this.hd,doc=this.doc,g=++this.gen,w0=(hd&&hd.w[0])||612;
    this.scale=Math.max(0.3,Math.min(2.4,(this.scr.clientWidth-20)/w0))*this.zoom;
    if(this.io)this.io.disconnect();
    this.scr.innerHTML='';this.pages=[];
    const frag=document.createDocumentFragment();
    for(let i=0;i<doc.numPages;i++){const d=document.createElement('div');d.className='pg_';d.style.width=((hd&&hd.w[i])||w0)*this.scale+'px';d.style.height=((hd&&hd.h[i])||w0*1.3)*this.scale+'px';d.dataset.p=i+1;d.innerHTML=`<span class="n">${i+1}</span>`;frag.appendChild(d);this.pages.push(d)}
    this.scr.appendChild(frag);this.el.querySelector('.of').textContent='/ '+doc.numPages;
    this.io=new IntersectionObserver(es=>{for(const e of es){const d=e.target;if(e.isIntersecting)this.renderPage(d,g);else if(d.dataset.r){d.querySelectorAll('canvas').forEach(c=>{c.width=0;c.remove()});d.dataset.r=''}}},{root:this.scr,rootMargin:'800px 0px'});
    this.pages.forEach(d=>this.io.observe(d));
  }
  async renderPage(d,g){
    if(d.dataset.r)return;d.dataset.r='1';
    try{
      const p=+d.dataset.p,page=await this.doc.getPage(p);if(g!==this.gen||!d.dataset.r)return;
      const vp=page.getViewport({scale:this.scale}),dpr=Math.min(2,window.devicePixelRatio||1);
      const c=document.createElement('canvas');c.width=Math.floor(vp.width*dpr);c.height=Math.floor(vp.height*dpr);d.style.width=vp.width+'px';d.style.height=vp.height+'px';
      d.prepend(c);
      await page.render({canvasContext:c.getContext('2d'),viewport:vp,transform:dpr!==1?[dpr,0,0,dpr,0,0]:null}).promise;
      this.paintMarks(d,p);
      await inkLoad(this.rec.id);if(g===this.gen)inkPaint(this,d);
      if(this.target&&this.target.p===p)this.markTerms(d,page,vp);
    }catch(e){d.dataset.r=''}
  }
  paintMarks(d,p){
    d=d||this.pages[p-1];if(!d||!this.rec)return;d.querySelectorAll('.mk,.bm').forEach(x=>x.remove());
    for(const m of marks.values()){
      if(m.bid!==this.rec.id||m.p!==p)continue;
      const tags=[m.note?'Note':'',m.card?'Card':'',m.viva?'Viva':'',m.pyq&&m.pyq.length?'PYQ '+m.pyq.join(', '):''].filter(Boolean);
      if(m.kind==='page'){const b=document.createElement('button');b.className='bm';b.dataset.id=m.id;b.textContent='Bookmarked'+(tags.length?' · '+tags.join(' · '):'');d.appendChild(b);continue}
      const b=document.createElement('button');b.className='mk '+(m.color||'none');b.dataset.id=m.id;b.setAttribute('aria-label','Your mark: '+m.text.slice(0,60));
      b.style.top=(m.y*this.scale-3)+'px';b.style.height=(m.hg*this.scale+6)+'px';
      if(tags.length){const s=document.createElement('span');s.textContent=tags.join(' · ');b.appendChild(s)}
      d.appendChild(b);
    }
  }
  async markTerms(d,page,vp){
    d.querySelectorAll('.tk').forEach(x=>x.remove());
    const t=this.target,words=t&&t.words;if(!words||!words.length||t.o)return;
    const tc=await page.getTextContent(),yMin=t.y-6,yMax=t.y+(t.hg||20)+8;
    for(const it of tc.items){
      if(!it.str)continue;if(!toks(it.str).some(w=>words.includes(w)))continue;
      const m=pdfjs.Util.transform(vp.transform,it.transform),h=Math.hypot(m[2],m[3]),top=(m[5]-h)/this.scale;
      if(t.band&&(top<yMin||top>yMax))continue;
      const s=it.str,w=it.width*this.scale,re=/[A-Za-z0-9]+/g;let mm;
      while((mm=re.exec(s))){if(!words.includes(stem(mm[0].toLowerCase())))continue;
        const b=document.createElement('div');b.className='tk';b.style.cssText=`left:${m[4]+w*mm.index/s.length-1}px;top:${m[5]-h}px;width:${w*mm[0].length/s.length+2}px;height:${h*1.2}px`;d.appendChild(b)}
    }
  }
  goTo(t){
    this.target=t;const d=this.pages[t.p-1];if(!d)return;
    this.scr.querySelectorAll('.band,.tk').forEach(x=>x.remove());
    if(t.band){const b=document.createElement('div');b.className='band';b.style.top=(t.y*this.scale-4)+'px';b.style.height=Math.max(16,(t.hg||20)*this.scale+8)+'px';d.appendChild(b)}
    this.scr.scrollTop=d.offsetTop+Math.max(0,t.y*this.scale-90);
    this.pgin.value=t.p;
    if(d.querySelector('canvas'))this.doc.getPage(t.p).then(pg=>this.markTerms(d,pg,pg.getViewport({scale:this.scale})));
  }
  curPage(){const st=this.scr.scrollTop+60;let lo=0,hi=this.pages.length-1,p=0;while(lo<=hi){const m=(lo+hi)>>1;if(this.pages[m].offsetTop<=st){p=m;lo=m+1}else hi=m-1}return p+1}
  act(a){
    if(a==='close'){removePane(this);return}
    if(!this.doc)return;
    if(a==='prev'||a==='next'){if(this.targets.length<2)return;this.ti=(this.ti+(a==='next'?1:-1)+this.targets.length)%this.targets.length;this.goTo(this.targets[this.ti])}
    if(a==='in'||a==='out'){this.zoom=Math.max(0.5,Math.min(4,this.zoom*(a==='in'?1.25:0.8)));this.relayout()}
    if(a==='toc'){if(this.sideMode==='toc'&&this.side.classList.contains('open')){this.side.classList.remove('open');return}this.showToc()}
    if(a==='find'){if(this.sideMode==='find'&&this.side.classList.contains('open')){this.side.classList.remove('open');return}this.showFind()}
  }
  showToc(){
    this.sideMode='toc';const hd=this.hd;
    const ol=hd?hd.heads.filter(h=>h.src===1):[],list=hd?(ol.length?ol:hd.heads.filter(h=>h.r>=1.3)).slice().sort((a,b)=>a.p-b.p||a.y-b.y).slice(0,1000):[];
    const bms=[...marks.values()].filter(m=>m.bid===this.rec.id).sort((a,b)=>a.p-b.p||a.y-b.y);
    this.sideList=list.map(h=>({p:h.p,y:h.y,hg:h.hg||24,band:true})).concat(bms.map(m=>({p:m.p,y:m.y,hg:m.hg,band:m.kind!=='page'})));
    this.side.innerHTML=(bms.length?`<p class="sh">Your marks</p>`+bms.map((m,i)=>`<button data-si="${list.length+i}"><b style="font-weight:400"><i class="sw ${esc(m.color||'none')}"></i>${esc(m.kind==='page'?'Bookmarked page':m.text.slice(0,90))}</b><span>${m.p}</span></button>`).join(''):'')+
      `<p class="sh">Contents</p>`+(list.length?list.map((h,i)=>`<button data-si="${i}"><b style="font-weight:${h.r>=1.4?700:400}">${esc(h.t)}</b><span>${h.p}</span></button>`).join(''):'<p class="msg">No contents found in this PDF.</p>');
    this.side.classList.add('open');
  }
  showFind(){
    this.sideMode='find';
    this.side.innerHTML=`<form class="ff"><input type="search" placeholder="Find in this book" aria-label="Find in this book" autocomplete="off"><button class="btn sm" type="submit">Find</button></form><div class="fr"></div>`;
    this.side.classList.add('open');const inp=this.side.querySelector('input');inp.value=$('#q').value;inp.focus();if(inp.value)this.find(inp.value);
  }
  async find(q){
    const box=this.side.querySelector('.fr');if(!box||!this.B)return;const Q=buildQuery(q||'');if(!Q.slots.length){box.innerHTML='';return}
    box.innerHTML='<p class="msg">Searching…</p>';
    const r=await searchBook(this.B,Q),items=r.heads.map(x=>({p:x.h.p,y:x.h.y,hg:x.h.hg||24,t:x.h.t,head:1})).concat(r.lines.map(x=>({p:x.p,y:x.y,hg:x.hg,t:x.text,o:x.o})));
    items.sort((a,b)=>(b.head||0)-(a.head||0)||a.p-b.p||a.y-b.y);
    this.sideList=items.map(x=>({p:x.p,y:x.y,hg:x.hg,band:true,words:Q.words,o:x.o}));this.targets=this.sideList.slice();this.ti=0;this.paintNav();
    box.innerHTML=items.length?`<p class="sh">${items.length} place${items.length>1?'s':''} · use ‹ › to step through</p>`+items.map((x,i)=>`<button data-si="${i}"><b style="font-weight:${x.head?700:400}">${esc(x.t.slice(0,120))}</b><span>${x.p}</span></button>`).join(''):'<p class="msg">Not found in this book.</p>';
  }
  onSide(e){const b=e.target.closest('[data-si]');if(!b)return;const t=this.sideList[+b.dataset.si];if(!t)return;const k=this.targets.indexOf(t);if(k>=0)this.ti=k;this.goTo(t);if(this.el.clientWidth<760)this.side.classList.remove('open')}
  async onTap(e){
    if(e.target.closest('.relinkOne')){$('#relinkFile').click();return}
    if(inkOn)return;
    if(this.rec&&this.rec.where==='att'){toast('Tap ✏️ Write to write or highlight on it');return}
    const mk=e.target.closest('.mk,.bm');if(mk){const m=marks.get(mk.dataset.id);if(m)editMark(m);return}
    const d=e.target.closest('.pg_');if(!d||!this.rec)return;
    const p=+d.dataset.p,r=d.getBoundingClientRect(),y=(e.clientY-r.top)/this.scale,x=(e.clientX-r.left)/this.scale;
    const pg=await getPageRec(this.rec,p-1);
    let best=-1,bd=1e9;
    if(pg)pg.ln.forEach((l,j)=>{const top=l[0],bot=top+l[3]/10*1.3;let dy=y<top?top-y:y>bot?y-bot:0;if(x<l[2]-12)dy+=500;if(dy<bd){bd=dy;best=j}});
    if(best<0||bd>40){if(!$('#selbar').hidden){hideSel();return}showSel({pane:this,p,f:-1,l:-1,lines:pg?pg.ln:[]});return}
    showSel({pane:this,p,f:best,l:best,lines:pg.ln});
  }
}

/* ================= tapping a line: highlight, note, PYQ, flashcard, bookmark ================= */
let sel=null;
function selSpan(s){const L=s.lines,f=s.f,l=s.l;return{y:L[f][0],hg:Math.max(10,L[l][0]+L[l][3]/10*1.3-L[f][0]),text:joinedText(L,f,l).trim()}}
function showSel(s){
  sel=s;document.querySelectorAll('.selband,.selh').forEach(x=>x.remove());
  const d=s.pane.pages[s.p-1];
  if(s.f>=0){const b=document.createElement('div');b.className='selband';d.appendChild(b);
    for(const w of['f','l']){const h=document.createElement('div');h.className='selh selh-'+w;h.dataset.w=w;h.title='Drag to select more lines';h.innerHTML='<i></i>';d.appendChild(h);h.addEventListener('pointerdown',selDrag);h.addEventListener('click',ev=>ev.stopPropagation())}
    paintSel(s)}
  $('#selTxt').textContent=s.f>=0?selSpan(s).text:`Page ${s.p}`;
  document.querySelectorAll('#selbar [data-line]').forEach(b=>b.hidden=s.f<0);
  $('#selbar').hidden=false;
}
function hideSel(){sel=null;document.querySelectorAll('.selband,.selh').forEach(x=>x.remove());$('#selbar').hidden=true}
// place the band and its two drag handles around lines f..l
function paintSel(s){
  const d=s.pane.pages[s.p-1];if(!d||s.f<0)return;const sp=selSpan(s),k=s.pane.scale,b=d.querySelector('.selband');
  const top=sp.y*k-3,h=sp.hg*k+6;if(b){b.style.top=top+'px';b.style.height=h+'px'}
  const hf=d.querySelector('.selh-f'),hl=d.querySelector('.selh-l');if(hf)hf.style.top=top+'px';if(hl)hl.style.top=(top+h)+'px';
  $('#selTxt').textContent=sp.text;
}
// nearest line to a point on the page (page units), same rule as tapping
function lineAt(L,x,y){let best=-1,bd=1e9;L.forEach((l,j)=>{const top=l[0],bot=top+l[3]/10*1.3;let dy=y<top?top-y:y>bot?y-bot:0;if(x<l[2]-12)dy+=500;if(dy<bd){bd=dy;best=j}});return best}
// drag a handle up or down to take in more (or fewer) lines on this page
function selDrag(e){
  if(!sel||sel.f<0)return;e.preventDefault();e.stopPropagation();
  const h=e.currentTarget,s=sel,d=s.pane.pages[s.p-1],scr=s.pane.scr;let w=h.dataset.w,raf=0,lastY=e.clientY,lastX=e.clientX;
  try{h.setPointerCapture(e.pointerId)}catch(_){}
  h.classList.add('on');
  const upd=()=>{
    const r=d.getBoundingClientRect(),j=lineAt(s.lines,(lastX-r.left)/s.pane.scale,(lastY-r.top)/s.pane.scale);if(j<0)return;
    if(w==='l'){if(j<s.f){s.l=s.f;s.f=j;w='f'}else s.l=j}else{if(j>s.l){s.f=s.l;s.l=j;w='l'}else s.f=j}
    paintSel(s);
  };
  const auto=()=>{ // scroll the page while the finger is near the top or bottom
    raf=0;if(!scr)return;const r=scr.getBoundingClientRect(),bar=$('#selbar').getBoundingClientRect(),bot=Math.min(r.bottom,bar.top||r.bottom);
    let v=0;if(lastY>bot-50)v=Math.min(18,(lastY-(bot-50))/3);else if(lastY<r.top+50)v=-Math.min(18,((r.top+50)-lastY)/3);
    if(v){scr.scrollTop+=v;upd();raf=requestAnimationFrame(auto)}
  };
  const mv=ev=>{lastY=ev.clientY;lastX=ev.clientX;upd();if(!raf)raf=requestAnimationFrame(auto)};
  const up=()=>{h.classList.remove('on');h.removeEventListener('pointermove',mv);h.removeEventListener('pointerup',up);h.removeEventListener('pointercancel',up);if(raf)cancelAnimationFrame(raf);raf=0};
  h.addEventListener('pointermove',mv);h.addEventListener('pointerup',up);h.addEventListener('pointercancel',up);
}
async function putMark(m){marks.set(m.id,m);await tx('marks','readwrite',s=>s.put(m,m.id));panes.forEach(p=>{if(p.rec&&p.rec.id===m.bid)p.paintMarks(null,m.p)});paintTools()}
async function delMark(m){marks.delete(m.id);attDrop('m:'+m.id);await tx('marks','readwrite',s=>s.delete(m.id));panes.forEach(p=>{if(p.rec&&p.rec.id===m.bid)p.paintMarks(null,m.p)});paintTools()}
function markFromSel(kind){
  const s=sel,rec=s.pane.rec;
  if(kind==='page'||s.f<0)return{id:'m'+uid(),bid:rec.id,subject:rec.subject,p:s.p,y:0,hg:0,text:'',color:'none',note:'',pyq:[],card:null,created:Date.now(),kind:'page'};
  const sp=selSpan(s);
  const ex=[...marks.values()].find(m=>m.bid===rec.id&&m.p===s.p&&m.kind!=='page'&&Math.abs(m.y-sp.y)<3&&Math.abs(m.hg-sp.hg)<4);
  return ex||{id:'m'+uid(),bid:rec.id,subject:rec.subject,p:s.p,y:sp.y,hg:sp.hg,text:sp.text,color:'none',note:'',pyq:[],card:null,created:Date.now(),kind:'line'};
}
$('#selbar').addEventListener('click',async e=>{
  const b=e.target.closest('[data-s]');if(!b||!sel)return;const a=b.dataset.s;
  if(a==='x'){hideSel();return}
  if(a==='more'){if(sel.l+1<sel.lines.length){sel.l++;showSel(sel)}return}
  if(a==='all'){if(sel.lines.length){sel.f=0;sel.l=sel.lines.length-1;showSel(sel)}return}
  if(a==='speak'){const s=sel;hideSel();speakStart(s.pane,s.p,s.f>=0?s.lines[s.f][0]:0);return}
  const m=markFromSel(a==='page'?'page':'line');hideSel();
  if(a==='hl'){if(m.color==='none')m.color='yellow';await putMark(m);toast('Highlighted. Tap it to add a note, exam year or flashcard.');return}
  if(a==='page'){await putMark(m);toast('Page bookmarked');return}
  editMark(m,a);
});
function editMark(m,focus){
  const rec=lib.get(m.bid),isNew=!marks.has(m.id);let years=[...(m.pyq||[])];
  const yNow=new Date().getFullYear(),quick=[0,1,2,3,4,5].map(i=>String(yNow-i));
  const paintYears=()=>{const box=$('#mYears');if(box)box.innerHTML=years.map(y=>`<button type="button" class="ychip on" data-y="${esc(y)}">${esc(y)} ✕</button>`).join('')+quick.filter(y=>!years.includes(y)).map(y=>`<button type="button" class="ychip" data-y="${y}">+ ${y}</button>`).join('')};
  dialog(`<h2>${m.kind==='page'?'Bookmarked page':'Your mark'}</h2>
    ${m.kind==='page'?'':`<blockquote>${esc(m.text)}</blockquote>`}<p class="note" style="margin:0 0 12px">${esc(rec?rec.name:'')} · page ${m.p}</p>
    ${m.kind==='page'?'':`<p class="lbl">Highlight colour</p><div class="seg" id="mCol">${COLS.map(([k,n])=>`<button type="button" data-col="${k}" aria-pressed="${(m.color||'none')===k}"><i class="sw ${k}"></i>${n}</button>`).join('')}</div>`}
    <label class="lbl" for="mNote">Your note</label><textarea id="mNote" rows="3" placeholder="e.g. important for long question, see also page 210">${esc(m.note||'')}</textarea>
    <p class="lbl">Asked in exam (PYQ year)</p><div class="years" id="mYears"></div><div class="yrow"><input id="mYear" data-skip placeholder="Other year or exam, e.g. 2019 or NEET PG 2021"><button type="button" class="btn ghost sm" id="mYearAdd">Add</button></div>
    <label class="opt" style="margin-top:12px"><input type="checkbox" id="mViva" ${m.viva?'checked':''}><span>Viva / OSPE question</span><small>Goes into your viva list. Type the question an examiner may ask; this line is the answer.</small></label><input id="mVq" data-skip placeholder="e.g. What is Kussmaul sign? Where is it seen?" value="${esc(m.viva&&m.viva.q||'')}">
    ${m.kind==='page'?'':`<label class="opt" style="margin-top:12px"><input type="checkbox" id="mCard" ${m.card?'checked':''}><span>Make this a flashcard</span><small>The line becomes the answer. Type a question, or leave it empty and key words will be hidden.</small></label><input id="mQ" data-skip placeholder="Question (optional), e.g. Drug of choice for absence seizures?" value="${esc(m.card&&m.card.q||'')}">`}
    <div class="row">${isNew?'':'<button class="btn ghost left" data-rm>Delete</button>'}<button class="btn ghost" data-open>Open in book</button><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>`,
  ()=>{
    m.note=$('#mNote').value.trim();m.pyq=years;
    if(m.kind!=='page'){const c=document.querySelector('#mCol [aria-pressed=true]');m.color=c?c.dataset.col:'none';
      if($('#mCard').checked){m.card=m.card||{due:Date.now(),iv:0,n:0};m.card.q=$('#mQ').value.trim()}else m.card=null}
    m.viva=$('#mViva').checked?{q:$('#mVq').value.trim()}:null;
    putMark(m);if(lastResults)runSearch();if($('#study').classList.contains('open'))paintStudy();
  },()=>{delMark(m);if($('#study').classList.contains('open'))paintStudy()});
  paintYears();
  $('#dlgIn').onclick=e=>{
    const c=e.target.closest('[data-col]');if(c){document.querySelectorAll('#mCol button').forEach(b=>b.setAttribute('aria-pressed',b===c))}
    const y=e.target.closest('[data-y]');if(y){const v=y.dataset.y;years=years.includes(v)?years.filter(x=>x!==v):[...years,v].sort();paintYears()}
    if(e.target.id==='mYearAdd'){const v=$('#mYear').value.trim();if(v&&!years.includes(v)){years.push(v);years.sort()}$('#mYear').value='';paintYears()}
    if(e.target.closest('[data-open]')){$('#dlg').classList.remove('open');const r=lib.get(m.bid);if(r){closeStudy();openBook(r,{p:m.p,y:m.y,hg:m.hg||20,band:m.kind!=='page'})}}
  };
  if(focus==='viva'){$('#mViva').checked=true;$('#mVq').focus()}else if(focus==='note')$('#mNote').focus();else if(focus==='pyq')$('#mYear').focus();else if(focus==='card'&&$('#mCard')){$('#mCard').checked=true;$('#mQ').focus()}
}
let toastT=0;function toast(t){const el=$('#toast');el.textContent=t;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>el.hidden=true,2600)}

/* ================= read aloud ================= */
let speech={on:false};
function pickVoice(){const vs=speechSynthesis.getVoices();return vs.find(v=>/en[-_]IN/i.test(v.lang))||vs.find(v=>/en[-_]GB/i.test(v.lang))||vs.find(v=>/^en/i.test(v.lang))||null}
function stopSpeak(){speech.on=false;try{speechSynthesis.cancel()}catch(e){}document.querySelectorAll('.rd').forEach(x=>x.remove());$('#vSpeak').textContent='Read aloud'}
function speakToggle(){
  if(speech.on){stopSpeak();return}
  if(!('speechSynthesis' in window)){toast('Read aloud is not available on this device');return}
  try{speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(' '))}catch(e){}
  const p=activePane;if(!p||!p.rec)return;
  const cp=p.curPage(),t=p.target&&p.target.p===cp?p.target:{p:cp,y:0};speakStart(p,t.p,t.y);
}
async function speakStart(pane,p,y){
  if(!('speechSynthesis' in window)){toast('Read aloud is not available on this device');return}
  try{speechSynthesis.cancel()}catch(e){}
  const pg=await getPageRec(pane.rec,p-1);let j=0;if(pg){j=pg.ln.findIndex(l=>l[0]>=y-3);if(j<0)j=0}
  speech={on:true,pane,p,j};$('#vSpeak').textContent='Stop reading';speakNext();
}
async function speakNext(){
  const s=speech;if(!s.on)return;
  let pg=await getPageRec(s.pane.rec,s.p-1);
  while(pg&&s.j>=pg.ln.length){s.p++;s.j=0;if(s.p>s.pane.rec.pages){stopSpeak();return}pg=await getPageRec(s.pane.rec,s.p-1)}
  if(!pg||!s.on){stopSpeak();return}
  const L=pg.ln,B=s.pane.B,isNoise=l=>B&&l[4]===1&&B.noise.has(noiseKey(l[1]));
  let f=s.j,l=f,text='';
  for(;l<L.length;l++){if(isNoise(L[l]))continue;const t=L[l][1];text+=/[a-z]-$/i.test(t)?t.slice(0,-1):t+' ';if(text.length>160&&/[.:;?!]\s*$/.test(text))break;if(text.length>380)break}
  s.j=l+1;
  document.querySelectorAll('.rd').forEach(x=>x.remove());
  const d=s.pane.pages[s.p-1];
  if(d&&L[f]){const last=L[Math.min(l,L.length-1)],b=document.createElement('div');b.className='rd';b.style.top=(L[f][0]*s.pane.scale-3)+'px';b.style.height=((last[0]+last[3]/10*1.3-L[f][0])*s.pane.scale+6)+'px';d.appendChild(b);
    const top=d.offsetTop+L[f][0]*s.pane.scale,sc=s.pane.scr;if(top<sc.scrollTop+40||top>sc.scrollTop+sc.clientHeight-120)sc.scrollTop=top-100}
  if(!text.trim()){speakNext();return}
  const u=new SpeechSynthesisUtterance(text.trim());u.rate=prefs.rate||1;const v=pickVoice();if(v){u.voice=v;u.lang=v.lang}else u.lang='en-IN';
  u.onend=()=>{if(speech===s&&s.on)speakNext()};u.onerror=()=>{if(speech===s)stopSpeak()};
  speechSynthesis.speak(u);
}

/* ================= compare: second book side by side ================= */
function pickerHtml(){
  const ready=[...lib.values()].filter(r=>r.status==='ready');
  const order=[cur,...subjects.filter(s=>s!==cur)];
  const q=lastResults&&lastResults.q;
  let h=`<div class="picker"><h2>Open a second book beside this one</h2><p class="note" style="margin:0 0 12px">${q?`It opens at the best place for “${esc(q)}”.`:'Search a topic first and the second book opens at that topic.'}</p>`;
  for(const s of order){const bs=ready.filter(r=>r.subject===s);if(!bs.length)continue;
    h+=`<p class="sh">${esc(s)}</p>`+bs.map(r=>`<button class="pk" data-pk="${r.id}"><span class="chip" style="--c:${CATC[r.cat]||CATC.other}">${esc(catName(r.cat))}</span>${esc(r.name)}</button>`).join('')}
  return h+(ready.length?'':'<p class="msg">Add PDFs first.</p>')+'</div>';
}
function startCompare(){
  if(panes.length>1){removePane(panes[1]);$('#vCompare').setAttribute('aria-pressed','false');return}
  const p=addPane();$('#vCompare').setAttribute('aria-pressed','true');panes[0].relayout();
  p.nm.textContent='Choose a book';p.scr.innerHTML=pickerHtml();
}
async function openInPane(p,rec){
  let target={p:1,y:0},targets=[];
  if(lastResults){const words=lastResults.Q.words;
    const same=lastResults.topics.filter(o=>o.B.rec.id===rec.id).concat(lastResults.lines.filter(o=>o.B.rec.id===rec.id));
    targets=same.map(o=>toTarget(o,words));if(targets.length)target=targets[0];
    else{const B=await loadBook(rec);if(B){const r=await searchBook(B,lastResults.Q);const all=r.heads.concat(r.lines);targets=all.map(o=>toTarget(o,words));if(targets.length)target=targets[0]}}}
  p.rec=null;await openBook(rec,target,targets,p);
}

/* ================= study panel: marks, flashcards, tracker, PYQ, backup ================= */
let stTab='marks',stScope='sub',card=null,cardShow=false,trkFilter=-1;
function openStudy(tab){if(tab)stTab=tab;$('#study').classList.add('open');document.body.style.overflow='hidden';paintStudy()}
function closeStudy(){$('#study').classList.remove('open');if(!$('#vw').classList.contains('open'))document.body.style.overflow=''}
const inScope=subj=>stScope==='all'||subj===cur;
const markSubj=m=>{const r=lib.get(m.bid);return r?r.subject:m.subject};
function paintStudy(){
  document.querySelectorAll('#stTabs [data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===stTab));
  $('#stScope').innerHTML=`<button type="button" data-sc="sub" aria-pressed="${stScope==='sub'}">${esc(cur)}</button><button type="button" data-sc="all" aria-pressed="${stScope==='all'}">All subjects</button>`;
  $('#stScope').hidden=['backup','skills','proforma'].includes(stTab);
  const B=$('#stBody');
  if(stTab==='marks')B.innerHTML=marksHtml();
  else if(stTab==='cards')paintCards();
  else if(stTab==='track')B.innerHTML=trackHtml();
  else if(stTab==='pyq')B.innerHTML=pyqHtml();
  else if(stTab==='yt')B.innerHTML=ytHtml();
  else if(stTab==='viva')B.innerHTML=vivaListHtml();
  else if(stTab==='skills')B.innerHTML=skillsHtml();
  else if(stTab==='proforma')B.innerHTML=proformaHtml();
  else B.innerHTML=backupHtml();
  fillThumbs(B);
}
function marksHtml(){
  const ms=[...marks.values()].filter(m=>inScope(markSubj(m))).sort((a,b)=>b.created-a.created);
  if(!ms.length)return`<div class="empty"><b>No highlights, notes or bookmarks yet.</b><br>Open a book and tap any line. A bar appears at the bottom: Highlight, Note, Exam year, Flashcard, Bookmark page.</div>`;
  const by=new Map();for(const m of ms){const k=m.bid;if(!by.has(k))by.set(k,[]);by.get(k).push(m)}
  let h='';
  for(const[bid,arr]of by){const r=lib.get(bid);arr.sort((a,b)=>a.p-b.p||a.y-b.y);
    h+=`<div class="sect"><h3><span>${esc(r?r.name:'Book not in this library')}</span><small>${arr.length}</small></h3>${arr.map(m=>`<div class="arow"><button class="hit ln" data-mk="${m.id}"><span class="t"><i class="sw ${esc(m.color||'none')}"></i>${esc(m.kind==='page'?'Bookmarked page':m.text)}${m.note?`<br><em>${esc(m.note)}</em>`:''}</span><span class="pg">p. ${m.p}</span><span class="c">${m.card?'Flashcard ':''}${m.viva?'Viva ':''}${yearsTag(m.pyq)}</span></button>${attChip('m:'+m.id,m.kind==='page'?'Bookmarked page '+m.p:m.text.slice(0,120))}</div>${attThumbs('m:'+m.id)}`).join('')}</div>`}
  return h;
}
/* flashcards */
function clozeOf(text,skip){
  const ws=text.match(/[A-Za-z0-9][A-Za-z0-9\-]*/g)||[];
  const cand=[...new Set(ws.filter(w=>(/\d/.test(w)||w.length>=5)&&!STOP.has(w.toLowerCase())&&!SOFT.has(w.toLowerCase())&&!(skip&&skip.has(stem(w.toLowerCase())))))];
  cand.sort((a,b)=>(/\d/.test(b)?20:0)+(/^[A-Z]/.test(b)?3:0)+b.length-((/\d/.test(a)?20:0)+(/^[A-Z]/.test(a)?3:0)+a.length));
  const hide=new Set(cand.slice(0,Math.max(1,Math.min(3,Math.round(ws.length/7)))));
  return esc(text).replace(/[A-Za-z0-9][A-Za-z0-9\-]*/g,w=>hide.has(w)?`<span class="blank">${'_'.repeat(Math.min(12,w.length))}</span>`:w);
}
function dueCards(){const now=Date.now();return[...marks.values()].filter(m=>m.card&&m.card.due<=now&&inScope(markSubj(m))).sort((a,b)=>a.card.due-b.card.due)}
function paintCards(){
  const B=$('#stBody'),due=dueCards(),all=[...marks.values()].filter(m=>m.card&&inScope(markSubj(m)));
  if(!all.length){B.innerHTML=`<div class="empty"><b>No flashcards yet.</b><br>In a book, tap a line, then tap <b>Flashcard</b>. The line becomes the answer. Add your own question, or leave it empty and the key words are hidden for you to recall.</div>`;return}
  if(!card||!card.card||card.card.due>Date.now())card=due[0]||null,cardShow=false;
  if(!card){const next=all.map(m=>m.card.due).sort((a,b)=>a-b)[0];B.innerHTML=`<div class="empty"><b>All done for now.</b><br>${all.length} flashcard${all.length>1?'s':''}. The next one is due ${whenText(next)}.</div><button class="btn ghost sm" data-allnow type="button" style="margin-top:10px">Revise all ${all.length} now anyway</button>`;return}
  const r=lib.get(card.bid);
  B.innerHTML=`<p class="note" style="margin:0 0 10px">${due.length} due · ${all.length} total</p><div class="fc">
    <p class="lbl">${esc(r?r.name:'')} · page ${card.p} ${yearsTag(card.pyq)}</p>
    <div class="fq">${card.card.q?esc(card.card.q):clozeOf(card.text)}</div>
    ${cardShow?`<div class="fa">${esc(card.text)}${card.note?`<br><em>${esc(card.note)}</em>`:''}${attThumbs('m:'+card.id)}</div>
    <div class="row" style="justify-content:stretch"><button class="btn ghost" data-fc="0" style="flex:1">Didn't know</button><button class="btn" data-fc="1" style="flex:1">Knew it</button></div>
    <div class="row" style="justify-content:flex-start;margin-top:10px"><button class="btn ghost sm" data-fcopen type="button">Open this page</button>${attChip('m:'+card.id,card.text.slice(0,120))}</div>`:`<button class="btn wide" data-fcshow type="button">Show answer</button>`}
  </div>`;
  fillThumbs(B);
}
function whenText(t){const d=t-Date.now();if(d<=0)return'now';if(d<36e5)return`in ${Math.max(1,Math.round(d/6e4))} min`;if(d<864e5)return`in ${Math.round(d/36e5)} hours`;return`in ${Math.round(d/864e5)} days`}
async function gradeCard(ok){
  const c=card.card;
  if(ok){c.n=(c.n||0)+1;c.iv=c.iv?Math.min(180,Math.round(c.iv*2.5)):1;c.due=Date.now()+c.iv*864e5}
  else{c.n=0;c.iv=0;c.due=Date.now()+10*6e4}
  await putMark(card);card=null;cardShow=false;paintCards();
}
/* revision tracker */
const saveTopic=t=>{tracker.set(t.id,t);return tx('topics','readwrite',s=>s.put(t,t.id)).catch(()=>{})};
function trackHtml(){
  const ts=[...tracker.values()].filter(t=>inScope(t.subject)).sort((a,b)=>a.created-b.created);
  const cnt=[0,0,0,0];ts.forEach(t=>cnt[t.status]++);const done=ts.length?Math.round(100*(cnt[2]+cnt[3]+cnt[1]*0.5)/ts.length):0;
  let h=`<form class="addt" id="addT"><label class="lbl" for="tNew">Add cases to ${esc(cur)} (one per line, you can paste your case list)</label><textarea id="tNew" rows="3" placeholder="Mitral stenosis&#10;Hemiplegia&#10;Cirrhosis with portal hypertension"></textarea><button class="btn sm" type="submit">Add cases</button></form>`;
  if(!ts.length)return h+`<div class="empty" style="margin-top:12px"><b>Your case list is empty.</b><br>Add cases above, or tap “Add to case tracker” after searching a case.</div>`;
  h+=`<div class="prog"><div class="bar"><div style="width:${done}%"></div></div><p class="note" style="margin:6px 0 0">${ts.length} cases · ${cnt[0]} not seen · ${cnt[1]} seen · ${cnt[2]} presented · ${cnt[3]} revised</p></div>`;
  h+=`<div class="filters" style="margin-top:12px">${[[-1,'All'],...STATUS.map((s,i)=>[i,s])].map(([k,n])=>`<button type="button" data-tf="${k}" aria-pressed="${trkFilter===k}">${n}</button>`).join('')}</div>`;
  const list=ts.filter(t=>trkFilter<0||t.status===trkFilter);
  h+=`<ul class="trk">${list.map(t=>`<li class="st${t.status}"><button class="tn" data-tq="${t.id}">${esc(t.name)}${stScope==='all'?`<small> · ${esc(t.subject)}</small>`:''}<small>${t.last?' · last '+new Date(t.last).toLocaleDateString():''}</small></button><span>${yearsTag(t.pyq)}</span><button class="stb" data-ts="${t.id}" aria-label="Change status of ${esc(t.name)}">${esc(STATUS[t.status])}</button>${attChip('t:'+t.id,t.name)}<button class="x" data-tm="${t.id}" aria-label="More for ${esc(t.name)}">⋯</button></li>`).join('')}</ul>`;
  return h;
}
function editTopic(t){
  let years=[...(t.pyq||[])];
  dialog(`<h2>${esc(t.name)}</h2><label for="tName">Topic</label><input id="tName" value="${esc(t.name)}"><label for="tStat">Status</label><select id="tStat">${STATUS.map((s,i)=>`<option value="${i}"${i===t.status?' selected':''}>${s}</option>`).join('')}</select><label for="tY">Asked in exam (years, separated by commas)</label><input id="tY" data-skip value="${esc(years.join(', '))}" placeholder="e.g. 2019, 2022"><div class="row"><button class="btn ghost left" data-rm>Delete</button><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>`,
  ()=>{const n=$('#tName').value.trim();if(!n)return false;t.name=n;const st=+$('#tStat').value;if(st!==t.status){t.status=st;t.last=Date.now()}t.pyq=$('#tY').value.split(/[,;]+/).map(x=>x.trim()).filter(Boolean);saveTopic(t);paintStudy();if(lastResults)paintResults()},
  ()=>{tracker.delete(t.id);attDrop('t:'+t.id);tx('topics','readwrite',s=>s.delete(t.id)).catch(()=>{});paintStudy();if(lastResults)paintResults()});
}
/* PYQ list */
function pyqHtml(){
  const items=[];
  for(const m of marks.values())if(m.pyq&&m.pyq.length&&inScope(markSubj(m)))items.push({ys:m.pyq,m});
  for(const t of tracker.values())if(t.pyq&&t.pyq.length&&inScope(t.subject))items.push({ys:t.pyq,t});
  if(!items.length)return`<div class="empty"><b>No exam questions tagged yet.</b><br>Tag a year in two ways: in a book, tap a line and choose <b>Exam year</b>; or in the case tracker, tap ⋯ next to a case. Search results then show “Asked 2019” and you can filter to “Asked in exams”.</div>`;
  const by=new Map();for(const it of items)for(const y of it.ys){if(!by.has(y))by.set(y,[]);by.get(y).push(it)}
  const ys=[...by.keys()].sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));
  return`<p class="note" style="margin:0 0 10px">Topics and lines you tagged as asked in exams, newest first. Tap one to open it.</p>`+ys.map(y=>`<div class="sect"><h3><span>${esc(y)}</span><small>${by.get(y).length}</small></h3>${by.get(y).map(it=>it.m?`<div class="arow"><button class="hit ln" data-mk="${it.m.id}"><span class="t">${esc(it.m.kind==='page'?'Bookmarked page':it.m.text)}${it.m.note?`<br><em>${esc(it.m.note)}</em>`:''}</span><span class="pg">p. ${it.m.p}</span><span class="c"><b>${esc((lib.get(it.m.bid)||{}).name||'')}</b></span></button>${attChip('m:'+it.m.id,it.m.text.slice(0,120))}</div>`:`<div class="arow"><button class="hit" data-tq="${it.t.id}"><span class="t">${esc(it.t.name)}</span><span class="pg">Search →</span><span class="c">Case tracker · ${esc(STATUS[it.t.status])}</span></button>${attChip('t:'+it.t.id,it.t.name)}</div>`).join('')}</div>`).join('');
}
/* backup and settings */
function backupHtml(){
  const nm=marks.size,nt=tracker.size;
  return`<div class="sect pad"><h3><span>Back up</span></h3><div class="in">
    <p>Save a backup file to Files, iCloud Drive, Google Drive or your computer. Keep it safe in case the app is deleted or you change device.</p>
    <button class="btn wide" data-bk="notes" type="button">Back up my notes</button><p class="note">Highlights, notes, flashcards, exam years, bookmarks, viva questions, case tracker, proforma ticks and practised skills (${nm} marks, ${nt} cases). Small file.</p>
    <button class="btn ghost wide" data-bk="full" type="button" style="margin-top:14px">Back up everything except the PDFs</button><p class="note">Adds the search index of every book, so a new device can search at once without reading the books again. Larger file, about 1% of your PDFs. After restoring, choose the PDFs once to open them.</p>
  </div></div>
  <div class="sect pad"><h3><span>Restore</span></h3><div class="in"><p>Choose a backup file made by this app. Your current notes are kept; matching items are updated.</p><button class="btn ghost wide" id="rsBtn" type="button">Choose backup file</button><input type="file" id="rsFile" accept=".json,application/json,.mbbsbak" hidden><p class="note" id="rsMsg"></p></div></div>
  <div class="sect pad"><h3><span>App version</span></h3><div class="in"><p style="margin:0 0 8px">You have <b>version ${APP_VER}</b>. The app updates itself a minute or two after you upload new files to GitHub and reopen it.</p><button class="btn ghost sm" type="button" id="verChk">Check for update</button></div></div>
  <div class="sect pad"><h3><span>Appearance</span></h3><div class="in"><p class="lbl" style="margin:0 0 8px">Light or dark mode</p><div class="filters" role="group" aria-label="Light or dark mode">${[['auto','Same as iPad / phone'],['light','☀️ Light'],['dark','🌙 Dark']].map(([k,n])=>`<button type="button" data-theme="${k}" aria-pressed="${(prefs.theme||'auto')===k}">${n}</button>`).join('')}</div><p class="note">“Same as iPad / phone” follows your device’s own setting.</p></div></div>
  <div class="sect pad"><h3><span>Reading</span></h3><div class="in"><label class="lbl" for="rate">Read-aloud speed: <b id="rateV">${prefs.rate||1}×</b></label><input type="range" id="rate" min="0.6" max="1.6" step="0.1" value="${prefs.rate||1}" style="width:100%;accent-color:var(--brand2)"><p class="note">Night mode and Read aloud are buttons at the top of the reader.</p></div></div>`;
}
const B64=u=>{let s='';const C=0x8000;for(let i=0;i<u.length;i+=C)s+=String.fromCharCode.apply(null,u.subarray(i,i+C));return btoa(s)};
const UNB64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
const TA={Uint8Array,Uint16Array,Uint32Array,Int32Array,Float32Array,Float64Array};
const enc=(k,v)=>{if(ArrayBuffer.isView(v)&&TA[v.constructor.name])return{$ta:v.constructor.name,b:B64(new Uint8Array(v.buffer,v.byteOffset,v.byteLength))};return v};
const dec=(k,v)=>{if(v&&typeof v==='object'&&v.$ta&&TA[v.$ta]){const u=UNB64(v.b);return new TA[v.$ta](u.buffer,0,u.byteLength/TA[v.$ta].BYTES_PER_ELEMENT)}return v};
async function eachRecord(store,fn){
  let last=null;
  for(;;){
    const range=last==null?null:IDBKeyRange.lowerBound(last,true);
    const[keys,vals]=await Promise.all([tx(store,'readonly',s=>s.getAllKeys(range,50)),tx(store,'readonly',s=>s.getAll(range,50))]);
    if(!keys||!keys.length)return;for(let i=0;i<keys.length;i++)await fn(keys[i],vals[i]);last=keys[keys.length-1];
  }
}
let backupBlob=null;
async function makeBackup(kind){
  const msg=$('#stBody').querySelector(`[data-bk=${kind}]`);if(msg){msg.disabled=true;msg.textContent='Preparing…'}
  const parts=[],blobs=[];let size=0;
  const push=line=>{parts.push(line+'\n');size+=line.length;if(size>32e6){blobs.push(new Blob(parts));parts.length=0;size=0}};
  push(JSON.stringify({app:'mbbs-clinical-pro',v:1,kind,date:new Date().toISOString()}));
  const stores=kind==='full'?['kv','meta','marks','topics','heads','inv','pages']:['kv','meta','marks','topics'];
  let n=0;
  for(const st of stores)await eachRecord(st,async(k,v)=>{
    if(st==='meta'){const{_p,...r}=v;v=r}
    push(JSON.stringify({s:st,k,v},enc));if(++n%200===0){if(msg)msg.textContent=`Preparing… ${n}`;await tick()}
  });
  blobs.push(new Blob(parts));
  const d=new Date().toISOString().slice(0,10),name=`MBBS-Clinical-Pro-${kind==='full'?'full':'notes'}-${d}.json`;
  backupBlob=new File(blobs,name,{type:'application/json'});
  paintStudy();
  const canShare=!!(navigator.canShare&&navigator.canShare({files:[backupBlob]}));
  dialog(`<h2>Backup ready</h2><p>${esc(name)} · ${fmtSize(backupBlob.size)}</p><p class="note" style="margin:0 0 14px">${canShare?'Tap Save, then choose <b>Save to Files</b> (iPad) or Drive / Files (Android).':'Tap Download. The file goes to your Downloads folder.'}</p><div class="row"><button class="btn ghost" data-x>Close</button>${canShare?'<button class="btn" id="bkShare" type="button">Save</button>':''}<a class="btn" id="bkDl" download="${esc(name)}" href="#" style="display:inline-grid;place-items:center;text-decoration:none">Download</a></div>`,()=>{});
  const url=URL.createObjectURL(backupBlob);$('#bkDl').href=url;
  if(canShare){$('#bkDl').classList.add('ghost');$('#bkShare').onclick=()=>navigator.share({files:[backupBlob],title:name}).catch(()=>{})}
}
async function* readLines(file){
  const C=4*1024*1024,dec8=new TextDecoder();let rest='';
  for(let a=0;a<file.size;a+=C){rest+=dec8.decode(await file.slice(a,a+C).arrayBuffer(),{stream:a+C<file.size});const ls=rest.split('\n');rest=ls.pop();for(const l of ls)if(l.trim())yield l}
  if(rest.trim())yield rest;
}
async function restore(file){
  const m=$('#rsMsg');m.textContent='Reading backup…';
  let head=null,kind='notes',n=0,books=0;const batch=new Map(),idMap=new Map(),pendingMarks=[],pendingInk=[];
  const flush=async()=>{for(const[st,arr]of batch){if(!arr.length)continue;await tx(st,'readwrite',s=>{for(const[k,v]of arr)s.put(v,k)});arr.length=0}};
  try{
    for await(const line of readLines(file)){
      const o=JSON.parse(line,dec);
      if(!head){if(o.app!=='mbbs-clinical-pro')throw new Error('This is not a backup from MBBS Clinical Pro.');head=o;kind=o.kind;continue}
      let{s,k,v}=o;
      if(s==='kv'&&k==='inklb'&&Array.isArray(v)){pendingInk.push(['#lb',v]);continue}
      if(s==='kv'&&String(k).startsWith('ink:')){pendingInk.push([String(k).slice(4),v]);continue}
      if(s==='kv'){if(k==='subjects'&&Array.isArray(v)){for(const x of v)if(!subjects.includes(x))subjects.push(x);await saveSubjects()}if(k==='ui'&&v&&Array.isArray(v.boxes)){for(const b of v.boxes)if(!ui.boxes.some(x=>x.k===b.k))ui.boxes.push(b);if(!ui.order&&v.order)ui.order=v.order;saveUi();renderTools()}if(k==='ytl'&&Array.isArray(v)){for(const y of v)if(!ytl.some(x=>x.id===y.id))ytl.push(y);await saveYt()}if(k==='notes'&&v&&Array.isArray(v.folders)){for(const f of v.folders)if(!nfFolder(f.id))notes.folders.push(f);await saveNotes()}if(k==='clin'&&v){Object.assign(clin.skills,v.skills||{});for(const x of v.my||[])if(!clin.my.some(y=>y.id===x.id))clin.my.push(x);for(const[sk,L]of Object.entries(v.vids||{})){const h=clin.vids[sk]||(clin.vids[sk]=[]);for(const x of L)if(!h.some(y=>y.u===x.u))h.push(x)}for(const[sk,o]of Object.entries(v.ovr||{}))if(!clin.ovr[sk])clin.ovr[sk]=o;for(const[pk,pv]of Object.entries(v.pf||{}))clin.pf[pk]=pv;await saveClin()}continue}
      if(s==='meta'){
        const local=[...lib.values()].find(r=>r.id===v.id)||[...lib.values()].find(r=>r.size===v.size&&r.name===v.name);
        if(local){idMap.set(v.id,local.id);continue}
        if(kind!=='full')continue;
        if(v.where!=='link'){let ok=false;if(v.where==='opfs'&&OPFS)try{await OPFS.getFileHandle(v.id+'.pdf');ok=true}catch(e){}if(!ok)v.where='link'}
        lib.set(v.id,v);idMap.set(v.id,v.id);books++;if(!subjects.includes(v.subject))subjects.push(v.subject);
      }
      if(s==='marks'){v.bid=idMap.get(v.bid)||v.bid;marks.set(v.id,v)}
      if(s==='topics')tracker.set(v.id,v);
      if((s==='heads'||s==='inv'||s==='pages')){const bid=String(k).split(':')[0];if(idMap.get(bid)!==bid||![...lib.values()].some(r=>r.id===bid))continue}
      if(!batch.has(s))batch.set(s,[]);batch.get(s).push([k,v]);
      if(++n%100===0){await flush();m.textContent=`Restoring… ${n} items`;await tick()}
    }
    await flush();await saveSubjects();
    for(const[ob,v]of pendingInk){if(ob==='#lb'){for(const x of v){x.id=idMap.get(x.id)||x.id;if(!inkLb.some(y=>y.id===x.id&&y.p===x.p))inkLb.push(x)}await saveInkLb();continue}const bid=idMap.get(ob)||ob;if(!lib.has(bid)||!v||!v.p)continue;const cur=await inkLoad(bid);for(const[pg,L]of Object.entries(v.p)){const have=cur.p[pg]||(cur.p[pg]=[]);for(const st of L)if(!have.some(x=>x.i===st.i))have.push(st)}await tx('kv','readwrite',o=>o.put(cur,'ink:'+bid)).catch(()=>{})}
    bookCache.clear();chunkCache.clear();
    m.textContent=`Restored ${kind==='full'?books+' books, ':''}${marks.size} marks and ${tracker.size} topics in total.`;
    render();setStatus();paintTools();
  }catch(e){console.error(e);m.textContent='Could not restore: '+(e.message||e)}
}

/* ================= topic summary page ================= */
async function topicIntro(x){
  const B=x.B,h=x.h,heads=B.hd.heads.filter(o=>o.p>=h.p&&o.p<=h.p+1&&!(o.p===h.p&&o.y<=h.y+2)).sort((a,b)=>a.p-b.p||a.y-b.y),stop=heads[0];
  let text='';
  for(let p=h.p;p<=Math.min(B.rec.pages,h.p+1)&&text.length<700;p++){
    const pg=await getPageRec(B.rec,p-1);if(!pg)break;
    for(const l of pg.ln){
      if(p===h.p&&l[0]<=h.y+(h.hg||12)-2)continue;
      if(stop&&(p>stop.p||(p===stop.p&&l[0]>=stop.y-2)))return text;
      if(l[4]===1&&B.noise.has(noiseKey(l[1])))continue;
      text+=/[a-z]-$/i.test(l[1])?l[1].slice(0,-1):l[1]+' ';if(text.length>=700)break;
    }
  }
  return text.trim();
}
async function openSummary(){
  if(!lastResults)return;const{q,topics,lines,mine,trk}=lastResults;
  $('#sum').classList.add('open');document.body.style.overflow='hidden';$('#sumBody').innerHTML='<p class="msg">Collecting…</p>';
  const best=[],seen=new Set();for(const t of topics){if(seen.has(t.B.rec.id))continue;seen.add(t.B.rec.id);best.push(t);if(best.length>=5)break}
  const intros=[];for(const t of best.slice(0,3)){try{intros.push([t,await topicIntro(t)])}catch(e){}}
  const facts=lines.filter(x=>x.exact).slice(0,15);
  const tr=trk.find(t=>norm(t.name)===norm(q));
  const pyq=[...new Set(topics.concat(lines).flatMap(x=>x.pyq||[]).concat(mine.flatMap(m=>m.pyq||[])).concat(tr&&tr.pyq||[]))].sort();
  let h=`<h1>${esc(q)}</h1><p class="note" style="margin:0 0 16px">Summary from your library · ${new Date().toLocaleDateString()}${tr?` · ${esc(STATUS[tr.status])}`:''}${pyq.length?` · <b>Asked in ${pyq.map(esc).join(', ')}</b>`:''}</p>`;
  if(best.length)h+=`<h2>Where to read</h2><ol>${best.map(t=>`<li><b>${esc(t.B.rec.name)}</b> (${esc(catName(t.B.rec.cat))}): ${esc(t.h.t)}, page ${t.h.p}${t.h.ctx?` <span class="note">in ${esc(t.h.ctx)}</span>`:''}</li>`).join('')}</ol>`;
  for(const[t,tx_]of intros)if(tx_)h+=`<h2>Opening lines: ${esc(t.B.rec.name)}</h2><p>${esc(tx_)}${tx_.length>=700?'…':''}</p>`;
  if(facts.length)h+=`<h2>Key lines</h2><ul>${facts.map(x=>`<li>${esc(x.text)} <span class="note">(${esc(x.B.rec.name)}, p. ${x.p})</span></li>`).join('')}</ul>`;
  if(mine.length)h+=`<h2>Your highlights and notes</h2><ul>${mine.slice(0,20).map(m=>`<li>${esc(m.kind==='page'?'Bookmarked page':m.text)}${m.note?` <em>(${esc(m.note)})</em>`:''} <span class="note">(${esc((lib.get(m.bid)||{}).name||'')}, p. ${m.p})</span></li>`).join('')}</ul>`;
  if(!best.length&&!facts.length&&!mine.length)h+='<p>Nothing to summarise for this search yet.</p>';
  $('#sumBody').innerHTML=h;
}
function closeSummary(){$('#sum').classList.remove('open');if(!$('#vw').classList.contains('open')&&!$('#study').classList.contains('open'))document.body.style.overflow=''}

/* ================= voice search ================= */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let rec_=null;
if(SR){$('#mic').hidden=false;$('#mic').onclick=()=>{
  if(rec_){try{rec_.stop()}catch(e){}return}
  try{rec_=new SR();rec_.lang='en-IN';rec_.interimResults=true;rec_.maxAlternatives=1;
    rec_.onresult=e=>{let t='';for(const r of e.results)t+=r[0].transcript;$('#q').value=t.replace(/\.$/,'');clearTimeout(sTimer);sTimer=setTimeout(runSearch,250)};
    rec_.onend=()=>{rec_=null;$('#mic').classList.remove('on');$('#mic').setAttribute('aria-label','Search by voice')};
    rec_.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed')toast('Allow the microphone for this app in Settings to use voice search')};
    rec_.start();$('#mic').classList.add('on');$('#mic').setAttribute('aria-label','Stop listening');toast('Listening… say a topic');
  }catch(e){rec_=null;toast('Voice search is not available here')}
}}

/* ================= choosing index-only PDFs again ================= */
const toTarget=(x,words)=>x.h?{p:x.h.p,y:x.h.y,hg:x.h.hg||24,band:true,words}:{p:x.p,y:x.y,hg:x.hg,band:true,words,o:x.o};
const baseName=s=>String(s||'').replace(/\.pdf$/i,'').toLowerCase().replace(/[^a-z0-9]+/g,'');
let resumeFor=null;
function matchFiles(files,only){
  let n=0;
  for(const f of files){
    const cands=[...lib.values()].filter(r=>(r.where==='link'||r.where==='cases')&&(!only||r===only));
    let r=cands.find(r=>r.size===f.size&&baseName(r.fname||r.name)===baseName(f.name))||cands.find(r=>r.size===f.size)||(only&&files.length===1?only:null);
    if(r){mem.file.set(r.id,f);n++}
  }
  return n;
}
$('#relinkFile').onchange=e=>{
  const files=[...e.target.files];e.target.value='';if(!files.length)return;
  if(resumeFor){const r=resumeFor;resumeFor=null;if(matchFiles(files,r)){jobs.push({kind:'resume',rec:r,id:r.id,stage:'Waiting',done:0,total:0});render();runJobs()}return}
  if(relinkFor){const{pane,rec,target,targets}=relinkFor;relinkFor=null;matchFiles(files,rec);render();if(mem.file.has(rec.id)&&panes.includes(pane))openBook(rec,target,targets,pane);return}
  const n=matchFiles(files);render();dialog(`<h2>${n} PDF${n===1?'':'s'} ready to open</h2><p>${n?'They open from search results until you close the app.':'None of the chosen files matched an index-only book. Choose the same PDF files you added before.'}</p><div class="row"><button class="btn" data-ok>OK</button></div>`,()=>{});
};

/* ================= events ================= */
$('#tabs').addEventListener('click',e=>{const b=e.target.closest('.tab');if(!b)return;if(b.id==='addSubj'){askSubject();return}cur=b.dataset.s;render();runSearch()});
$('#shH').addEventListener('click',e=>{if(e.target.id==='delSubj'){const s=cur;dialog(`<h2>Remove “${esc(s)}”?</h2><p>This subject has no books. You can add it again any time with + Subject.</p><div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Remove</button></div>`,()=>{subjects=subjects.filter(x=>x!==s);if(!subjects.length)subjects=['Medicine'];saveSubjects();cur=subjects[0];render();runSearch()})}});
$('#q').addEventListener('input',()=>{clearTimeout(sTimer);sTimer=setTimeout(runSearch,300)});
$('#sform').addEventListener('submit',e=>{e.preventDefault();clearTimeout(sTimer);$('#q').blur();runSearch()});
const setScope=a=>{scopeAll=a;$('#scSub').setAttribute('aria-pressed',!a);$('#scAll').setAttribute('aria-pressed',a);runSearch()};
$('#scSub').onclick=()=>setScope(false);$('#scAll').onclick=()=>setScope(true);
$('#figBtn').onclick=()=>{figMode=!figMode;paintTools();catFilter='all';runSearch()};
$('#studyBtn').onclick=()=>openStudy();
$('#reviseBtn').onclick=()=>{card=null;openStudy('cards')};

$('#optCopy').onchange=e=>{prefs.copy=e.target.checked;savePrefs()};
$('#optOcr').onchange=e=>{prefs.ocr=e.target.checked;savePrefs()};
$('#addBtn').onclick=()=>$('#file').click();
$('#file').onchange=e=>{addFiles([...e.target.files]);e.target.value=''};
const drop=$('#drop');
['dragenter','dragover'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add('on')}));
['dragleave','drop'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove('on')}));
drop.addEventListener('drop',e=>addFiles([...e.dataTransfer.files]));
$('#shelf').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='impShare'){importFromCases('share');render();return}
  if(b.id==='impYes'){importFromCases('copy');render();return}
  if(b.id==='impNo'){prefs.noImport=true;savePrefs();render();return}
  if(b.id==='relinkAll'){relinkFor=null;resumeFor=null;$('#relinkFile').click();return}
  if(b.dataset.dismiss){const i=failed.findIndex(j=>j.id===b.dataset.dismiss);if(i>=0)failed.splice(i,1);render();return}
  if(b.dataset.open){openBook(lib.get(b.dataset.open),{p:1,y:0});return}
  if(b.dataset.resume){const r=lib.get(b.dataset.resume);if(jobs.some(j=>j.id===r.id))return;
    if(r.where==='link'&&!mem.file.has(r.id)){resumeFor=r;relinkFor=null;$('#relinkFile').click();return}
    jobs.push({kind:'resume',rec:r,id:r.id,stage:'Waiting',done:0,total:0});render();runJobs();return}
  if(b.dataset.edit)editBook(lib.get(b.dataset.edit));
});
function editBook(r){
  dialog(`<h2>${esc(r.name)}</h2><label for="eSub">Subject</label><select id="eSub">${subjects.map(s=>`<option${s===r.subject?' selected':''}>${esc(s)}</option>`).join('')}</select><label for="eCat">Type</label><select id="eCat">${CATS.map(c=>`<option value="${c.k}"${c.k===r.cat?' selected':''}>${c.n}</option>`).join('')}</select><div class="row"><button class="btn ghost left" data-rm>Remove book</button><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>`,()=>{
    if(r.nf&&r.subject!==$('#eSub').value)r.folder='';r.subject=$('#eSub').value;r.cat=$('#eCat').value;saveMeta(r);render();runSearch()},
    ()=>dialog(`<h2>Remove this book?</h2><p>“${esc(r.name)}”, its search index and your highlights in it will be deleted from this device. Your original PDF in Files is not touched.</p><div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Remove</button></div>`,()=>{if(jobs.some(j=>j.id===r.id&&j!==jobs[0]))jobs.splice(jobs.findIndex(j=>j.id===r.id),1);removeBook(r.id)}));
}
/* ================= lecture notes folders: per subject, with subfolders; PDFs inside are searchable ================= */
let notes={folders:[],files:[]};const nfAt={};let nfOpen=true,nfBox='lect',nfReopen=false;
const boxOf=x=>x.box||'lect';const atKey=()=>cur+'|'+nfBox;
const saveNotes=()=>tx('kv','readwrite',s=>s.put(notes,'notes')).catch(()=>{});
const nfFolder=id=>notes.folders.find(f=>f.id===id);
const nfKids=(subj,pid,box)=>notes.folders.filter(f=>f.subject===subj&&boxOf(f)===(box||nfBox)&&(f.parent||'')===(pid||'')).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
const nfPdfs=(subj,fid)=>[...lib.values()].filter(r=>r.nf&&r.subject===subj&&boxOf(r)===nfBox&&(r.folder||'')===(fid||''));
const nfOthers=(subj,fid)=>notes.files.filter(f=>f.subject===subj&&boxOf(f)===nfBox&&(f.folder||'')===(fid||''));
function nfDesc(id){const out=[id];for(let i=0;i<out.length;i++)for(const f of notes.folders)if(f.parent===out[i])out.push(f.id);return out}
function nfCount(subj,id){const ids=new Set(nfDesc(id));return [...lib.values()].filter(r=>r.nf&&r.subject===subj&&ids.has(r.folder)).length+notes.files.filter(f=>f.subject===subj&&ids.has(f.folder)).length+notes.folders.filter(f=>ids.has(f.parent)).length}
function nfPath(id){const p=[];let f=nfFolder(id);while(f){p.unshift(f);f=nfFolder(f.parent)}return p}
const nfIcon=n=>/\.(png|jpe?g|gif|webp|heic|heif)$/i.test(n)?'🖼️':/\.(pptx?|key)$/i.test(n)?'📊':/\.(docx?|pages|rtf|txt|md)$/i.test(n)?'📝':/\.(mp3|m4a|wav|aac)$/i.test(n)?'🎧':/\.(mp4|mov|m4v|webm)$/i.test(n)?'🎬':'📄';
function nfHtml(){
  const subj=cur;let at=nfAt[atKey()]||'';if(at&&!nfFolder(at))at=nfAt[atKey()]='';
  const path=nfPath(at),kids=nfKids(subj,at),pdfs=nfPdfs(subj,at).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true})),oth=nfOthers(subj,at).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
  let h=`<div class="nf">`;
  h+=`<nav class="crumb"><button data-nfgo="">📁 ${esc(boxName(nfBox))}</button>${path.map(f=>`<span>›</span><button data-nfgo="${f.id}">${esc(f.name)}</button>`).join('')}</nav>`;
  h+=`<div class="nfbtns"><button class="btn sm" data-nfadd>+ Add files here</button><button class="btn ghost sm" data-nfrec>🎙 Record</button><button class="btn ghost sm" data-nfnew>+ New folder</button>${at?`<button class="btn ghost sm" data-nfup>‹ Back</button><button class="btn ghost sm" data-nfmenu="${at}">Folder options</button>`:''}</div>`;
  if(!kids.length&&!pdfs.length&&!oth.length)h+=`<p class="note">${at?'This folder is empty.':nfBox==='lect'?`Your lecture PDFs for ${esc(subj)}. Make folders like “Unit 1” or “Dr Rao’s classes”, open one, and add PDFs, photos or slides. PDFs here are searchable like your books.`:nfBox!=='other'?`Your “${esc(boxName(nfBox))}” files for ${esc(subj)}. Make folders, open one, and add PDFs, photos or any file. PDFs here are searchable too.`:`Any other PDFs for ${esc(subj)}: standard books, Indian books, coaching notes, question banks. Make folders and add PDFs or any file. PDFs here are searchable too.`}</p>`;
  h+='<ul class="nfl">';
  for(const f of kids){const n=nfCount(subj,f.id);h+=`<li><button class="nfrow" data-nfgo="${f.id}"><i>📁</i><b>${esc(f.name)}</b><small>${n?n+' item'+(n>1?'s':''):'empty'}</small></button><button class="dots" data-nfmenu="${f.id}" aria-label="Folder options">⋯</button></li>`}
  for(const r of pdfs){const j=jobs.find(x=>x.rec===r||x.id===r.id);
    const st=j?`<span class="nfst" id="job-${r.id}"><span>${esc(j.stage)}…</span><div class="bar"><div></div></div></span>`:r.status==='ready'?`${r.pages} pages · searchable`:`Stopped at page ${Math.min(r.next,r.pages)} of ${r.pages||'?'}`;
    h+=`<li><button class="nfrow" ${r.status==='ready'?`data-open="${r.id}"`:`data-resume="${r.id}"`}><i>📕</i><b>${esc(r.name)}</b><small>${st}</small></button><button class="dots" data-nfpdf="${r.id}" aria-label="File options">⋯</button></li>`}
  for(const f of oth)h+=`<li><button class="nfrow" data-nfopen="${f.id}"><i>${nfIcon(f.name)}</i><b>${esc(f.name)}</b><small>${fmtSize(f.size||0)}</small></button><button class="dots" data-nffile="${f.id}" aria-label="File options">⋯</button></li>`;
  for(const j of jobs.filter(j=>j.kind==='new'&&j.nf&&j.subject===subj&&boxOf(j)===nfBox&&(j.folder||'')===at&&!j.rec))h+=`<li><span class="nfrow"><i>📕</i><b>${esc(j.file.name)}</b><small class="nfst" id="job-${j.id}"><span>Waiting…</span><div class="bar"><div></div></div></small></span></li>`;
  for(const j of failed.filter(j=>j.nf&&j.subject===subj&&boxOf(j)===nfBox&&(j.folder||'')===at))h+=`<li><span class="nfrow"><i>⚠️</i><b>${esc(j.file.name)}</b><small class="warn">${esc(j.err)}</small></span><button class="dots" data-dismiss="${j.id}">OK</button></li>`;
  return h+'</ul></div>';
}
function nfTotal(subj,box){return notes.folders.filter(f=>f.subject===subj&&boxOf(f)===box).length+[...lib.values()].filter(r=>r.nf&&r.subject===subj&&boxOf(r)===box).length+notes.files.filter(f=>f.subject===subj&&boxOf(f)===box).length}
function paintNotes(){
  for(const{k,n:nm}of boxList()){const b=$('#box_'+k);if(b){const n=nfTotal(cur,k);b.textContent=`📁 ${nm}${n?` (${n})`:''}`}}
  if(!$('#nfPanel').classList.contains('open'))return;
  $('#nfTitle').textContent=`${boxName(nfBox)} · ${cur}`;$('#nfBox').innerHTML=nfHtml();jobs.forEach(paintJob)}
function openNf(box){if(box)nfBox=box;$('#nfPanel').classList.add('open');document.body.style.overflow='hidden';paintNotes()}
function closeNf(){$('#nfPanel').classList.remove('open');if(!$('#vw').classList.contains('open')&&!$('#study').classList.contains('open'))document.body.style.overflow=''}
async function nfAddFiles(list){
  const subj=cur,box=nfBox,folder=nfAt[atKey()]||'',pdf=[];let n=0;
  for(const f of list){
    if(/\.pdf$/i.test(f.name)||f.type==='application/pdf'){pdf.push(f);continue}
    const id='n'+uid();toast(`Saving ${f.name}…`);
    try{const where=await storeFile(id,f,()=>{});notes.files.push({id,name:f.name,type:f.type||'',size:f.size,subject:subj,box,folder,where,added:Date.now()});n++}
    catch(e){toast(e&&e.name==='QuotaExceededError'?'Not enough space for '+f.name:'Could not save '+f.name)}
  }
  if(n){await saveNotes();toast(`${n} file${n>1?'s':''} added`)}
  if(list.length===1&&n===1){render();nfOpenFile(notes.files[notes.files.length-1])}
  for(const f of pdf)jobs.push({kind:'new',file:f,subject:subj,cat:box==='lect'?'lect':'other',copy:true,ocr:prefs.ocr,nf:true,box,folder,openNow:list.length===1,id:'b'+uid(),stage:'Waiting',done:0,total:0});
  render();if(pdf.length)runJobs();
}
async function nfBlob(f){
  let b=null;
  if(f.where==='opfs'&&OPFS)try{b=await(await OPFS.getFileHandle(f.id+'.pdf')).getFile()}catch(e){}
  if(!b)try{b=await tx('file','readonly',s=>s.get(f.id))}catch(e){}
  return b?new File([b],f.name,{type:f.type||b.type||''}):null;
}
const isImgName=(f,file)=>/^image\//.test((file&&file.type)||f.type||'')||/\.(png|jpe?g|gif|webp|heic|heif)$/i.test(f.name);
// a photo or PDF that is not a book: shown in the reader as a PDF, so you can zoom and write on it
async function attPdf(f){
  const file=await nfBlob(f);if(!file)return null;
  if(isPdfFile(file))return file;
  if(!isImgName(f,file))return null;
  const L=await getPdfLib(),doc=await L.PDFDocument.create();await insertFiles(doc,[file],0,()=>{});
  return new File([await doc.save()],f.name.replace(/\.[^.]+$/,'')+'.pdf',{type:'application/pdf'});
}
let afterReader=null;
async function openAttach(f,o){
  o=o||{};toast('Opening…');
  const rec={id:f.id,name:f.name.replace(/\.[^.]+$/,''),where:'att',att:f,subject:f.subject||cur};
  mem.file.delete(f.id);
  try{const pf=await storedFile(rec);if(!pf){toast('This file is missing. Add it again.');return}}catch(e){console.error(e);toast('Could not open '+f.name);return}
  $('#dlg').classList.remove('open');afterReader=o.back||null;$('#vw').classList.add('vtop');document.body.classList.add('rtop');
  await openBook(rec,{p:o.p||1,y:0});
  if(o.write&&!inkOn)setInk(true);else if(!inkOn)toast('Tap ✏️ Write to write or highlight on it');
}
async function nfOpenFile(f,back){
  const file=await nfBlob(f);if(!file){toast('This file is missing. Add it again.');return}
  const inFolder=notes.files.includes(f);
  if(isAudio(f,file)){playAudio(f,file);return}
  if(isVideo(f,file)&&document.createElement('video').canPlayType(file.type||'video/mp4')){playVideo(f,file);return}
  if(!inFolder&&(isPdfFile(file)||isImgName(f,file))){openAttach(f,{back});return}
  if(isImgName(f,file)){openImg(file,f,inFolder);return}
  const url=URL.createObjectURL(file),img=false,txt=/^text\//.test(file.type)||/\.(txt|md)$/i.test(f.name);
  const canShare=navigator.canShare&&navigator.canShare({files:[file]});
  let body=img?`<img class="nfimg" src="${url}" alt="${esc(f.name)}">`:txt?`<pre class="nftxt">${esc((await file.text()).slice(0,200000))}</pre>`:`<p>This kind of file (${esc(f.name.split('.').pop().toUpperCase())}) opens in another app. Tap <b>Open in…</b> and pick an app such as PowerPoint, Word, Keynote or Files.</p>`;
  dialog(`<h2>${esc(f.name)}</h2>${body}<div class="row">${canShare?'<button class="btn ghost" id="nfShare" type="button">Open in… / Share</button>':''}<a class="btn ghost" href="${url}" download="${esc(f.name)}">Save</a><button class="btn" data-x>Close</button></div>`,()=>{});
  const s=$('#nfShare');if(s)s.onclick=()=>navigator.share({files:[file],title:f.name}).catch(()=>{});
}
function nfFolderOpts(subj,except){const bad=new Set(except?nfDesc(except):[]);const out=[`<option value="">${esc(boxName(nfBox))} (top)</option>`];
  const walk=(pid,d)=>{for(const f of nfKids(subj,pid)){if(bad.has(f.id))continue;out.push(`<option value="${f.id}">${'— '.repeat(d)}${esc(f.name)}</option>`);walk(f.id,d+1)}};walk('',1);return out.join('')}
function nfNewFolder(){
  const subj=cur,parent=nfAt[atKey()]||'';
  dialog(`<h2>New folder</h2><label for="nfName">Folder name</label><input id="nfName" maxlength="60" placeholder="e.g. Unit 1 lectures"><div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Create</button></div>`,v=>{v=(v||'').trim();if(!v)return false;notes.folders.push({id:'f'+uid(),name:v,parent,subject:subj,box:nfBox,added:Date.now()});saveNotes();render()});
}
function nfFolderMenu(id){
  const f=nfFolder(id);if(!f)return;
  dialog(`<h2>📁 ${esc(f.name)}</h2><label for="nfName">Name</label><input id="nfName" maxlength="60" value="${esc(f.name)}"><label for="nfMove">Inside</label><select id="nfMove">${nfFolderOpts(f.subject,f.id)}</select><div class="row"><button class="btn ghost left" data-rm>Delete folder</button><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>`,
    v=>{v=(v||'').trim();if(!v)return false;f.name=v;f.parent=$('#nfMove').value;saveNotes();render()},
    ()=>{const n=nfCount(f.subject,f.id);
      dialog(`<h2>Delete “${esc(f.name)}”?</h2><p>${n?`Everything inside it (${n} item${n>1?'s':''}, including subfolders) will be deleted from this app. `:''}Your original files in Files or Photos are not touched.</p><div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Delete</button></div>`,()=>{nfDeleteFolder(f)})});
  const sel=$('#nfMove');if(sel)sel.value=f.parent||'';
}
async function nfDeleteFolder(f){
  const ids=new Set(nfDesc(f.id));
  for(const r of[...lib.values()])if(r.nf&&ids.has(r.folder)){const i=jobs.findIndex(j=>j.id===r.id);if(i>0)jobs.splice(i,1);await removeBook(r.id)}
  for(const x of notes.files.filter(x=>ids.has(x.folder)))await nfRemoveFile(x,true);
  notes.folders=notes.folders.filter(x=>!ids.has(x.id));
  for(const k of Object.keys(nfAt))if(ids.has(nfAt[k]))nfAt[k]=f.parent||'';
  await saveNotes();render();setStatus();
}
async function nfRemoveFile(f,quiet){
  notes.files=notes.files.filter(x=>x.id!==f.id);inkDrop(f.id);
  try{await tx('file','readwrite',s=>s.delete(f.id))}catch(e){}
  if(OPFS)try{await OPFS.removeEntry(f.id+'.pdf')}catch(e){}
  if(!quiet){await saveNotes();render();setStatus()}
}
function nfFileMenu(f,isPdf){
  const name=isPdf?f.name:f.name.replace(/\.[^.]+$/,''),ext=isPdf?'':(f.name.match(/\.[^.]+$/)||[''])[0];
  dialog(`<h2>${esc(f.name)}</h2><label for="nfName">Name</label><input id="nfName" maxlength="120" value="${esc(name)}"><label for="nfMove">Folder</label><select id="nfMove">${nfFolderOpts(f.subject)}</select><div class="row"><button class="btn ghost left" data-rm>Delete</button><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>`,
    v=>{v=(v||'').trim();if(!v)return false;f.folder=$('#nfMove').value;if(isPdf){f.name=v;saveMeta(f);runSearch()}else{f.name=v+ext;saveNotes()}render()},
    ()=>dialog(`<h2>Delete this file?</h2><p>“${esc(f.name)}” will be deleted from this app${isPdf?', with its search index and your highlights in it':''}. Your original file is not touched.</p><div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Delete</button></div>`,()=>{if(isPdf){const i=jobs.findIndex(j=>j.id===f.id);if(i>0)jobs.splice(i,1);removeBook(f.id)}else nfRemoveFile(f)}));
  const sel=$('#nfMove');if(sel)sel.value=f.folder||'';
}
$('#nfBox').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if('nfgo' in d){nfAt[atKey()]=d.nfgo;paintNotes();return}
  if('nfup' in d){const f=nfFolder(nfAt[atKey()]);nfAt[atKey()]=f?f.parent||'':'';paintNotes();return}
  if('nfadd' in d){$('#nfFile').click();return}
  if('nfrec' in d){startRecording({kind:'nf',subject:cur,box:nfBox,folder:nfAt[atKey()]||''});return}
  if('nfnew' in d){nfNewFolder();return}
  if(d.nfmenu){nfFolderMenu(d.nfmenu);return}
  if(d.nfopen){const f=notes.files.find(x=>x.id===d.nfopen);if(f)nfOpenFile(f);return}
  if(d.nffile){const f=notes.files.find(x=>x.id===d.nffile);if(f)nfFileMenu(f,false);return}
  if(d.nfpdf){const r=lib.get(d.nfpdf);if(r)nfFileMenu(r,true);return}
  if(d.open){nfReopen=true;closeNf();openBook(lib.get(d.open),{p:1,y:0});return}
  if(d.resume){const r=lib.get(d.resume);if(r&&!jobs.some(j=>j.id===r.id)){jobs.push({kind:'resume',rec:r,id:r.id,stage:'Waiting',done:0,total:0});render();runJobs()}return}
  if(d.dismiss){const i=failed.findIndex(j=>j.id===d.dismiss);if(i>=0)failed.splice(i,1);render();return}
});
$('#nfClose').onclick=closeNf;
$('#nfFile').onchange=e=>{const l=[...e.target.files];e.target.value='';if(l.length)nfAddFiles(l)};

/* ================= photos and files attached to study items; YouTube lecture links ================= */
let att={},ytl=[];let ytFilter='all',attKey=null,attLabel='';
const saveAtt=()=>tx('kv','readwrite',s=>s.put(att,'att')).catch(()=>{});
const saveYt=()=>tx('kv','readwrite',s=>s.put(ytl,'ytl')).catch(()=>{});
const attN=k=>(att[k]||[]).length;
const attChip=(k,label)=>`<button class="attb${attN(k)?' has':''}" type="button" data-att="${esc(k)}" data-attl="${esc(label||'')}" aria-label="Photos and files">📎 ${attN(k)||'+'}</button>`;
const attThumbs=k=>attN(k)?`<div class="attth" data-attth="${esc(k)}"></div>`:'';
const isImg=f=>/^image\//.test(f.type||'')||/\.(png|jpe?g|gif|webp|heic|heif)$/i.test(f.name);
const thumbUrls=new Map();
async function thumbUrl(f){if(thumbUrls.has(f.id))return thumbUrls.get(f.id);const b=await nfBlob(f);if(!b)return null;const u=URL.createObjectURL(b);thumbUrls.set(f.id,u);return u}
async function fillThumbs(root){
  for(const el of(root||document).querySelectorAll('[data-attth]')){
    const fs=att[el.dataset.attth]||[];let h='';
    for(const f of fs){if(isImg(f)){const u=await thumbUrl(f);h+=u?`<button type="button" class="tile" data-ao="${f.id}" data-ak="${esc(el.dataset.attth)}"><img src="${u}" alt="${esc(f.name)}"></button>`:''}else h+=`<button type="button" class="tile doc" data-ao="${f.id}" data-ak="${esc(el.dataset.attth)}"><i>${nfIcon(f.name)}</i><small>${esc(f.name)}</small></button>`}
    el.innerHTML=h;
  }
}
async function attDrop(k){const fs=att[k];if(!fs)return;delete att[k];for(const f of fs){inkDrop(f.id);try{await tx('file','readwrite',s=>s.delete(f.id))}catch(e){}if(OPFS)try{await OPFS.removeEntry(f.id+'.pdf')}catch(e){}}saveAtt()}
function attDialog(k,label){
  attKey=k;attLabel=label||attLabel;const fs=att[k]||[];
  dialog(`<h2>📎 Photos and files</h2>${attLabel?`<p class="note" style="margin:0 0 10px">${esc(attLabel)}</p>`:''}<div class="attth big" data-attth="${esc(k)}">${fs.length?'':'<p class="note">Nothing attached yet. Add a photo of your handwritten notes, a ward photo, an X-ray, slides or any file.</p>'}</div>${fs.length?`<ul class="attl">${fs.map(f=>`<li><button type="button" class="nfrow" data-ao="${f.id}" data-ak="${esc(k)}"><i>${nfIcon(f.name)}</i><b>${esc(f.name)}</b><small>${fmtSize(f.size||0)}</small></button><button type="button" class="dots" data-adel="${f.id}" aria-label="Delete ${esc(f.name)}">✕</button></li>`).join('')}</ul>`:''}<div class="row"><button class="btn ghost" type="button" data-arec>🎙 Record audio</button><button class="btn ghost" type="button" data-aadd>+ Add photo or file</button><button class="btn" data-x>Done</button></div>`,()=>{});
  fillThumbs($('#dlgIn'));
  $('#dlgIn').onclick=async e=>{
    if(e.target.closest('[data-aadd]')){$('#attFile').click();return}
    if(e.target.closest('[data-arec]')){startRecording({kind:'att',k});return}
    const o=e.target.closest('[data-ao]');if(o){const f=(att[o.dataset.ak]||[]).find(x=>x.id===o.dataset.ao);if(f){const ak=o.dataset.ak,al=attLabel;nfOpenFile(f,()=>attDialog(ak,al))}return}
    const d=e.target.closest('[data-adel]');if(d){const f=(att[k]||[]).find(x=>x.id===d.dataset.adel);if(!f)return;
      att[k]=att[k].filter(x=>x.id!==f.id);if(!att[k].length)delete att[k];await saveAtt();
      try{await tx('file','readwrite',s=>s.delete(f.id))}catch(_){}if(OPFS)try{await OPFS.removeEntry(f.id+'.pdf')}catch(_){}inkDrop(f.id);
      attDialog(k);attRefresh();return}
  };
}
function attRefresh(){if($('#study').classList.contains('open'))paintStudy()}
$('#attFile').onchange=async e=>{
  const l=[...e.target.files];e.target.value='';const k=attKey;if(!l.length||!k)return;let n=0;
  for(const f of l){const id='a'+uid();toast(`Saving ${f.name}…`);
    try{const where=await storeFile(id,f,()=>{});(att[k]||(att[k]=[])).push({id,name:f.name,type:f.type||'',size:f.size,where,added:Date.now()});n++}
    catch(err){toast(err&&err.name==='QuotaExceededError'?'Not enough space for '+f.name:'Could not save '+f.name)}}
  if(n){await saveAtt();toast(`${n} attached`)}
  attDialog(k);attRefresh();
};
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-att]');if(a&&!a.closest('#dlg')){e.preventDefault();e.stopPropagation();attDialog(a.dataset.att,a.dataset.attl);return}
  const o=e.target.closest('[data-ao]');if(o&&!o.closest('#dlg')){e.preventDefault();e.stopPropagation();const f=(att[o.dataset.ak]||[]).find(x=>x.id===o.dataset.ao);if(f)nfOpenFile(f)}
},true);

/* YouTube lecture links */
function ytIdOf(u){const m=String(u).match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/live\/|\/embed\/)([A-Za-z0-9_-]{11})/);return m?m[1]:null}
const firstUrl=s=>{const m=String(s).match(/https?:\/\/[^\s<>"']+/i);return m?m[0]:(/^(www\.|youtu|m\.youtube)/i.test(s.trim())?'https://'+s.trim():null)};
async function ytTitle(url){try{const c=new AbortController(),t=setTimeout(()=>c.abort(),5000);const r=await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(url),{signal:c.signal});clearTimeout(t);if(r.ok){const j=await r.json();return j.title||null}}catch(e){}return null}
function ytHtml(){
  const all=ytl.filter(y=>inScope(y.subject)).sort((a,b)=>b.added-a.added),nW=all.filter(y=>y.watched).length;
  const list=all.filter(y=>ytFilter==='all'||(ytFilter==='w'?y.watched:!y.watched));
  let h=`<form class="ytadd" id="ytAdd"><label class="lbl" for="ytUrl">Add an important lecture to ${esc(cur)}: in YouTube tap Share › Copy link, then paste it here</label><input id="ytUrl" placeholder="Paste the YouTube link" autocomplete="off" inputmode="url"><input id="ytTitle" placeholder="Title or topic (optional), e.g. Inguinal hernia examination" autocomplete="off"><button class="btn sm" type="submit">Add link</button></form>`;
  if(!all.length)return h+`<div class="empty" style="margin-top:12px"><b>No lecture links yet.</b><br>Save the YouTube lectures you want to watch or revise. They also show up when you search that topic.</div>`;
  h+=`<div class="filters" style="margin-top:12px">${[['all',`All (${all.length})`],['t',`To watch (${all.length-nW})`],['w',`Watched (${nW})`]].map(([k,n])=>`<button type="button" data-ytf="${k}" aria-pressed="${ytFilter===k}">${n}</button>`).join('')}</div>`;
  h+=`<ul class="ytl">${list.map(y=>{const id=ytIdOf(y.url);return`<li class="${y.watched?'w':''}"><a class="ytlink" href="${esc(y.url)}" target="_blank" rel="noopener">${id?`<img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy">`:'<span class="ytph">▶</span>'}<span><b>${esc(y.title)}</b><small>${stScope==='all'?esc(y.subject)+' · ':''}${y.note?esc(y.note):''}${y.watched?' ✓ watched':''}</small></span></a><div class="ytbtns"><button type="button" class="btn ghost sm" data-ytw="${y.id}">${y.watched?'Watched ✓':'Mark watched'}</button><button type="button" class="btn ghost sm" data-yttr="${y.id}">📝 Transcript${y.tr?' ✓':''}</button>${attChip('y:'+y.id,y.title)}<button type="button" class="dots" data-yte="${y.id}" aria-label="Edit">⋯</button></div></li>`}).join('')}</ul>`;
  return h;
}
function ytEdit(y){
  dialog(`<h2>Lecture link</h2><label for="yT">Title</label><input id="yT" value="${esc(y.title)}"><label for="yU">Link</label><input id="yU" data-skip value="${esc(y.url)}" inputmode="url"><label for="yS">Subject</label><select id="yS">${subjects.map(s=>`<option${s===y.subject?' selected':''}>${esc(s)}</option>`).join('')}</select><label for="yN">Note (optional)</label><input id="yN" data-skip value="${esc(y.note||'')}" placeholder="e.g. watch from 12:30, best for viva"><div class="row"><button class="btn ghost left" data-rm>Delete</button><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>`,
    ()=>{const t=$('#yT').value.trim(),u=firstUrl($('#yU').value);if(!t||!u)return false;y.title=t;y.url=u;y.subject=$('#yS').value;y.note=$('#yN').value.trim();saveYt();paintStudy();if(lastResults)paintResults()},
    ()=>{ytl=ytl.filter(x=>x!==y);saveYt();attDrop('y:'+y.id);paintStudy();if(lastResults)paintResults()});
}
function matchYt(Q){const out=[];for(const y of ytl){if(!(scopeAll||y.subject===cur))continue;const S=' '+toks(y.title+' '+(y.note||'')+' '+(y.tr||'')).join(' ')+' ';if(Q.slots.every(s=>slotIn(S,s)))out.push(y)}return out}
$('#stBody').addEventListener('click',e=>{
  const t=e.target;
  const f=t.closest('[data-ytf]');if(f){ytFilter=f.dataset.ytf;paintStudy();return}
  const w=t.closest('[data-ytw]');if(w){const y=ytl.find(x=>x.id===w.dataset.ytw);if(y){y.watched=!y.watched;saveYt();paintStudy()}return}
  const tr=t.closest('[data-yttr]');if(tr){const y=ytl.find(x=>x.id===tr.dataset.yttr);if(y)transcriptDialog(y.title,y.url,y.tr,v=>{y.tr=v;saveYt();paintStudy()});return}
  const ed=t.closest('[data-yte]');if(ed){const y=ytl.find(x=>x.id===ed.dataset.yte);if(y)ytEdit(y);return}
});
$('#stBody').addEventListener('submit',async e=>{if(e.target.id!=='ytAdd')return;e.preventDefault();
  const u=firstUrl($('#ytUrl').value);if(!u){toast('Paste a link that starts with https://');$('#ytUrl').focus();return}
  if(ytl.some(y=>y.url===u&&y.subject===cur)){toast('This link is already saved');return}
  let title=$('#ytTitle').value.trim();const y={id:'y'+uid(),url:u,title:title||'YouTube lecture',subject:cur,note:'',added:Date.now(),watched:false};
  ytl.push(y);await saveYt();paintStudy();toast('Lecture link saved');
  if(!title){const t=await ytTitle(u);if(t){y.title=t;saveYt();if(stTab==='yt')paintStudy()}}
});

/* ================= your own folder buttons, and arranging the top buttons ================= */
let ui={boxes:[],order:null};
const saveUi=()=>tx('kv','readwrite',s=>s.put(ui,'ui')).catch(()=>{});
const boxList=()=>[{k:'lect',n:'Lecture PDFs'},{k:'other',n:'Other PDFs'},...ui.boxes];
const boxName=k=>(boxList().find(b=>b.k===k)||{n:'Folder'}).n;
const TOOL_STATIC={fig:'#figBtn',ospe:'#ospeBtn',study:'#studyBtn',revise:'#reviseBtn',quiz:'#quizBtn'};
const TOOL_NAME={fig:'Figures and spotters',ospe:'OSPE skills',study:'My study',revise:'Flashcards',quiz:'Spotter quiz'};
function toolOrder(){
  const all=[...boxList().map(b=>'box:'+b.k),...Object.keys(TOOL_STATIC)];
  const o=(ui.order||[]).filter(x=>all.includes(x));
  for(const x of all)if(!o.includes(x)){if(x.startsWith('box:')){let i=-1;o.forEach((y,j)=>{if(y.startsWith('box:'))i=j});o.splice(i+1,0,x)}else o.push(x)}
  return o;
}
function renderTools(){
  const T=$('.tools');T.querySelectorAll('.tl.box').forEach(b=>b.remove());
  T.appendChild($('#toolAdd'));
  for(const id of toolOrder()){let el;
    if(id.startsWith('box:')){const k=id.slice(4);el=document.createElement('button');el.type='button';el.className='tl box';el.dataset.box=k;el.id='box_'+k}
    else el=$(TOOL_STATIC[id]);
    if(el)T.appendChild(el)}
  T.appendChild($('#toolArr'));paintNotes();
}
$('.tools').addEventListener('click',e=>{const b=e.target.closest('[data-box]');if(b)openNf(b.dataset.box)});
$('#toolAdd').onclick=()=>dialog(`<h2>New folder button</h2><p class="note" style="margin:0 0 10px">It appears next to Lecture PDFs. Each subject keeps its own files in it, with subfolders, and you can add PDFs, photos or any file.</p><label for="tbName">Name</label><input id="tbName" maxlength="30" placeholder="e.g. Spotters, X-rays, Charts, Instruments"><div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Create</button></div>`,v=>{
  v=(v||'').trim();if(!v)return false;const k='c'+uid();ui.boxes.push({k,n:v});saveUi();renderTools();setTimeout(()=>openNf(k),50)});
function arrange(){
  const o=toolOrder(),nameOf=id=>id.startsWith('box:')?'📁 '+boxName(id.slice(4)):TOOL_NAME[id];
  dialog(`<h2>Arrange buttons</h2><p class="note" style="margin:0 0 10px">Move buttons left or right. The order is saved.</p><ul class="arr">${o.map((id,i)=>{const k=id.startsWith('box:c')?id.slice(4):null;return`<li><span>${esc(nameOf(id))}</span><button type="button" data-mv="${i}:-1" ${i===0?'disabled':''} aria-label="Move left">◀</button><button type="button" data-mv="${i}:1" ${i===o.length-1?'disabled':''} aria-label="Move right">▶</button>${k?`<button type="button" data-bren="${k}" aria-label="Rename">✎</button><button type="button" data-bdel="${k}" aria-label="Delete">🗑</button>`:'<i></i><i></i>'}</li>`}).join('')}</ul><div class="row"><button class="btn ghost left" type="button" data-arreset>Reset order</button><button class="btn" data-x>Done</button></div>`,()=>{});
  $('#dlgIn').onclick=e=>{
    const m=e.target.closest('[data-mv]');if(m){const[i,d]=m.dataset.mv.split(':').map(Number);const j=i+d;if(j<0||j>=o.length)return;[o[i],o[j]]=[o[j],o[i]];ui.order=o;saveUi();renderTools();arrange();return}
    if(e.target.closest('[data-arreset]')){ui.order=null;saveUi();renderTools();arrange();return}
    const r=e.target.closest('[data-bren]');if(r){const b=ui.boxes.find(x=>x.k===r.dataset.bren);if(!b)return;
      dialog(`<h2>Rename</h2><label for="tbName">Name</label><input id="tbName" maxlength="30" value="${esc(b.n)}"><div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>`,v=>{v=(v||'').trim();if(!v)return false;b.n=v;saveUi();renderTools();setTimeout(arrange,50)});return}
    const dl=e.target.closest('[data-bdel]');if(dl){const b=ui.boxes.find(x=>x.k===dl.dataset.bdel);if(!b)return;
      const n=subjects.reduce((a,s)=>a+nfTotal(s,b.k),0);
      dialog(`<h2>Delete “${esc(b.n)}”?</h2><p>${n?`Its ${n} folder${n>1?'s and files':' or file'} in every subject will be deleted from this app. `:''}Your original files are not touched.</p><div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Delete</button></div>`,()=>{deleteBox(b.k)});return}
  };
}
async function deleteBox(k){
  for(const f of notes.folders.filter(f=>boxOf(f)===k&&!f.parent))await nfDeleteFolder(f);
  for(const r of[...lib.values()])if(r.nf&&boxOf(r)===k){const i=jobs.findIndex(j=>j.id===r.id);if(i>0)jobs.splice(i,1);await removeBook(r.id)}
  for(const f of notes.files.filter(f=>boxOf(f)===k))await nfRemoveFile(f,true);
  notes.folders=notes.folders.filter(f=>boxOf(f)!==k);await saveNotes();
  ui.boxes=ui.boxes.filter(b=>b.k!==k);if(ui.order)ui.order=ui.order.filter(x=>x!=='box:'+k);saveUi();
  if(nfBox===k)closeNf();renderTools();render();setStatus();
}
$('#toolArr').onclick=arrange;

/* ================= picture viewer with zoom ================= */
let iv={f:null,file:null,url:null,z:1,fromFolder:false};
function ivSize(){const img=$('#ivImg'),s=$('#ivScr');if(!img.naturalWidth)return;const fit=Math.min(s.clientWidth/img.naturalWidth,s.clientHeight/img.naturalHeight);img.style.width=Math.max(40,img.naturalWidth*fit*iv.z)+'px';$('#ivPct').textContent=Math.round(iv.z*100)+'%'}
function ivZoom(z,cx,cy){
  const s=$('#ivScr'),img=$('#ivImg'),r=s.getBoundingClientRect();cx=cx==null?s.clientWidth/2:cx;cy=cy==null?s.clientHeight/2:cy;
  const ow=img.offsetWidth,ol=img.offsetLeft,ot=img.offsetTop,px=(s.scrollLeft+cx-ol)/ow,py=(s.scrollTop+cy-ot)/(img.offsetHeight||1);
  iv.z=Math.max(0.5,Math.min(8,z));ivSize();
  s.scrollLeft=img.offsetLeft+px*img.offsetWidth-cx;s.scrollTop=img.offsetTop+py*img.offsetHeight-cy;
}
async function openImg(file,f,fromFolder){
  if(iv.url)URL.revokeObjectURL(iv.url);
  iv={f,file,url:URL.createObjectURL(file),z:1,fromFolder};
  $('#ivName').textContent=f.name;$('#ivPdf').hidden=!fromFolder;
  $('#ivShare').hidden=!(navigator.canShare&&navigator.canShare({files:[file]}));
  const img=$('#ivImg');img.onload=()=>{ivSize();$('#ivScr').scrollTop=0;$('#ivScr').scrollLeft=0};img.src=iv.url;
  $('#imgv').classList.add('open');document.body.style.overflow='hidden';
}
function closeImg(){$('#imgv').classList.remove('open');$('#ivImg').removeAttribute('src');if(iv.url)URL.revokeObjectURL(iv.url);iv.url=null;
  if(!$('#vw').classList.contains('open')&&!$('#study').classList.contains('open')&&!$('#nfPanel').classList.contains('open'))document.body.style.overflow=''}
$('#ivClose').onclick=closeImg;$('#ivIn').onclick=()=>ivZoom(iv.z*1.4);$('#ivOut').onclick=()=>ivZoom(iv.z/1.4);$('#ivFit').onclick=()=>ivZoom(1);
$('#ivShare').onclick=()=>navigator.share({files:[iv.file],title:iv.f.name}).catch(()=>{});
$('#ivPdf').onclick=()=>imageToPdf(iv.f,iv.file);
$('#ivWrite').onclick=()=>{const f=iv.f;closeImg();openAttach(f,{write:true,back:()=>nfOpenFile(f)})};
window.addEventListener('resize',()=>{if($('#imgv').classList.contains('open'))ivSize()});
(()=>{const s=$('#ivScr');let st=null,lastTap=0;
  s.addEventListener('touchstart',e=>{if(e.touches.length===2){const[a,b]=e.touches,r=s.getBoundingClientRect();st={d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),z:iv.z,cx:(a.clientX+b.clientX)/2-r.left,cy:(a.clientY+b.clientY)/2-r.top}}
    else if(e.touches.length===1){const t=Date.now();if(t-lastTap<300){const r=s.getBoundingClientRect();ivZoom(iv.z>1.2?1:2.5,e.touches[0].clientX-r.left,e.touches[0].clientY-r.top);lastTap=0}else lastTap=t}},{passive:true});
  s.addEventListener('touchmove',e=>{if(st&&e.touches.length===2){e.preventDefault();const[a,b]=e.touches;ivZoom(st.z*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/st.d,st.cx,st.cy)}},{passive:false});
  s.addEventListener('touchend',e=>{if(e.touches.length<2)st=null});
  s.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();const r=s.getBoundingClientRect();ivZoom(iv.z*(e.deltaY<0?1.1:0.9),e.clientX-r.left,e.clientY-r.top)},{passive:false});
})();
document.addEventListener('gesturestart',e=>{if(e.target.closest&&(e.target.closest('#ivScr')||e.target.closest('.scr')))e.preventDefault()});

/* ================= pinch to zoom in the PDF reader ================= */
function pinchable(pane){
  const s=pane.scr;let st=null;
  s.addEventListener('touchstart',e=>{if(e.touches.length===2&&pane.doc){const[a,b]=e.touches,r=s.getBoundingClientRect();st={d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),cx:(a.clientX+b.clientX)/2-r.left,cy:(a.clientY+b.clientY)/2-r.top,k:1,mx:(a.clientX+b.clientX)/2,my:(a.clientY+b.clientY)/2};s.style.transformOrigin=`${st.cx}px ${st.cy}px`}},{passive:true});
  s.addEventListener('touchmove',e=>{if(!st||e.touches.length!==2)return;e.preventDefault();const[a,b]=e.touches;const mx=(a.clientX+b.clientX)/2,my=(a.clientY+b.clientY)/2;s.scrollTop-=(my-st.my)/st.k;s.scrollLeft-=(mx-st.mx)/st.k;st.mx=mx;st.my=my;let k=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/st.d;if(Math.abs(k-1)<0.06)k=1;st.k=Math.max(0.5/pane.zoom,Math.min(4/pane.zoom,k));s.style.transform=st.k===1?'':`scale(${st.k})`},{passive:false});
  const end=e=>{if(!st||e.touches.length>=2)return;const k=st.k,cx=st.cx,cy=st.cy;st=null;s.style.transform='';if(Math.abs(k-1)<0.04)return;
    const ya=s.scrollTop+cy,xf=(s.scrollLeft+cx)/(s.scrollWidth||1);let i=0;while(i+1<pane.pages.length&&pane.pages[i+1].offsetTop<=ya)i++;
    const d0=pane.pages[i],fr=d0?(ya-d0.offsetTop)/(d0.offsetHeight||1):0;
    pane.zoom=Math.max(0.5,Math.min(4,pane.zoom*k));pane.layout();
    const d=pane.pages[i];if(d){s.scrollTop=d.offsetTop+fr*d.offsetHeight-cy;s.scrollLeft=xf*s.scrollWidth-cx}};
  s.addEventListener('touchend',end);s.addEventListener('touchcancel',end);
}

/* ================= add pages to a PDF, turn a photo into a PDF ================= */
const isPdfFile=f=>/\.pdf$/i.test(f.name)||f.type==='application/pdf';
const canEdit=rec=>rec&&(rec.where==='opfs'||rec.where==='idb');
async function imgJpeg(file){
  let src=null,w=0,h=0;
  try{src=await createImageBitmap(file,{imageOrientation:'from-image'});w=src.width;h=src.height}catch(e){
    src=await new Promise((res,rej)=>{const i=new Image(),u=URL.createObjectURL(file);i.onload=()=>{URL.revokeObjectURL(u);res(i)};i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('Could not read the picture '+file.name))};i.src=u});w=src.naturalWidth;h=src.naturalHeight}
  const k=Math.min(1,2200/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(src,0,0,c.width,c.height);
  const b=await new Promise(r=>c.toBlob(r,'image/jpeg',0.85));c.width=0;
  return{bytes:new Uint8Array(await b.arrayBuffer()),w:Math.round(w*k),h:Math.round(h*k)};
}
async function getPdfLib(){if(!window.PDFLib)await loadScript('pdf-lib.min.js');return window.PDFLib}
async function insertFiles(doc,files,at,msg){
  let added=0;
  for(const f of files){msg(`Adding ${f.name}…`);
    if(isPdfFile(f)){const o=await PDFLib.PDFDocument.load(await f.arrayBuffer(),{ignoreEncryption:true});const ps=await doc.copyPages(o,o.getPageIndices());for(const pg of ps){doc.insertPage(at++,pg);added++}}
    else{const im=await imgJpeg(f);const e=await doc.embedJpg(im.bytes);const W=595,H=Math.round(W*im.h/im.w);const pg=doc.insertPage(at++,[W,H]);pg.drawImage(e,{x:0,y:0,width:W,height:H});added++}
    await tick();
  }
  return added;
}
let addPgFor=null;
$('#vAddPg').onclick=async()=>{
  const pane=activePane||panes[0],rec=pane&&pane.rec;if(!rec)return;
  if(!canEdit(rec)){dialog(`<h2>Can't add pages here</h2><p>${rec.where==='cases'?'This PDF belongs to the MBBS Cases app.':'Only the search index of this PDF is kept in the app.'} Add it again with “Keep a copy inside the app” turned on to add pages.</p><div class="row"><button class="btn" data-x>OK</button></div>`,()=>{});return}
  if(jobs.some(j=>j.id===rec.id)){
    let stop=false;dialog(`<h2>One moment…</h2><p>Finishing reading this PDF first. It goes on by itself.</p><div class="row"><button class="btn ghost" data-x>Cancel</button></div>`,()=>{});
    $('#dlg').addEventListener('click',e=>{if(e.target.closest('[data-x]')||e.target===$('#dlg'))stop=true},{once:true});
    while(jobs.some(j=>j.id===rec.id)&&!stop)await new Promise(r=>setTimeout(r,400));
    if(stop||!$('#dlg').classList.contains('open'))return;
  }
  const p=pane.curPage(),n=pane.pages.length;
  dialog(`<h2>Add pages</h2><p class="note" style="margin:0 0 12px">To “${esc(rec.name)}”. Choose PDFs, photos or scans (you can pick several). Where should the new pages go?</p><div class="row" style="justify-content:stretch;flex-wrap:wrap"><button class="btn ghost" type="button" data-apw="${p}" style="flex:1">After page ${p}</button><button class="btn" type="button" data-apw="${n}" style="flex:1">At the end (after page ${n})</button></div><div class="row"><button class="btn ghost" data-x>Cancel</button></div>`,()=>{});
  $('#dlgIn').onclick=e=>{const b=e.target.closest('[data-apw]');if(!b)return;addPgFor={rec,pane,after:+b.dataset.apw};$('#dlg').classList.remove('open');$('#addPgFile').click()};
};
$('#addPgFile').onchange=e=>{const l=[...e.target.files];e.target.value='';if(l.length&&addPgFor)addPages(addPgFor,l)};
async function addPages({rec,pane,after},files){
  dialog(`<h2>Adding pages…</h2><p id="apMsg">Getting ready…</p>`,()=>false);const msg=t=>{const m=$('#apMsg');if(m)m.textContent=t};
  try{
    const L=await getPdfLib(),src=await storedFile(rec);if(!src)throw new Error('This PDF is missing.');
    msg('Opening the PDF…');const doc=await L.PDFDocument.load(await src.arrayBuffer(),{ignoreEncryption:true});
    after=Math.max(0,Math.min(after,doc.getPageCount()));
    const added=await insertFiles(doc,files,after,msg);if(!added)throw new Error('No pages could be read from those files.');
    msg('Saving…');const out=await doc.save(),file=new File([out],rec.fname||rec.name+'.pdf',{type:'application/pdf'});
    if(await freeSpace()<file.size*1.1+50e6)throw Object.assign(new Error('Not enough space on this device.'),{name:'QuotaExceededError'});
    if(pane.rec===rec)pane.rec=null;
    if(docCache.has(rec.id)){try{docCache.get(rec.id).destroy()}catch(_){}docCache.delete(rec.id)}
    mem.file.delete(rec.id);bookCache.delete(rec.id);for(const k of[...chunkCache.keys()])if(k.startsWith(rec.id+':'))chunkCache.delete(k);
    rec.where=await storeFile(rec.id,file,(d,t)=>msg(`Saving ${fmtSize(d)} of ${fmtSize(t)}`));
    for(const m of marks.values())if(m.bid===rec.id&&m.p>after){m.p+=added;tx('marks','readwrite',s=>s.put(m,m.id)).catch(()=>{})}
    {const iv=await inkLoad(rec.id),np={};for(const[k,v]of Object.entries(iv.p))np[+k>after?+k+added:+k]=v;iv.p=np;inkSave(rec.id);inkUndo=inkUndo.filter(o=>o.id!==rec.id);inkRedo=inkRedo.filter(o=>o.id!==rec.id)}
    rec.size=file.size;rec.pages=doc.getPageCount();rec.next=Math.min(rec.next||after+1,after+1);rec.status='indexing';delete rec.err;await saveMeta(rec);
    $('#dlg').classList.remove('open');
    await pane.open(rec,{p:after+1,y:0});
    toast(`${added} page${added>1?'s':''} added`);
    jobs.push({kind:'resume',rec,id:rec.id,stage:'Waiting',done:0,total:0});render();runJobs();
  }catch(e){console.error(e);dialog(`<h2>Could not add pages</h2><p>${esc(errText(e))}</p><div class="row"><button class="btn" data-x>OK</button></div>`,()=>{})}
}
async function imageToPdf(f,file){
  try{
    toast('Making a PDF…');const L=await getPdfLib(),doc=await L.PDFDocument.create();
    await insertFiles(doc,[file],0,()=>{});const out=await doc.save();
    const pf=new File([out],f.name.replace(/\.[^.]+$/,'')+'.pdf',{type:'application/pdf'});
    closeImg();
    jobs.push({kind:'new',file:pf,subject:f.subject,cat:boxOf(f)==='lect'?'lect':'other',copy:true,ocr:prefs.ocr,nf:true,box:boxOf(f),folder:f.folder||'',openNow:true,id:'b'+uid(),stage:'Waiting',done:0,total:0});
    await nfRemoveFile(f);runJobs();
  }catch(e){console.error(e);toast('Could not make a PDF from this picture')}
}

$('#results').addEventListener('click',e=>{
  const f=e.target.closest('[data-f]');if(f){catFilter=f.dataset.f;paintResults();return}
  if(e.target.closest('[data-moret]')){showTopics+=20;paintResults();return}
  if(e.target.closest('[data-morel]')){showLines+=lastResults&&lastResults.fig?12:30;paintResults();return}
  if(e.target.closest('#sumBtn')){openSummary();return}
  if(e.target.closest('#vivaBtn')){openViva();return}
  if(e.target.closest('#trackBtn')){const q=lastResults.q;const t={id:'t'+uid(),subject:cur,name:q.charAt(0).toUpperCase()+q.slice(1),status:0,pyq:[],created:Date.now(),last:0};saveTopic(t);lastResults.trk.push(t);paintResults();toast('Added to your case tracker');return}
  const ib=e.target.closest('[data-il]');if(ib){const x=(lastResults.IL||[])[+ib.dataset.il];if(x)openRecent(x.kind,x.id,x.p);return}
  const mb=e.target.closest('[data-m]');if(mb){const m=lastResults.M[+mb.dataset.m];const r=m&&lib.get(m.bid);if(r)openBook(r,{p:m.p,y:m.y,hg:m.hg||20,band:m.kind!=='page'});return}
  const b=e.target.closest('.hit,.fig');if(!b||!lastResults)return;
  const x=b.dataset.t!=null?lastResults.T[+b.dataset.t]:lastResults.L[+b.dataset.l];if(!x)return;
  const words=lastResults.Q.words,rec=x.B.rec;
  const same=lastResults.T.filter(o=>o.B.rec===rec).concat(lastResults.L.filter(o=>o.B.rec===rec));
  const targets=same.map(o=>toTarget(o,words));
  openBook(rec,targets[same.indexOf(x)],targets,activePane&&panes.includes(activePane)?activePane:panes[0]);
});
/* reader top bar */
$('#vClose').onclick=()=>closeReader();
$('#vCompare').onclick=startCompare;
$('#vNight').onclick=()=>{prefs.night=((prefs.night||0)+1)%3;savePrefs();applyNight()};
$('#vSpeak').onclick=speakToggle;
$('#panes').addEventListener('click',e=>{const b=e.target.closest('[data-pk]');if(!b)return;const pane=panes.find(p=>p.el.contains(b));if(pane)openInPane(pane,lib.get(b.dataset.pk))});
window.addEventListener('popstate',()=>{if(location.hash!=='#reader')closeReader(true)});
document.addEventListener('keydown',e=>{if(e.key!=='Escape'||$('#dlg').classList.contains('open'))return;if($('#imgv').classList.contains('open')){closeImg();return}if(!$('#selbar').hidden){hideSel();return}if($('#nfPanel').classList.contains('open')&&!$('#vw').classList.contains('open')){closeNf();return}if($('#sum').classList.contains('open')){closeSummary();return}if($('#study').classList.contains('open')){closeStudy();return}closeReader()});
let rzt=0,lastW=innerWidth;window.addEventListener('resize',()=>{if(!$('#vw').classList.contains('open')||innerWidth===lastW)return;lastW=innerWidth;clearTimeout(rzt);rzt=setTimeout(()=>panes.forEach(p=>p.relayout()),250)});
/* study panel */
$('#stClose').onclick=closeStudy;
$('#stTabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(!b)return;stTab=b.dataset.tab;paintStudy()});
$('#stScope').addEventListener('click',e=>{const b=e.target.closest('[data-sc]');if(!b)return;stScope=b.dataset.sc;card=null;paintStudy()});
$('#stBody').addEventListener('click',e=>{
  const t=e.target;
  const mk=t.closest('[data-mk]');if(mk){const m=marks.get(mk.dataset.mk);if(m)editMark(m);return}
  if(t.closest('[data-fcshow]')){cardShow=true;paintCards();return}
  const g=t.closest('[data-fc]');if(g&&card){gradeCard(g.dataset.fc==='1');return}
  if(t.closest('[data-fcopen]')&&card){const r=lib.get(card.bid);if(r){closeStudy();openBook(r,{p:card.p,y:card.y,hg:card.hg,band:true})}return}
  if(t.closest('[data-allnow]')){for(const m of marks.values())if(m.card&&inScope(markSubj(m)))m.card.due=Math.min(m.card.due,Date.now());card=null;paintCards();return}
  const tf=t.closest('[data-tf]');if(tf){trkFilter=+tf.dataset.tf;paintStudy();return}
  const ts=t.closest('[data-ts]');if(ts){const tp=tracker.get(ts.dataset.ts);tp.status=(tp.status+1)%STATUS.length;tp.last=Date.now();saveTopic(tp);paintStudy();return}
  const tm=t.closest('[data-tm]');if(tm){editTopic(tracker.get(tm.dataset.tm));return}
  const tq=t.closest('[data-tq]');if(tq){const tp=tracker.get(tq.dataset.tq);closeStudy();if(tp.subject!==cur&&subjects.includes(tp.subject)){cur=tp.subject;render()}$('#q').value=tp.name;runSearch();window.scrollTo(0,0);return}
  if(t.closest('#verChk')){checkUpdate(t.closest('#verChk'));return}
  const th=t.closest('[data-theme]');if(th){prefs.theme=th.dataset.theme;savePrefs();applyTheme();paintStudy();return}
  const bk=t.closest('[data-bk]');if(bk){makeBackup(bk.dataset.bk);return}
  if(t.id==='rsBtn'){$('#rsFile').click();return}
});
$('#stBody').addEventListener('change',e=>{if(e.target.id==='rsFile'){const f=e.target.files[0];e.target.value='';if(f)restore(f)}});
$('#stBody').addEventListener('input',e=>{if(e.target.id==='rate'){prefs.rate=+e.target.value;$('#rateV').textContent=prefs.rate+'×';savePrefs()}});
$('#stBody').addEventListener('submit',e=>{if(e.target.id!=='addT')return;e.preventDefault();
  const have=new Set([...tracker.values()].filter(t=>t.subject===cur).map(t=>norm(t.name)));let n=0;
  for(const raw of $('#tNew').value.split(/\n+/)){const name=raw.replace(/^\s*([-•*\d.)]+\s+)?/,'').trim();if(!name||have.has(norm(name)))continue;have.add(norm(name));saveTopic({id:'t'+uid()+n,subject:cur,name,status:0,pyq:[],created:Date.now()+n,last:0});n++}
  paintStudy();toast(n?`${n} case${n>1?'s':''} added`:'Those cases are already in the list')});
/* summary */
$('#sumClose').onclick=closeSummary;
$('#sumCopy').onclick=()=>{const t=$('#sumBody').innerText;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('Copied')).catch(()=>toast('Could not copy'))};
$('#sumShare').onclick=()=>{const t=$('#sumBody').innerText;if(navigator.share)navigator.share({title:lastResults?lastResults.q:'Summary',text:t}).catch(()=>{});else toast('Sharing is not available here. Use Copy.')};
$('#sumPrint').onclick=()=>window.print();
if(!navigator.share)$('#sumShare').hidden=true;

/* ================= clinical: viva, OSPE skills, case proforma, YouTube ================= */
const CL=window.CLIN;
const ytUrl=q=>'https://www.youtube.com/results?search_query='+encodeURIComponent(q);
function ytLink(q,label){return`<a class="btn ghost sm yt" href="${ytUrl(q)}" target="_blank" rel="noopener">▶ ${esc(label||'YouTube')}</a>`}
const SYSW=Object.fromEntries(Object.entries(CL.SYS).map(([k,v])=>[k,new Set(toks(v.w))]));
const SKW=CL.SKILLS.map(k=>new Set(toks(k.tags+' '+k.n).filter(t=>!STOP.has(t))));
function sysFor(q){
  const tk=toks(q).filter(t=>!STOP.has(t)),sc=[];
  for(const[k,set]of Object.entries(SYSW)){let n=0;for(const t of tk)if(set.has(t))n++;if(n)sc.push([k,n])}
  sc.sort((a,b)=>b[1]-a[1]);const r=sc.map(x=>x[0]);return r.length?r:(CL.SUBJ_SYS[cur]||['gen']);
}
// built-in skills (with your own edits) plus the skills you added
const skOf=k=>{const o=clin.ovr&&clin.ovr[k.id];return o?Object.assign({},k,o,{edited:1}):k};
const allSkills=()=>CL.SKILLS.map(skOf).concat((clin.my||[]).map(k=>Object.assign({mine:1},k)));
const skById=id=>allSkills().find(k=>k.id===id);
const skSysName=s=>s==='my'?'My skills':(CL.SYSNAME[s]||'My skills');
function skillsFor(q){
  const tk=toks(q).filter(t=>!STOP.has(t)&&!SOFT.has(t)),sc=[],AS=allSkills();
  AS.forEach((k,i)=>{const W=i<SKW.length&&!k.edited?SKW[i]:new Set(toks((k.tags||'')+' '+k.n).filter(t=>!STOP.has(t)));let n=0;for(const t of tk)if(W.has(t))n++;if(n)sc.push([k,n])});
  sc.sort((a,b)=>b[1]-a[1]);const out=sc.map(x=>x[0]);
  const top=sysFor(q)[0];for(const k of AS)if(out.length<8&&k.sys===top&&!out.includes(k))out.push(k);
  return out.slice(0,8);
}
function skillCard(k,open){
  const done=clin.skills[k.id],vids=(clin.vids&&clin.vids[k.id])||[];
  const vh=vids.length?`<ul class="skv">${vids.map((v,i)=>{const id=ytIdOf(v.u);return`<li><a href="${esc(v.u)}" target="_blank" rel="noopener">${id?`<img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy">`:'<span class="ytph">▶</span>'}<span>${esc(v.t||'YouTube video')}</span></a><button type="button" class="x tr${v.tr?' on':''}" data-sktr="${k.id}:${i}" aria-label="Transcript" title="Transcript">📝</button><button type="button" class="x" data-skvdel="${k.id}:${i}" aria-label="Remove this video">✕</button></li>`}).join('')}</ul>`:'';
  return`<details class="sk" data-skid="${k.id}"${open?' open':''}><summary><span>${esc(k.n)}</span><small>${esc(skSysName(k.sys))}${k.mine?' · added by you':k.edited?' · your steps':''}${vids.length?` · ▶ ${vids.length} video${vids.length>1?'s':''}`:''}${done?' · <b class="ok">Practised ✓</b>':''}</small></summary><ol>${k.steps.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>${vh}<div class="row" style="justify-content:flex-start"><button class="btn ghost sm" type="button" data-skfind="${esc(k.n)}">Find in my books</button>${ytLink(k.n+' demonstration','Search videos')}<button class="btn ghost sm" type="button" data-skyt="${k.id}">▶ + YouTube link</button>${attChip('sk:'+k.id,k.n)}<button class="btn ghost sm" type="button" data-skedit="${k.id}">✎ Edit</button><button class="btn ${done?'ghost ':''}sm" type="button" data-skdone="${k.id}">${done?'Practised ✓':'Mark as practised'}</button></div>${attThumbs('sk:'+k.id)}</details>`;
}
let stSkSys='all',stPf=null;
function skillsHtml(){
  const AS=allSkills(),have=CL.SYSORDER.filter(s=>AS.some(k=>k.sys===s)).concat(AS.some(k=>k.sys==='my')?['my']:[]);
  if(stSkSys!=='all'&&!have.includes(stSkSys))stSkSys='all';
  const list=AS.filter(k=>stSkSys==='all'||k.sys===stSkSys);
  const nDone=AS.filter(k=>clin.skills[k.id]).length;
  return`<p class="note" style="margin:0 0 10px">Demonstration skills for ward OSPE and viva. Tap one to see the steps. These are standard teaching steps: tap <b>✎ Edit</b> to change them to the method your college teaches. ${nDone} of ${AS.length} practised.</p>
  <div class="rtools" style="margin:0 0 10px"><button class="btn sm" type="button" data-skadd>+ Add a skill</button></div>
  <div class="filters">${[['all','All'],...have.map(s=>[s,skSysName(s).replace(/ \(.*\)/,'')])].map(([k,n])=>`<button type="button" data-sks="${k}" aria-pressed="${stSkSys===k}">${esc(n)}</button>`).join('')}</div>
  ${list.map(k=>skillCard(k)).join('')}`;
}
function skRefresh(el,id){const d=el&&el.closest('details.sk'),k=skById(id);if(d&&k&&d.isConnected){const w=document.createElement('div');w.innerHTML=skillCard(k,true);d.replaceWith(w.firstChild)}else if(stTab==='skills'&&$('#study').classList.contains('open'))paintStudy()}
function skEdit(k,el){
  const sysOpts=CL.SYSORDER.filter(s=>CL.SYSNAME[s]).map(s=>[s,CL.SYSNAME[s]]).concat([['my','My skills']]);
  const cur0=k?k.sys:(stSkSys!=='all'?stSkSys:'my'),base=k&&!k.mine?CL.SKILLS.find(x=>x.id===k.id):null;
  dialog(`<h2>${k?'Edit skill':'Add a skill'}</h2><label for="skN">Skill name</label><input id="skN" maxlength="120" value="${esc(k?k.n:'')}" placeholder="e.g. Measuring the JVP"><label for="skS">Section</label><select id="skS">${sysOpts.map(([v,n])=>`<option value="${v}"${v===cur0?' selected':''}>${esc(n)}</option>`).join('')}</select><label for="skT">Steps: one step on each line</label><textarea id="skT" rows="9" placeholder="Introduce yourself and take consent&#10;Position the patient at 45°&#10;…">${esc(k?k.steps.join('\n'):'')}</textarea><div class="row">${k&&k.mine?'<button class="btn ghost left" data-rm>Delete skill</button>':''}${k&&k.edited?'<button class="btn ghost left" data-rm>Back to original steps</button>':''}<button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>`,
    ()=>{const n=$('#skN').value.trim(),steps=$('#skT').value.split('\n').map(x=>x.replace(/^\s*(\d+[.)]|[-•*])\s*/,'').trim()).filter(Boolean),sys=$('#skS').value;
      if(!n){toast('Type a name for the skill');$('#skN').focus();return false}if(!steps.length){toast('Type at least one step');$('#skT').focus();return false}
      if(!k){const nk={id:'u'+uid(),n,sys,steps,tags:''};clin.my.push(nk);saveClin();stSkSys='all';if($('#study').classList.contains('open')&&stTab==='skills'){paintStudy();setTimeout(()=>{const d=document.querySelector(`details.sk[data-skid="${nk.id}"]`);if(d){d.open=true;d.scrollIntoView({block:'center'})}},50)}toast('Skill added');return}
      if(k.mine){const m=clin.my.find(x=>x.id===k.id);Object.assign(m,{n,sys,steps})}
      else{const same=base&&base.n===n&&base.sys===sys&&base.steps.join('\n')===steps.join('\n');if(same)delete clin.ovr[k.id];else clin.ovr[k.id]={n,sys,steps}}
      saveClin();skRefresh(el,k.id);toast('Saved')},
    ()=>{if(!k)return;if(k.mine){dialog(`<h2>Delete “${esc(k.n)}”?</h2><p>Its videos and attachments are removed too.</p><div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Delete</button></div>`,()=>{clin.my=clin.my.filter(x=>x.id!==k.id);delete clin.vids[k.id];delete clin.skills[k.id];attDrop('sk:'+k.id);saveClin();const d=el&&el.closest('details.sk');if(d)d.remove();else paintStudy();toast('Skill deleted')})}
      else{delete clin.ovr[k.id];saveClin();skRefresh(el,k.id);toast('Original steps are back')}});
}
function skAddVid(id,el){
  const k=skById(id);if(!k)return;
  dialog(`<h2>Add a YouTube video</h2><p class="note" style="margin:0 0 10px">For <b>${esc(k.n)}</b>. In YouTube tap <b>Share › Copy link</b>, then paste it here. You can add as many videos as you like.</p><label for="svU">YouTube link</label><input id="svU" inputmode="url" autocomplete="off" placeholder="Paste the YouTube link"><label for="svT">Title (optional)</label><input id="svT" data-skip autocomplete="off" placeholder="e.g. Liver palpation – Dr X, best one"><div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Add video</button></div>`,
    ()=>{const u=firstUrl($('#svU').value);if(!u){toast('Paste a link that starts with https://');$('#svU').focus();return false}
      const L=clin.vids[id]||(clin.vids[id]=[]);if(L.some(v=>v.u===u)){toast('This video is already saved');return false}
      const t=$('#svT').value.trim(),v={u,t:t||'YouTube video',added:Date.now()};L.push(v);saveClin();skRefresh(el,id);toast('Video saved');
      if(!t)ytTitle(u).then(x=>{if(x){v.t=x;saveClin();const b=document.querySelector(`[data-skyt="${id}"]`);skRefresh(b,id)}})});
}
function proformaHtml(){
  const keys=Object.keys(CL.PROFORMA);
  if(!stPf||!CL.PROFORMA[stPf])stPf=(CL.SUBJ_SYS[cur]||['gen']).find(k=>CL.PROFORMA[k])||'gen';
  const P=CL.PROFORMA[stPf],st=clin.pf[stPf]||{t:{},add:[]};
  let total=0,done=0;P.s.forEach((sec,si)=>sec[1].forEach((_,ii)=>{total++;if(st.t[si+':'+ii])done++}));(st.add||[]).forEach((_,i)=>{total++;if(st.t['x:'+i])done++});
  let h=`<p class="note" style="margin:0 0 10px">Tick each point as you take the history and examine. Untick all before the next case.</p>
  <div class="filters">${keys.map(k=>`<button type="button" data-pfk="${k}" aria-pressed="${stPf===k}">${esc(CL.PROFORMA[k].n)}</button>`).join('')}</div>
  <div class="rtools"><span class="pill">${done} of ${total} done</span><button class="btn ghost sm" type="button" data-pfreset>Untick all (new case)</button>${ytLink(P.n.replace(/:.*/,'')+' examination','Examination video')}${attChip('pf:'+stPf,P.n+' proforma')}</div>${attThumbs('pf:'+stPf)}`;
  P.s.forEach((sec,si)=>{h+=`<div class="sect"><h3><span>${esc(sec[0])}</span></h3><ul class="pfl">${sec[1].map((x,ii)=>`<li><label><input type="checkbox" data-pf="${si}:${ii}"${st.t[si+':'+ii]?' checked':''}><span>${esc(x)}</span></label></li>`).join('')}</ul></div>`});
  h+=`<div class="sect"><h3><span>My additions</span></h3><ul class="pfl">${(st.add||[]).map((x,i)=>`<li><label><input type="checkbox" data-pf="x:${i}"${st.t['x:'+i]?' checked':''}><span>${esc(x)}</span></label><button class="x" type="button" data-pfdel="${i}" aria-label="Delete">✕</button></li>`).join('')}</ul><form class="ff" id="pfAdd"><input id="pfNew" placeholder="Add your own point, e.g. Look for Janeway lesions" autocomplete="off"><button class="btn sm" type="submit">Add</button></form></div>`;
  return h;
}
function vivaItems(list,withBook){
  return list.map(m=>{const r=lib.get(m.bid);return`<details class="vq"><summary>${esc(m.viva&&m.viva.q||'Viva: '+(m.kind==='page'?'bookmarked page':m.text.slice(0,90)))}</summary><div class="ans">${esc(m.kind==='page'?'Bookmarked page':m.text)}${m.note?`<br><em>${esc(m.note)}</em>`:''}${withBook?` <span class="note">(${esc(r?r.name:'')}, p. ${m.p})</span>`:''} ${yearsTag(m.pyq)}</div><div class="row" style="justify-content:flex-start"><button class="btn ghost sm" type="button" data-mo="${m.id}">Open page</button><button class="btn ghost sm" type="button" data-mk="${m.id}">Edit</button>${attChip('m:'+m.id,m.viva&&m.viva.q||m.text.slice(0,120))}</div>${attThumbs('m:'+m.id)}</details>`}).join('');
}
function vivaListHtml(){
  const ms=[...marks.values()].filter(m=>m.viva&&inScope(markSubj(m))).sort((a,b)=>a.p-b.p);
  if(!ms.length)return`<div class="empty"><b>No viva questions yet.</b><br>Open a book, tap a line and choose <b>Viva Q</b>. Type the question an examiner may ask; the line becomes the answer. You can also tap <b>Viva &amp; OSPE</b> after searching a case to get questions made from your books.</div>`;
  const by=new Map();for(const m of ms){if(!by.has(m.bid))by.set(m.bid,[]);by.get(m.bid).push(m)}
  return`<p class="note" style="margin:0 0 10px">Say the answer aloud, then tap the question to check.</p>`+[...by].map(([bid,arr])=>`<div class="sect pad"><h3><span>${esc((lib.get(bid)||{}).name||'Book not in this library')}</span><small>${arr.length}</small></h3><div class="in">${vivaItems(arr)}</div></div>`).join('');
}
/* questions made from your own books */
const KEY=/most common|commonest|investigation of choice|drug of choice|treatment of choice|gold standard|pathognomonic|characteristic|hallmark|earliest|diagnostic|classic|triad|tetrad|\bsign\b|criteria|defined as|is called|known as|indicates?|seen in|caused by|due to|consists? of|includes?|\d/i;
async function topicSentences(x){
  const B=x.B,h=x.h,out=[];
  const after=B.hd.heads.filter(o=>(o.p>h.p||(o.p===h.p&&o.y>h.y+2))&&o.p<=h.p+5&&o.r>=h.r-0.02).sort((a,b)=>a.p-b.p||a.y-b.y)[0];
  let buf='',st=null;
  const flush=()=>{const t=buf.replace(/\s+/g,' ').trim();if(t.length>=35&&t.length<=300&&st)out.push({text:t,B,p:st.p,y:st.y,hg:Math.max(12,st.hg)});buf='';st=null};
  for(let p=h.p;p<=Math.min(B.rec.pages,h.p+4);p++){
    const pg=await getPageRec(B.rec,p-1);if(!pg)break;
    for(const l of pg.ln){
      if(p===h.p&&l[0]<=h.y+(h.hg||12)-2)continue;
      if(after&&(p>after.p||(p===after.p&&l[0]>=after.y-2))){flush();return out}
      if(l[4]===1&&B.noise.has(noiseKey(l[1])))continue;
      if(!st)st={p,y:l[0],hg:l[3]/10*1.3};else st.hg=(p===st.p?l[0]-st.y:st.hg)+l[3]/10*1.3;
      buf+=/[a-z]-$/i.test(l[1])?l[1].slice(0,-1):l[1]+' ';
      const parts=buf.split(/(?<=[.?!;])\s+(?=[A-Z0-9(])/);
      if(parts.length>1){const last=parts.pop();for(const s of parts){const t=s.trim();if(t.length>=35&&t.length<=300)out.push({text:t,B,p:st.p,y:st.y,hg:Math.max(12,st.hg)})}buf=last;st={p,y:l[0],hg:l[3]/10*1.3}}
      if(buf.length>300)flush();
    }
  }
  flush();return out;
}
let vivaAuto=[];
async function buildAutoViva(){
  const R=lastResults,qw=new Set(R.Q.words),seen=new Set(),books=[];
  for(const t of R.topics){if(seen.has(t.B.rec.id))continue;seen.add(t.B.rec.id);books.push(t);if(books.length>=4)break}
  let cands=[];
  for(const t of books){try{const ss=await topicSentences(t);ss.forEach((x,i)=>{x.sc=(x.text.match(new RegExp(KEY.source,'gi'))||[]).length*3+(x.text.length>60&&x.text.length<220?2:0)-i*0.02;x.bi=books.indexOf(t)});cands.push(...ss.filter(x=>KEY.test(x.text)))}catch(e){console.warn(e)}}
  if(!cands.length)cands=R.lines.filter(x=>x.exact).slice(0,10).map(x=>({text:x.text,B:x.B,p:x.p,y:x.y,hg:x.hg,sc:1}));
  cands.sort((a,b)=>b.sc-a.sc);
  const out=[],dup=new Set();for(const c of cands){const k=norm(c.text).slice(0,80);if(dup.has(k))continue;dup.add(k);out.push(c);if(out.length>=14)break}
  vivaAuto=out.map(c=>Object.assign(c,{cloze:clozeOf(c.text,qw)}));
  return vivaAuto;
}
function openViva(){
  if(!lastResults)return;const{q,mine}=lastResults,sys=sysFor(q).filter(k=>CL.PROFORMA[k]);
  $('#viva').classList.add('open');document.body.style.overflow='hidden';$('#vivaBody').scrollTop=0;
  const my=mine.filter(m=>m.viva),sk=skillsFor(q);
  $('#vivaBody').innerHTML=`<h1>${esc(q)}</h1><p class="note" style="margin:0 0 12px">Practise aloud. For each question, tap <b>Find in my books</b> to jump to the answer.</p>
  <div class="rtools">${ytLink(q+' viva questions','Viva videos')}${ytLink(q+' clinical examination','Examination videos')}${sys.slice(0,2).map(k=>`<button class="btn ghost sm" type="button" data-pfopen="${k}">Proforma: ${esc(CL.PROFORMA[k].n)}</button>`).join('')}</div>
  <h2>Common viva questions</h2><ol class="vlist">${CL.VIVA.map((v,i)=>`<li><span>${esc(v[1].replace('{x}',q))}</span><button class="btn ghost sm" type="button" data-vfind="${i}">Find in my books</button></li>`).join('')}</ol>
  <h2>Questions from your books</h2><p class="note" style="margin:0 0 8px">Key lines from the chapter in your books, with words hidden. Recall the missing words, then tap to check.</p><div id="vAuto"><p class="msg">Reading your books…</p></div>
  <h2>Your viva questions</h2>${my.length?vivaItems(my,true):'<p class="note">None for this case yet. In a book, tap a line and choose <b>Viva Q</b>.</p>'}
  <h2>Demonstration skills (OSPE)</h2>${sk.map(k=>skillCard(k)).join('')}<button class="btn ghost sm" type="button" data-allsk style="margin-top:8px">See all OSPE skills</button>`;
  buildAutoViva().then(list=>{const el=$('#vAuto');if(!el)return;
    el.innerHTML=list.length?list.map((c,i)=>`<details class="vq"><summary>${c.cloze}</summary><div class="ans">${esc(c.text)} <span class="note">(${esc(c.B.rec.name)}, p. ${c.p})</span></div><div class="row" style="justify-content:flex-start"><button class="btn ghost sm" type="button" data-vgo="${i}">Open page</button><button class="btn ghost sm" type="button" data-vcard="${i}">Save as flashcard</button><button class="btn ghost sm" type="button" data-vmark="${i}">Add to my viva list</button></div></details>`).join(''):'<p class="note">No key lines found. Search the exact case name (the chapter heading) for better questions.</p>'}).catch(e=>{console.error(e);$('#vAuto').innerHTML='<p class="note">Could not read the books.</p>'});
}
function closeViva(){$('#viva').classList.remove('open');if(!$('#vw').classList.contains('open')&&!$('#study').classList.contains('open'))document.body.style.overflow=''}
function findInBooks(q){closeViva();closeStudy();$('#q').value=q;catFilter='all';runSearch();window.scrollTo(0,0)}
async function markFromAuto(c,kind){
  const rec=c.B.rec;const m={id:'m'+uid(),bid:rec.id,subject:rec.subject,p:c.p,y:c.y,hg:c.hg,text:c.text,color:'none',note:'',pyq:[],card:null,viva:null,created:Date.now(),kind:'line'};
  if(kind==='card')m.card={due:Date.now(),iv:0,n:0,q:''};else m.viva={q:''};
  await putMark(m);toast(kind==='card'?'Saved as a flashcard':'Added to your viva list');
}
function clinClick(e){
  const t=e.target;
  const sf=t.closest('[data-skfind]');if(sf){findInBooks(sf.dataset.skfind);return true}
  const sd=t.closest('[data-skdone]');if(sd){const id=sd.dataset.skdone;if(clin.skills[id])delete clin.skills[id];else clin.skills[id]=Date.now();saveClin();
    skRefresh(sd,id);return true}
  if(t.closest('[data-skadd]')){skEdit(null);return true}
  const se=t.closest('[data-skedit]');if(se){const k=skById(se.dataset.skedit);if(k)skEdit(k,se);return true}
  const sy=t.closest('[data-skyt]');if(sy){skAddVid(sy.dataset.skyt,sy);return true}
  const st=t.closest('[data-sktr]');if(st){const[id,i]=st.dataset.sktr.split(':');const v=(clin.vids[id]||[])[+i];if(v)transcriptDialog(v.t||'YouTube video',v.u,v.tr,x=>{v.tr=x;saveClin();skRefresh(st,id)});return true}
  const sv=t.closest('[data-skvdel]');if(sv){const[id,i]=sv.dataset.skvdel.split(':');const L=clin.vids[id];if(L){const v=L[+i];dialog(`<h2>Remove this video?</h2><p>${esc(v&&v.t||'')}</p><div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Remove</button></div>`,()=>{L.splice(+i,1);if(!L.length)delete clin.vids[id];saveClin();skRefresh(sv,id)})}return true}
  if(t.closest('[data-allsk]')){closeViva();stSkSys='all';openStudy('skills');return true}
  const po=t.closest('[data-pfopen]');if(po){closeViva();stPf=po.dataset.pfopen;openStudy('proforma');return true}
  const mo=t.closest('[data-mo]');if(mo){const m=marks.get(mo.dataset.mo),r=m&&lib.get(m.bid);if(r){closeViva();closeStudy();openBook(r,{p:m.p,y:m.y,hg:m.hg||20,band:m.kind!=='page'})}return true}
  return false;
}
$('#stBody').addEventListener('click',e=>{
  if(clinClick(e))return;const t=e.target;
  const ss=t.closest('[data-sks]');if(ss){stSkSys=ss.dataset.sks;paintStudy();return}
  const pk=t.closest('[data-pfk]');if(pk){stPf=pk.dataset.pfk;paintStudy();return}
  if(t.closest('[data-pfreset]')){if(clin.pf[stPf])clin.pf[stPf].t={};saveClin();paintStudy();return}
  const pd=t.closest('[data-pfdel]');if(pd){const st=clin.pf[stPf];if(st){st.add.splice(+pd.dataset.pfdel,1);const nt={};for(const[k,v]of Object.entries(st.t))if(!k.startsWith('x:'))nt[k]=v;st.t=nt;saveClin();paintStudy()}return}
});
$('#stBody').addEventListener('change',e=>{const c=e.target.closest('[data-pf]');if(!c)return;const st=clin.pf[stPf]||(clin.pf[stPf]={t:{},add:[]});if(c.checked)st.t[c.dataset.pf]=1;else delete st.t[c.dataset.pf];saveClin();const pill=document.querySelector('#stBody .pill');if(pill){const all=document.querySelectorAll('#stBody [data-pf]').length,dn=document.querySelectorAll('#stBody [data-pf]:checked').length;pill.textContent=`${dn} of ${all} done`}});
$('#stBody').addEventListener('submit',e=>{if(e.target.id!=='pfAdd')return;e.preventDefault();const v=$('#pfNew').value.trim();if(!v)return;const st=clin.pf[stPf]||(clin.pf[stPf]={t:{},add:[]});(st.add||(st.add=[])).push(v);saveClin();paintStudy()});
$('#vivaBody').addEventListener('click',e=>{
  if(clinClick(e))return;const t=e.target;
  const vf=t.closest('[data-vfind]');if(vf){findInBooks(lastResults.q+' '+CL.VIVA[+vf.dataset.vfind][2]);return}
  const mk=t.closest('[data-mk]');if(mk){const m=marks.get(mk.dataset.mk);if(m)editMark(m);return}
  const vg=t.closest('[data-vgo]');if(vg){const c=vivaAuto[+vg.dataset.vgo];if(c){closeViva();openBook(c.B.rec,{p:c.p,y:c.y,hg:c.hg,band:true,words:lastResults.Q.words})}return}
  const vc=t.closest('[data-vcard]');if(vc){const c=vivaAuto[+vc.dataset.vcard];if(c){markFromAuto(c,'card');vc.disabled=true;vc.textContent='Saved ✓'}return}
  const vm=t.closest('[data-vmark]');if(vm){const c=vivaAuto[+vm.dataset.vmark];if(c){markFromAuto(c,'viva');vm.disabled=true;vm.textContent='Added ✓'}return}
});
$('#vivaClose').onclick=closeViva;
$('#ospeBtn').onclick=()=>{stSkSys='all';openStudy('skills')};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#viva').classList.contains('open')&&!$('#dlg').classList.contains('open')){e.stopImmediatePropagation();closeViva()}},true);


function dialog(html,onOk,onRm){const d=$('#dlg');$('#dlgIn').onclick=null;$('#dlgIn').innerHTML=html;d.classList.add('open');const inp=d.querySelector('input:not([type=checkbox]):not([data-skip])');const fe=inp||d.querySelector('[data-ok]')||d.querySelector('button');if(fe)fe.focus();
  const close=()=>{d.classList.remove('open');d.onclick=null;d.onkeydown=null};
  d.onclick=e=>{if(e.target===d||e.target.closest('[data-x]'))close();else if(e.target.closest('[data-rm]')){close();onRm&&onRm()}else if(e.target.closest('[data-ok]')){if(onOk(inp&&inp.value)!==false)close()}};
  d.onkeydown=e=>{if(e.key==='Escape')close();if(e.key==='Enter'&&e.target.id==='mYear'){e.preventDefault();$('#mYearAdd').click();return}if(e.key==='Enter'&&inp&&e.target===inp){e.preventDefault();if(onOk(inp.value)!==false)close()}}}
function askSubject(){dialog(`<h2>Add a subject</h2><label for="ns">Subject name</label><input id="ns" maxlength="40" placeholder="e.g. Forensic Medicine, Community Medicine"><div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Add</button></div>`,v=>{v=(v||'').trim();if(!v)return false;if(!subjects.includes(v)){subjects.push(v);saveSubjects()}cur=v;render();runSearch()})}

/* ================= handwriting on PDFs: pen, highlighter, eraser (like a notes app) ================= */
const INK_PEN=['#111111','#1f4fd1','#d1262b','#138a43','#7b3fc4','#e07a10'],INK_HL=['#ffe14a','#7ee08a','#ff8fc8','#7cc7ff','#ffb35c','#c9a7ff'];
const INK_SZ={pen:[0.2,0.35,0.55,0.8,1.2,2],hl:[4,7,11,16],er:[3,8,16]};
const ink=Object.assign({tool:'pen',pc:INK_PEN[0],ps:1,hc:INK_HL[0],hs:1,es:1,straight:true,hlOnly:false,pencil:true},prefs.ink||{});
const inkDrop=id=>{inkData.delete(id);if(inkLb.some(x=>x.id===id)){inkLb=inkLb.filter(x=>x.id!==id);saveInkLb()}tx('kv','readwrite',o=>o.delete('ink:'+id)).catch(()=>{})};
if(ink.tool==='lasso')ink.tool='pen';
const saveInkPrefs=()=>{prefs.ink=ink;savePrefs()};
let inkOn=false,inkUndo=[],inkRedo=[];
const inkData=new Map(),inkTimers=new Map();
async function inkLoad(id){if(inkData.has(id))return inkData.get(id);let v=null;try{v=await tx('kv','readonly',s=>s.get('ink:'+id))}catch(e){}if(inkData.has(id))return inkData.get(id);v=v&&v.p?v:{p:{}};inkData.set(id,v);return v}
function inkSave(id){clearTimeout(inkTimers.get(id));inkTimers.set(id,setTimeout(()=>{const v=inkData.get(id);if(v)tx('kv','readwrite',s=>s.put(v,'ink:'+id)).catch(()=>toast('Could not save your writing. The device may be out of space.'))},400))}
function inkPage(id,p){const v=inkData.get(id);if(!v)return[];return v.p[p]||(v.p[p]=[])}
function drawStroke(g,s,k){
  const P=s.pts,n=P.length/3|0;if(!n)return;g.lineJoin='round';
  if(s.t==='hl'){g.globalAlpha=0.5;g.strokeStyle=s.c;g.lineWidth=s.w*k;g.lineCap=s.sq?'butt':'round';g.beginPath();g.moveTo(P[0]*k,P[1]*k);if(n===1)g.lineTo(P[0]*k+0.1,P[1]*k);for(let i=1;i<n;i++)g.lineTo(P[i*3]*k,P[i*3+1]*k);g.stroke();g.globalAlpha=1;return}
  g.strokeStyle=g.fillStyle=s.c;g.lineCap='round';const W=pr=>Math.max(0.35,s.w*k*(0.6+0.8*pr));
  if(n===1){g.beginPath();g.arc(P[0]*k,P[1]*k,W(P[2])/2,0,7);g.fill();return}
  let px=P[0],py=P[1];
  for(let i=1;i<n;i++){const x=P[i*3],y=P[i*3+1],last=i===n-1,mx=last?x:(x+P[i*3+3])/2,my=last?y:(y+P[i*3+4])/2;
    g.lineWidth=W((P[i*3-1]+P[i*3+2])/2);g.beginPath();g.moveTo(px*k,py*k);g.quadraticCurveTo(x*k,y*k,mx*k,my*k);g.stroke();px=mx;py=my}
}
// draw all the writing of one page (plus the stroke being drawn)
function inkPaint(pane,d,extra){
  if(!pane.rec||!d)return;const p=+d.dataset.p,pdf=d.querySelector('canvas:not(.ink)');if(!pdf)return;
  let c=d.querySelector('canvas.ink');const list=(inkData.get(pane.rec.id)||{p:{}}).p[p]||[];
  if(!c){if(!list.length&&!extra&&!(lsel&&lsel.pane===pane&&lsel.p===p))return;c=document.createElement('canvas');c.className='ink';pdf.after(c)}
  if(c.width!==pdf.width||c.height!==pdf.height){c.width=pdf.width;c.height=pdf.height}
  const g=c.getContext('2d'),k=pane.scale*(pdf.width/(parseFloat(d.style.width)||pdf.width));g.clearRect(0,0,c.width,c.height);
  const sel=lsel&&lsel.pane===pane&&lsel.p===p?lsel:null,tf=extra&&extra.tf;
  for(const s of list){if(tf&&tf.skip.has(s))continue;drawStroke(g,s,k)}
  if(tf){for(const s of tf.items)drawStroke(g,s,k);drawSelBox(g,k,tf.box,true)}
  else if(sel)drawSelBox(g,k,sel.box,true);
  if(extra&&extra.poly&&extra.poly.length>2){g.save();g.setLineDash([5,4]);g.strokeStyle='#2f6db3';g.lineWidth=1.5;g.beginPath();g.moveTo(extra.poly[0]*k,extra.poly[1]*k);for(let i=2;i<extra.poly.length;i+=2)g.lineTo(extra.poly[i]*k,extra.poly[i+1]*k);g.stroke();g.restore()}
  if(extra&&extra.pts)drawStroke(g,extra,k);
  if(extra&&extra.ring){g.strokeStyle='#888';g.lineWidth=1;g.beginPath();g.arc(extra.ring[0]*k,extra.ring[1]*k,extra.ring[2]*k,0,7);g.stroke()}
}
function inkRepaint(id,p){for(const pn of panes)if(pn.rec&&pn.rec.id===id){const d=pn.pages[p-1];if(d&&d.dataset.r)inkPaint(pn,d)}}
function segDist(px,py,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy;let t=l?((px-ax)*dx+(py-ay)*dy)/l:0;t=Math.max(0,Math.min(1,t));return Math.hypot(px-ax-t*dx,py-ay-t*dy)}
function strokeHit(s,x,y,r){const P=s.pts,n=P.length/3|0,rr=r+(s.w||1)/2;if(n===1)return Math.hypot(P[0]-x,P[1]-y)<=rr;for(let i=1;i<n;i++)if(segDist(x,y,P[i*3-3],P[i*3-2],P[i*3],P[i*3+1])<=rr)return true;return false}
function inkable(pane){
  const s=pane.scr;let cur=null,penDown=false;
  const kill=e=>{if(!inkOn)return;if(penDown||cur||[...e.changedTouches].some(t=>t.touchType==='stylus'))e.preventDefault()};
  s.addEventListener('touchstart',kill,{passive:false});s.addEventListener('touchmove',kill,{passive:false});
  const at=e=>{const r=cur.r;return[(e.clientX-r.left)/pane.scale,(e.clientY-r.top)/pane.scale]};
  const lassoX=()=>{const c=cur;if(c.mode==='loop')return{poly:c.poly};const b=lsel.box,k=c.mode==='scale'?c.k:1,dx=c.mode==='move'?c.dx:0,dy=c.mode==='move'?c.dy:0;return{tf:{skip:new Set(lsel.items),items:lsel.items.map(s=>xform(s,b[0],b[1],k,dx,dy)),box:[b[0]+dx,b[1]+dy,b[0]+(b[2]-b[0])*k+dx,b[1]+(b[3]-b[1])*k+dy]}}};
  const frame=()=>{if(!cur||cur.raf)return;cur.raf=requestAnimationFrame(()=>{if(!cur)return;cur.raf=0;inkPaint(pane,cur.d,cur.tool==='er'?{ring:cur.ring}:cur.tool==='lasso'?lassoX():cur.s)})};
  const erase=(x,y)=>{const L=inkPage(pane.rec.id,cur.p),r=INK_SZ.er[ink.es]||8;cur.ring=[x,y,r];for(let i=L.length-1;i>=0;i--){const st=L[i];if(ink.hlOnly&&st.t!=='hl')continue;if(strokeHit(st,x,y,r)){L.splice(i,1);cur.del.push(st)}}};
  s.addEventListener('pointerdown',e=>{
    if(!inkOn||!pane.rec||(e.pointerType==='mouse'&&e.button!==0))return;
    const isPen=e.pointerType==='pen';
    if(e.pointerType==='touch'){if(ink.pencil)return;if(cur){cancel();return}}
    const d=e.target.closest('.pg_');if(!d||!d.dataset.r)return;
    e.preventDefault();e.stopPropagation();penDown=true;try{s.setPointerCapture(e.pointerId)}catch(_){}
    const p=+d.dataset.p;cur={id:e.pointerId,d,p,r:d.getBoundingClientRect(),tool:ink.tool,isPen,del:[],t0:Date.now()};
    const[x,y]=at(e),pr=isPen?(e.pressure||0.5):0.5;
    if(ink.tool==='er'){erase(x,y);frame();return}
    if(ink.tool==='lasso'){
      const h=10/pane.scale,pad=4/pane.scale;
      if(lsel&&lsel.pane===pane&&lsel.p===p){const b=lsel.box;
        if(Math.hypot(x-(b[2]+pad),y-(b[3]+pad))<h*1.8){cur.mode='scale';cur.x0=x;cur.y0=y;cur.k=1;frame();return}
        if(x>=b[0]-pad-h&&x<=b[2]+pad+h&&y>=b[1]-pad-h&&y<=b[3]+pad+h){cur.mode='move';cur.x0=x;cur.y0=y;cur.dx=0;cur.dy=0;frame();return}}
      if(lsel)lselClear();cur.mode='loop';cur.poly=[x,y];frame();return}
    cur.s=ink.tool==='hl'?{i:uid(),t:'hl',c:ink.hc,w:INK_SZ.hl[ink.hs]||7,sq:ink.straight?1:0,pts:[x,y,pr]}:{i:uid(),t:'pen',c:ink.pc,w:INK_SZ.pen[ink.ps]||0.55,pts:[x,y,pr]};
    frame();
  });
  s.addEventListener('pointermove',e=>{
    if(!cur||e.pointerId!==cur.id)return;e.preventDefault();
    const evs=e.getCoalescedEvents?e.getCoalescedEvents():[];if(!evs.length)evs.push(e);
    for(const ev of evs){const[x,y]=at(ev),pr=cur.isPen?(ev.pressure||0.5):0.5;
      if(cur.tool==='er'){erase(x,y);continue}
      if(cur.tool==='lasso'){if(cur.mode==='loop')cur.poly.push(x,y);else if(cur.mode==='move'){cur.dx=x-cur.x0;cur.dy=y-cur.y0}else{const b=lsel.box,w0=Math.max(1,b[2]-b[0]),h0=Math.max(1,b[3]-b[1]);cur.k=Math.max(0.15,Math.min(8,Math.max((x-b[0])/w0,(y-b[1])/h0)))}continue}
      const P=cur.s.pts;
      if(cur.s.t==='hl'&&cur.s.sq){P.length=3;P.push(x,P[1]+(Math.abs(y-P[1])>(cur.s.w*1.5)?y-P[1]:0),pr);continue}
      const lx=P[P.length-3],ly=P[P.length-2];if(Math.hypot(x-lx,y-ly)<0.12)continue;P.push(x,y,pr)}
    frame();
  });
  const done=e=>{
    if(!cur||e.pointerId!==cur.id)return;const c=cur;cur=null;penDown=false;if(c.raf)cancelAnimationFrame(c.raf);
    const id=pane.rec.id;
    if(c.tool==='lasso'){
      if(c.mode==='loop'){const P=c.poly,L=inkPage(id,c.p),items=P.length>=6?L.filter(st=>{const S=st.pts;let n=0,t=0;for(let i=0;i<S.length;i+=3){t++;if(pip(S[i],S[i+1],P))n++}return t&&n/t>=0.5}):[];
        if(items.length){lsel={pane,id,p:c.p,items,box:strokesBox(items)}}else toast('Nothing circled. Draw a loop around your writing.');inkRepaint(id,c.p);paintInkBar();return}
      if(lsel){const b=lsel.box;if(c.mode==='move'&&(Math.abs(c.dx)>0.3||Math.abs(c.dy)>0.3))lselReplace(lsel.items.map(s=>xform(s,b[0],b[1],1,c.dx,c.dy)));else if(c.mode==='scale'&&Math.abs(c.k-1)>0.01)lselReplace(lsel.items.map(s=>xform(s,b[0],b[1],c.k,0,0)));else inkRepaint(id,c.p)}
      return}
    if(c.tool==='er'){if(c.del.length){inkUndo.push({id,p:c.p,add:[],del:c.del});inkRedo=[];inkSave(id)}}
    else{const st=c.s;st.pts=st.pts.map(v=>Math.round(v*100)/100);inkPage(id,c.p).push(st);inkUndo.push({id,p:c.p,add:[st],del:[]});inkRedo=[];inkSave(id)}
    if(inkUndo.length>300)inkUndo.shift();inkRepaint(id,c.p);paintInkBar();
  };
  const cancel=()=>{if(!cur)return;const c=cur;cur=null;penDown=false;if(c.del.length){inkPage(pane.rec.id,c.p).push(...c.del)}inkRepaint(pane.rec.id,c.p)};
  s.addEventListener('pointerup',done);s.addEventListener('pointercancel',e=>{if(cur&&e.pointerId===cur.id){if(cur.tool==='lasso'||(cur.tool!=='er'&&cur.s.pts.length>6))done(e);else cancel()}});
}
function inkStep(from,to,undo){
  const op=from.pop();if(!op)return;if(lsel){const s=lsel;lsel=null;inkRepaint(s.id,s.p)}const L=inkPage(op.id,op.p);
  const rem=undo?op.add:op.del,add=undo?op.del:op.add;
  if(op.rep&&rem.length===add.length){rem.forEach((st,j)=>{const i=L.indexOf(st);if(i>=0)L[i]=add[j];else L.push(add[j])})}else{for(const st of rem){const i=L.indexOf(st);if(i>=0)L.splice(i,1)}L.push(...add)}
  to.push(op);inkSave(op.id);inkRepaint(op.id,op.p);
  const pn=panes.find(x=>x.rec&&x.rec.id===op.id);if(pn&&pn.pages[op.p-1]&&Math.abs(pn.curPage()-op.p)>1)pn.goTo({p:op.p,y:0});
  paintInkBar();
}
function paintInkBar(){
  const b=$('#inkbar');if(!b)return;const t=ink.tool;
  const sz=t==='pen'?INK_SZ.pen:t==='hl'?INK_SZ.hl:t==='er'?INK_SZ.er:[],si=t==='pen'?ink.ps:t==='hl'?ink.hs:ink.es;
  const cols=t==='pen'?INK_PEN:t==='hl'?INK_HL:t==='lasso'&&lsel?INK_PEN.concat(INK_HL):[],cc=t==='pen'?ink.pc:t==='hl'?ink.hc:'';
  const pn=activePane||panes[0],hasLb=pn&&pn.rec&&inkLb.some(x=>x.id===pn.rec.id&&x.p===pn.curPage());
  const dot=(v,i)=>{const px=t==='pen'?[3,5,7,9,12,15][i]:t==='hl'?[8,12,16,20][i]:[8,13,19][i];return`<button class="ik sz${i===si?' on':''}" data-sz="${i}" aria-label="Size ${i+1}"><i style="width:${px}px;height:${px}px"></i></button>`};
  b.innerHTML=`<div class="ig"><button class="ik tl${t==='pen'?' on':''}" data-tool="pen" title="Pen">✒️<span>Pen</span></button><button class="ik tl${t==='hl'?' on':''}" data-tool="hl" title="Highlighter">🖍️<span>Highlight</span></button><button class="ik tl${t==='er'?' on':''}" data-tool="er" title="Eraser">🧽<span>Eraser</span></button></div>
  ${sz.length?`<div class="ig">${sz.map(dot).join('')}</div>`:''}${t==='lasso'?`<div class="ig"><span class="ih">${lsel?`${lsel.items.length} selected: drag to move, pull the blue dot to resize, tap a colour`:'Draw a loop around writing to select it'}</span>${lsel?'<button class="ik tg" data-ldel>🗑 Delete</button><button class="ik tg" data-ldone>Deselect</button>':''}</div>`:''}
  ${cols.length?`<div class="ig">${cols.map(c=>`<button class="ik cl${c===cc?' on':''}" data-col="${c}" aria-label="Colour" style="--c:${c}"></button>`).join('')}${t!=='lasso'?`<label class="ik cl cust${cols.includes(cc)?'':' on'}" style="--c:${cols.includes(cc)?'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)':cc}" title="Any colour"><input type="color" id="inkCol" value="${cc}"></label>`:''}</div>`:''}
  <div class="ig">${t==='hl'?`<button class="ik tg${ink.straight?' on':''}" data-tg="straight">Straight lines</button>`:''}${t==='er'?`<button class="ik tg${ink.hlOnly?' on':''}" data-tg="hlOnly">Highlights only</button><button class="ik tg" data-clear>Clear page</button>`:''}<button class="ik tg${ink.pencil?' on':''}" data-tg="pencil" title="When on, your finger and palm only scroll. Only the Pencil or stylus writes.">✋ Pencil only</button></div>
  <div class="ig"><button class="ik tg${hasLb?' on':''}" data-lbl title="Label this page so search finds your writing">🏷 Label${hasLb?' ✓':''}</button><button class="ik" data-undo ${inkUndo.length?'':'disabled'} aria-label="Undo">↶</button><button class="ik" data-redo ${inkRedo.length?'':'disabled'} aria-label="Redo">↷</button><button class="ik done" data-inkx>Done</button></div>`;
  $('#vw').classList.toggle('fing',inkOn&&!ink.pencil);
}
function setInk(on){
  inkOn=on;hideSel();if(!on&&lsel)lselClear();$('#vw').classList.toggle('inking',on);$('#inkbar').hidden=!on;$('#vInk').setAttribute('aria-pressed',on?'true':'false');
  if(on){for(const pn of panes)if(pn.rec)inkLoad(pn.rec.id);paintInkBar();if(!prefs.inkTold){prefs.inkTold=1;savePrefs();toast(ink.pencil?'Write with the Pencil or stylus. Your finger scrolls. Turn off “Pencil only” to write with a finger.':'Write with your finger. Use two fingers to scroll.')}}
  else $('#vw').classList.remove('fing');
}
$('#vInk').onclick=()=>setInk(!inkOn);
$('#inkbar').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if('lbl' in b.dataset){inkLabelDialog();return}
  if('ldel' in b.dataset){if(lsel){const L=inkPage(lsel.id,lsel.p),del=lsel.items;for(const st of del){const i=L.indexOf(st);if(i>=0)L.splice(i,1)}inkUndo.push({id:lsel.id,p:lsel.p,add:[],del});inkRedo=[];inkSave(lsel.id);const s0=lsel;lsel=null;inkRepaint(s0.id,s0.p);toast('Deleted. Tap ↶ to undo.')}paintInkBar();return}
  if('ldone' in b.dataset){lselClear();return}
  if(b.dataset.col&&ink.tool==='lasso'){if(lsel){const c=b.dataset.col;lselReplace(lsel.items.map(st=>Object.assign({},st,{i:uid(),c})))}return}
  if(b.dataset.tool){if(b.dataset.tool!=='lasso'&&lsel)lselClear();ink.tool=b.dataset.tool}
  else if(b.dataset.sz){const i=+b.dataset.sz;if(ink.tool==='pen')ink.ps=i;else if(ink.tool==='hl')ink.hs=i;else ink.es=i}
  else if(b.dataset.col){if(ink.tool==='hl')ink.hc=b.dataset.col;else ink.pc=b.dataset.col}
  else if(b.dataset.tg){ink[b.dataset.tg]=!ink[b.dataset.tg];if(b.dataset.tg==='pencil')toast(ink.pencil?'Only the Pencil writes now. Your hand scrolls.':'Your finger writes now. Use two fingers to scroll.')}
  else if('undo' in b.dataset){inkStep(inkUndo,inkRedo,true);return}
  else if('redo' in b.dataset){inkStep(inkRedo,inkUndo,false);return}
  else if('inkx' in b.dataset){setInk(false);return}
  else if('clear' in b.dataset){const pn=activePane||panes[0];if(!pn||!pn.rec)return;const p=pn.curPage(),L=inkPage(pn.rec.id,p);if(!L.length){toast('Nothing written on this page');return}
    const del=L.splice(0);inkUndo.push({id:pn.rec.id,p,add:[],del});inkRedo=[];inkSave(pn.rec.id);inkRepaint(pn.rec.id,p);toast(`Page ${p} cleared. Tap ↶ to undo.`)}
  saveInkPrefs();paintInkBar();
});
$('#inkbar').addEventListener('input',e=>{if(e.target.id!=='inkCol')return;if(ink.tool==='hl')ink.hc=e.target.value;else ink.pc=e.target.value;saveInkPrefs()});
$('#inkbar').addEventListener('change',e=>{if(e.target.id==='inkCol')paintInkBar()});

/* ================= recently opened ================= */
let recent=[];
const saveRecent=()=>tx('kv','readwrite',s=>s.put(recent,'recent')).catch(()=>{});
function attFind(id){for(const L of Object.values(att))for(const f of L)if(f.id===id)return f;return notes.files.find(f=>f.id===id)||null}
function recentAdd(rec,p){if(!rec)return;const kind=rec.where==='att'?'att':'book';recent=recent.filter(r=>r.id!==rec.id);recent.unshift({kind,id:rec.id,name:rec.name,p:p||1,at:Date.now(),subject:rec.subject||cur});recent.length=Math.min(recent.length,10);saveRecent();paintRecent()}
function recentPage(rec,p){const r=recent.find(x=>x.id===rec.id);if(r&&p){r.p=p;saveRecent();paintRecent()}}
function paintRecent(){
  const el=$('#recent');if(!el)return;
  const L=recent.filter(r=>r.kind==='att'?!!attFind(r.id):lib.has(r.id)).slice(0,6);
  el.hidden=!L.length;el.innerHTML=L.length?`<span class="rl">🕘 Recent</span>${L.map(r=>`<button type="button" class="rc" data-rc="${esc(r.id)}"><b>${r.kind==='att'?'📎 ':''}${esc(r.name)}</b><small>p. ${r.p}</small></button>`).join('')}`:'';
}
$('#recent').addEventListener('click',e=>{const b=e.target.closest('[data-rc]');if(!b)return;const r=recent.find(x=>x.id===b.dataset.rc);if(!r)return;openRecent(r.kind,r.id,r.p)});
function openRecent(kind,id,p){
  if(kind==='att'){const f=attFind(id);if(!f){toast('This file was deleted');return}openAttach(f,{p});return}
  const rec=lib.get(id);if(!rec){toast('This book was removed');return}openBook(rec,{p:p||1,y:0});
}

/* ================= labels on your handwriting, so search finds it ================= */
let inkLb=[];
const saveInkLb=()=>tx('kv','readwrite',s=>s.put(inkLb,'inklb')).catch(()=>{});
function inkLabelDialog(){
  const pn=activePane||panes[0];if(!pn||!pn.rec)return;const p=pn.curPage(),rec=pn.rec,old=inkLb.find(x=>x.id===rec.id&&x.p===p);
  dialog(`<h2>🏷 Label for page ${p}</h2><p class="note" style="margin:0 0 10px">Type what you wrote or drew on this page. Searching any of these words shows this page under <b>Your handwritten notes</b>.</p><label for="ilT">Label</label><input id="ilT" maxlength="200" value="${esc(old?old.t:'')}" placeholder="e.g. Liver span diagram, my mnemonic for causes of hepatomegaly"><div class="row">${old?'<button class="btn ghost left" data-rm>Remove label</button>':''}<button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>`,
    v=>{v=(v||'').trim();inkLb=inkLb.filter(x=>!(x.id===rec.id&&x.p===p));if(v)inkLb.push({id:rec.id,kind:rec.where==='att'?'att':'book',p,t:v,name:rec.name,subject:rec.subject||cur,at:Date.now()});saveInkLb();paintInkBar();toast(v?'Label saved. Search finds this page now.':'Label removed')},
    ()=>{inkLb=inkLb.filter(x=>!(x.id===rec.id&&x.p===p));saveInkLb();paintInkBar();toast('Label removed')});
}
function matchInkLb(Q){const out=[];for(const x of inkLb){if(!(scopeAll||x.subject===cur))continue;if(x.kind==='att'?!attFind(x.id):!lib.has(x.id))continue;const S=' '+toks(x.t+' '+x.name).join(' ')+' ';if(Q.slots.every(s=>slotIn(S,s)))out.push(x)}return out}

/* ================= lasso: circle writing to move, resize, recolour or delete it ================= */
let lsel=null;
function pip(x,y,P){let c=false;for(let i=0,j=P.length-2;i<P.length;j=i,i+=2){const xi=P[i],yi=P[i+1],xj=P[j],yj=P[j+1];if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))c=!c}return c}
function strokesBox(L){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const s of L){const h=(s.w||1)/2,P=s.pts;for(let i=0;i<P.length;i+=3){a=Math.min(a,P[i]-h);b=Math.min(b,P[i+1]-h);c=Math.max(c,P[i]+h);d=Math.max(d,P[i+1]+h)}}return[a,b,c,d]}
function xform(s,ox,oy,k,dx,dy){const P=s.pts.slice();for(let i=0;i<P.length;i+=3){P[i]=Math.round((ox+(P[i]-ox)*k+dx)*100)/100;P[i+1]=Math.round((oy+(P[i+1]-oy)*k+dy)*100)/100}return Object.assign({},s,{i:uid(),pts:P,w:Math.round(s.w*k*1000)/1000})}
function lselReplace(nw){const L=inkPage(lsel.id,lsel.p),old=lsel.items;for(let j=0;j<old.length;j++){const i=L.indexOf(old[j]);if(i>=0)L[i]=nw[j];else L.push(nw[j])}inkUndo.push({id:lsel.id,p:lsel.p,add:nw,del:old,rep:1});inkRedo=[];lsel.items=nw;lsel.box=strokesBox(nw);inkSave(lsel.id);inkRepaint(lsel.id,lsel.p);paintInkBar()}
function lselClear(){if(!lsel)return;const s=lsel;lsel=null;inkRepaint(s.id,s.p);paintInkBar()}
function drawSelBox(g,k,box,handle){g.save();g.setLineDash([6,4]);g.strokeStyle='#2f6db3';g.lineWidth=1.5;const pad=4;g.strokeRect(box[0]*k-pad,box[1]*k-pad,(box[2]-box[0])*k+pad*2,(box[3]-box[1])*k+pad*2);g.setLineDash([]);if(handle){g.fillStyle='#2f6db3';g.beginPath();g.arc(box[2]*k+pad,box[3]*k+pad,9,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(box[2]*k+pad,box[3]*k+pad,4,0,7);g.fill()}g.restore()}

/* ================= share a PDF with your writing on it ================= */
async function exportInk(){
  const pn=activePane||panes[0];if(!pn||!pn.rec||!pn.doc){toast('Open a PDF first');return}
  const rec=pn.rec,iv=await inkLoad(rec.id),pages=Object.keys(iv.p).filter(k=>iv.p[k]&&iv.p[k].length).map(Number).sort((a,b)=>a-b);
  const big=(rec.size||0)>150e6;
  dialog(`<h2>Share PDF with your writing</h2><p class="note" style="margin:0 0 10px">${pages.length?`You wrote on ${pages.length} page${pages.length>1?'s':''}${pages.length<=12?' ('+pages.join(', ')+')':''}.`:'You have not written on this PDF yet. You can still share it.'}${big?' This PDF is very large, so “Only pages I wrote on” is faster.':''}</p><div class="row" style="flex-wrap:wrap">${pages.length?'<button class="btn ghost" data-exp="only">Only pages I wrote on</button>':''}<button class="btn${pages.length?' ghost':''}" data-exp="all">Whole PDF</button><button class="btn ghost" data-x>Cancel</button></div>`,()=>{});
  $('#dlgIn').onclick=e=>{const b=e.target.closest('[data-exp]');if(!b)return;$('#dlg').classList.remove('open');doExport(pn,rec,iv,b.dataset.exp==='only'?pages:null)};
}
async function doExport(pn,rec,iv,only){
  dialog(`<h2>Making the PDF…</h2><p id="exMsg">Getting ready…</p>`,()=>false);const msg=t=>{const m=$('#exMsg');if(m)m.textContent=t};
  try{
    const L=await getPdfLib(),src=await storedFile(rec);if(!src)throw new Error('This PDF is missing.');
    msg('Opening the PDF…');let doc=await L.PDFDocument.load(await src.arrayBuffer(),{ignoreEncryption:true});
    const hex=c=>{const n=parseInt(String(c).replace('#','').padEnd(6,'0').slice(0,6),16);return L.rgb((n>>16&255)/255,(n>>8&255)/255,(n&255)/255)};
    const todo=Object.keys(iv.p).map(Number).filter(p=>iv.p[p]&&iv.p[p].length&&p<=doc.getPageCount());
    let n=0;
    for(const p of todo){msg(`Adding your writing… page ${p}`);
      const page=doc.getPage(p-1),vp=(await pn.doc.getPage(p)).getViewport({scale:1});
      for(const s of iv.p[p]){const P=s.pts;if(!P.length)continue;let d='';
        {const Q=[];for(let i=0;i<P.length;i+=3){const[x,y]=vp.convertToPdfPoint(P[i],P[i+1]);Q.push([x,-y])}const f=v=>v.toFixed(2);d='M '+f(Q[0][0])+' '+f(Q[0][1]);
          if(s.t==='hl')for(let i=1;i<Q.length;i++)d+=' L '+f(Q[i][0])+' '+f(Q[i][1]);
          else for(let i=1;i<Q.length;i++){const last=i===Q.length-1,mx=last?Q[i][0]:(Q[i][0]+Q[i+1][0])/2,my=last?Q[i][1]:(Q[i][1]+Q[i+1][1])/2;d+=` Q ${f(Q[i][0])} ${f(Q[i][1])} ${f(mx)} ${f(my)}`}}
        if(P.length===3){const[x,y]=vp.convertToPdfPoint(P[0],P[1]);d+=` L ${(x+0.05).toFixed(2)} ${(-y).toFixed(2)}`}
        let avg=0;for(let i=2;i<P.length;i+=3)avg+=P[i];avg/=P.length/3;
        const o={x:0,y:0,borderColor:hex(s.c),borderWidth:s.t==='hl'?s.w:Math.max(0.3,s.w*(0.6+0.8*avg)),borderLineCap:s.t==='hl'&&s.sq?L.LineCapStyle.Butt:L.LineCapStyle.Round};
        if(s.t==='hl'){o.borderOpacity=0.45;if(L.BlendMode)o.blendMode=L.BlendMode.Multiply}
        page.drawSvgPath(d,o);n++}
      await tick()}
    if(only&&only.length){msg('Keeping only the pages you wrote on…');const out=await L.PDFDocument.create();const cp=await out.copyPages(doc,only.map(p=>p-1));cp.forEach(x=>out.addPage(x));doc=out}
    msg('Saving…');const bytes=await doc.save();
    const name=`${rec.name}${only?' (my pages)':''} (with notes).pdf`,file=new File([bytes],name,{type:'application/pdf'});
    const canShare=!!(navigator.canShare&&navigator.canShare({files:[file]})),url=URL.createObjectURL(file);
    dialog(`<h2>PDF ready</h2><p>${esc(name)} · ${fmtSize(file.size)}</p><p class="note" style="margin:0 0 14px">${canShare?'Tap <b>Share</b> to send it on WhatsApp, save it to Files or print it.':'Tap Download to save it.'}</p><div class="row"><button class="btn ghost" data-x>Close</button>${canShare?'<button class="btn" id="exShare" type="button">Share</button>':''}<a class="btn${canShare?' ghost':''}" href="${url}" download="${esc(name)}" style="display:inline-grid;place-items:center;text-decoration:none">Download</a></div>`,()=>{});
    if(canShare)$('#exShare').onclick=()=>navigator.share({files:[file],title:name}).catch(()=>{});
  }catch(e){console.error(e);dialog(`<h2>Could not make the PDF</h2><p>${esc(errText(e))}</p><div class="row"><button class="btn" data-x>OK</button></div>`,()=>{})}
}
$('#vShare').onclick=exportInk;

/* ================= spotter quiz from your photos ================= */
let quiz=null;
function attKeyLabel(k){
  const i=k.indexOf(':'),t=k.slice(0,i),id=k.slice(i+1);
  if(t==='sk'){const s=skById(id);return s?s.n:''}
  if(t==='m'){const m=marks.get(id);return m?(m.viva&&m.viva.q||m.text||'').slice(0,200):''}
  if(t==='t'){const x=tracker.get(id);return x?x.name:''}
  if(t==='pf'){const P=CL.PROFORMA[id];return P?P.n:''}
  if(t==='y'){const y=ytl.find(x=>x.id===id);return y?y.title:''}
  return'';
}
const fileBase=n=>String(n||'').replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ').trim();
const camName=n=>/^(img|image|photo|dsc|pxl|screenshot|scan|whatsapp)[\s_-]*\d/i.test(String(n))||/^\d{6,}/.test(String(n));
function quizPool(){
  const out=[];
  for(const[k,L]of Object.entries(att))for(const f of L)if(isImgName(f))out.push({f,src:'att',hint:attKeyLabel(k)});
  for(const f of notes.files)if(f.subject===cur&&isImgName(f)){const fo=f.folder&&nfFolder(f.folder);out.push({f,src:'nf',hint:[boxName(boxOf(f)),fo?fo.name:''].filter(Boolean).join(' › ')})}
  return out;
}
function quizAnswer(it){return it.f.ans||(!camName(it.f.name)?fileBase(it.f.name):'')||it.hint||'(no answer yet: tap ✎ to type it)'}
function openQuiz(onlyMissed){
  let pool=onlyMissed&&quiz?quiz.missed:quizPool();
  if(!pool.length){dialog(`<h2>🧩 Spotter quiz</h2><p>No photos yet. The quiz uses:</p><ul><li>photos in your folders (Lecture PDFs, Other PDFs, or your own buttons like “Spotters”) for <b>${esc(cur)}</b></li><li>photos attached with 📎 anywhere in My study</li></ul><p class="note">Tip: name each photo with its answer (e.g. “Ryle tube”), or type the answer the first time it shows up in the quiz.</p><div class="row"><button class="btn" data-x>OK</button></div>`,()=>{});return}
  pool=pool.slice();for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
  quiz={pool,i:0,got:0,missed:[],show:false};$('#quiz').classList.add('open');document.body.style.overflow='hidden';paintQuiz();
}
async function paintQuiz(){
  const B=$('#quizBody'),q=quiz;if(!q)return;
  if(q.i>=q.pool.length){const tot=q.pool.length;B.innerHTML=`<div class="qend"><h2>Done: ${q.got} of ${tot} right</h2><p class="note">${q.missed.length?`${q.missed.length} to practise again.`:'All correct. Well done!'}</p><div class="row" style="justify-content:center">${q.missed.length?'<button class="btn" type="button" data-qagain="m">Practise the missed ones</button>':''}<button class="btn ghost" type="button" data-qagain="a">Start again</button></div></div>`;$('#quizScore').textContent='';return}
  const it=q.pool[q.i];$('#quizScore').textContent=`${q.i+1} / ${q.pool.length} · ✓ ${q.got}`;
  B.innerHTML=`<div class="qimg"><img id="qImg" alt="Spotter"></div><div class="qans">${q.show?`<p class="qa"><b>${esc(quizAnswer(it))}</b><button type="button" class="btn ghost sm" data-qedit>✎ Answer</button></p>${it.hint&&quizAnswer(it)!==it.hint?`<p class="note">${esc(it.hint)}</p>`:''}<div class="row" style="justify-content:center"><button class="btn ghost" type="button" data-qr="0">✗ Missed</button><button class="btn" type="button" data-qr="1">✓ Got it</button></div>`:`<p class="note">What is this? Say your answer, then tap.</p><div class="row" style="justify-content:center"><button class="btn" type="button" data-qshow>Show answer</button><button class="btn ghost" type="button" data-qopen>Open big</button></div>`}</div>`;
  const file=await nfBlob(it.f);const img=$('#qImg');if(!img)return;if(q.url)URL.revokeObjectURL(q.url);q.url=file?URL.createObjectURL(file):'';if(q.url)img.src=q.url;else img.alt='This photo is missing';
}
function closeQuiz(){$('#quiz').classList.remove('open');if(quiz&&quiz.url)URL.revokeObjectURL(quiz.url);if(!$('#vw').classList.contains('open')&&!$('#study').classList.contains('open'))document.body.style.overflow=''}
$('#quizClose').onclick=closeQuiz;
$('#quizBody').addEventListener('click',e=>{
  const q=quiz;if(!q)return;const t=e.target;
  if(t.closest('[data-qshow]')){q.show=true;paintQuiz();return}
  const r=t.closest('[data-qr]');if(r){const it=q.pool[q.i];if(r.dataset.qr==='1')q.got++;else q.missed.push(it);q.i++;q.show=false;paintQuiz();return}
  const a=t.closest('[data-qagain]');if(a){openQuiz(a.dataset.qagain==='m');return}
  if(t.closest('[data-qopen]')){const it=q.pool[q.i];nfOpenFile(it.f);return}
  if(t.closest('[data-qedit]')){const it=q.pool[q.i];dialog(`<h2>Answer for this photo</h2><input id="qaT" maxlength="200" value="${esc(it.f.ans||'')}" placeholder="e.g. Ryle tube, Colles fracture X-ray"><div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>`,v=>{it.f.ans=(v||'').trim()||undefined;if(it.src==='att')saveAtt();else saveNotes();paintQuiz()});return}
});
$('#quizBtn').onclick=()=>openQuiz(false);

/* ================= YouTube transcripts (pasted once, then searchable) ================= */
function cleanTranscript(s){return String(s||'').replace(/\r/g,'').split('\n').map(l=>l.trim()).filter(l=>l&&!/^(\d{1,2}:)?\d{1,2}:\d{2}$/.test(l)&&!/^\d+ (seconds?|minutes?)(, \d+ seconds?)?$/i.test(l)).join(' ').replace(/\s+/g,' ').trim()}
function transcriptDialog(title,url,text,save){
  dialog(`<h2>📝 Transcript</h2><p class="note" style="margin:0 0 8px"><b>${esc(title)}</b></p><details class="howto"><summary>How to copy a transcript from YouTube</summary><ol><li>Open the video in <b>Safari</b> or <b>Chrome</b> (not the YouTube app): <a href="${esc(url)}" target="_blank" rel="noopener">open it</a>.</li><li>Tap the description under the video, scroll down and tap <b>Show transcript</b>.</li><li>Press and hold the first line, drag to the end to select it all, and tap <b>Copy</b>.</li><li>Come back and paste it below. The times (0:12, 1:05…) are removed for you.</li></ol><p class="note">Not every video has a transcript. You can also type your own notes from the video here.</p></details><textarea id="trT" rows="12" placeholder="Paste the transcript or your notes here">${esc(text||'')}</textarea><div class="row">${text?'<button class="btn ghost left" data-rm>Delete transcript</button>':''}<button class="btn ghost" data-x>Cancel</button><button class="btn" data-ok>Save</button></div>`,
    ()=>{const v=cleanTranscript($('#trT').value);save(v||undefined);toast(v?'Transcript saved. Search finds words from it now.':'Removed')},()=>{save(undefined);toast('Transcript deleted')});
}
function trSnippet(text,Q){if(!text)return'';const low=text.toLowerCase();let at=-1;for(const w of(Q.words||[])){const i=low.indexOf(String(w).slice(0,Math.max(3,String(w).length-1)));if(i>=0&&(at<0||i<at))at=i}if(at<0)return'';const a=Math.max(0,at-60);return(a?'…':'')+text.slice(a,at+100)+'…'}
function matchSkVid(Q){const out=[];for(const k of allSkills())for(const v of(clin.vids&&clin.vids[k.id])||[]){const S=' '+toks((v.t||'')+' '+(v.tr||'')+' '+k.n).join(' ')+' ';if(Q.slots.every(s=>slotIn(S,s)))out.push({v,k})}return out}

/* ================= app version ================= */
const APP_VER='12';
async function checkUpdate(btn){
  if(!('serviceWorker'in navigator)){toast('Updates are automatic in this browser.');return}
  if(btn){btn.disabled=true;btn.textContent='Checking…'}
  try{const r=await navigator.serviceWorker.getRegistration();if(!r){toast('Open the app from the home screen icon to get updates.');return}
    await r.update();await new Promise(res=>setTimeout(res,1500));
    if(r.installing||r.waiting){toast('New version found. Updating…');if(r.waiting)r.waiting.postMessage&&r.waiting.postMessage('skip');setTimeout(()=>location.reload(),2500)}
    else toast(`You have the newest version (${APP_VER}).`)}
  catch(e){toast('Could not check. Are you online?')}
  finally{if(btn){btn.disabled=false;btn.textContent='Check for update'}}
}

/* ================= audio: record lectures, play them inside the app ================= */
const isAudio=(f,file)=>/^audio\//.test((file&&file.type)||f.type||'')||/\.(mp3|m4a|wav|aac|ogg|oga|opus|weba)$/i.test(f.name);
const isVideo=(f,file)=>/^video\//.test((file&&file.type)||f.type||'')||/\.(mp4|mov|m4v|webm)$/i.test(f.name);
let recSt=null;
const fmtDur=s=>{s=Math.max(0,Math.floor(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0')};
const recName=(ext,pre)=>{const d=new Date();return`${pre||'Recording'} ${d.toLocaleDateString(undefined,{day:'numeric',month:'short'})} ${d.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'})}.${ext}`.replace(/[\/:]/g,(c)=>c===':'?'.':'-')};
async function saveRecTo(t,file){
  if(t.kind==='att'){const id='a'+uid(),where=await storeFile(id,file,()=>{});(att[t.k]||(att[t.k]=[])).push({id,name:file.name,type:file.type||'',size:file.size,where,added:Date.now()});await saveAtt();attRefresh();return}
  const id='n'+uid(),where=await storeFile(id,file,()=>{});notes.files.push({id,name:file.name,type:file.type||'',size:file.size,subject:t.subject,box:t.box,folder:t.folder||'',where,added:Date.now()});await saveNotes();render();if($('#nfPanel').classList.contains('open'))paintNotes();
}
const pendKey='recpending';
async function recPending(list){try{await tx('kv','readwrite',s=>s.put(list,pendKey))}catch(e){}}
async function recChunks(rid){const out=[];try{await tx('file','readonly',s=>{const q=s.openCursor(IDBKeyRange.bound('rec:'+rid+':','rec:'+rid+':￿'));q.onsuccess=()=>{const c=q.result;if(c){out.push([+String(c.key).split(':')[2],c.value]);c.continue()}};return q})}catch(e){}out.sort((a,b)=>a[0]-b[0]);return out.map(x=>x[1])}
async function recClean(rid){try{await tx('file','readwrite',s=>s.delete(IDBKeyRange.bound('rec:'+rid+':','rec:'+rid+':￿')))}catch(e){}let L=[];try{L=(await tx('kv','readonly',s=>s.get(pendKey)))||[]}catch(e){}await recPending(L.filter(x=>x.rid!==rid))}
async function recRecover(){
  let L=[];try{L=(await tx('kv','readonly',s=>s.get(pendKey)))||[]}catch(e){}
  for(const p of L){const ch=await recChunks(p.rid);if(ch.length){const type=p.type||ch[0].type||'audio/mp4',ext=/webm/.test(type)?'webm':/ogg/.test(type)?'ogg':'m4a';try{await saveRecTo(p.t,new File(ch,recName(ext,'Recovered recording'),{type}));toast('An unfinished recording was saved: “Recovered recording”')}catch(e){continue}}await recClean(p.rid)}
}
async function startRecording(t){
  if(recSt){toast('A recording is already running');return}
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder){dialog(`<h2>Recording is not available</h2><p>This browser cannot record audio. On iPad, update iPadOS and open the app from the home screen. You can still add audio files with <b>+ Add photo or file</b>.</p><div class="row"><button class="btn" data-x>OK</button></div>`,()=>{});return}
  let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:true}})}
  catch(e){dialog(`<h2>Microphone is blocked</h2><p>Allow the microphone for this app:</p><ul><li><b>iPad:</b> Settings › Safari › Microphone › Ask or Allow, then close the app fully and open it again. If it still asks nothing, tap <b>aA</b> in Safari › Website Settings › Microphone › Allow.</li><li><b>Android Chrome:</b> tap the lock icon next to the address › Permissions › Microphone › Allow.</li></ul><div class="row"><button class="btn" data-x>OK</button></div>`,()=>{});return}
  const mt=['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(x=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(x))||'';
  let mr;try{mr=new MediaRecorder(stream,mt?{mimeType:mt,audioBitsPerSecond:64000}:{})}catch(e){mr=new MediaRecorder(stream)}
  const rid=uid(),chunks=[];let n=0;
  recSt={mr,stream,chunks,rid,t,type:mt,start:Date.now(),acc:0,lock:null,tick:0};
  let L=[];try{L=(await tx('kv','readonly',s=>s.get(pendKey)))||[]}catch(e){}L.push({rid,t,type:mt,at:Date.now()});await recPending(L);
  mr.ondataavailable=e=>{if(e.data&&e.data.size){chunks.push(e.data);const k='rec:'+rid+':'+(n++);tx('file','readwrite',s=>s.put(e.data,k)).catch(()=>{})}};
  mr.onstop=()=>recFinish();
  stream.getAudioTracks().forEach(tr=>tr.addEventListener('ended',()=>{if(recSt&&recSt.mr.state!=='inactive'){recSt.save=true;try{recSt.mr.stop()}catch(e){}}}));
  mr.start(4000);
  try{if(navigator.wakeLock)recSt.lock=await navigator.wakeLock.request('screen')}catch(e){}
  recUi();
  recSt.tick=setInterval(()=>{const s=recSt;if(!s)return;const el=$('#recTime');const ms=s.acc+(s.mr.state==='recording'?Date.now()-s.start:0);if(el)el.textContent=fmtDur(ms/1000);else if(s.mr.state!=='inactive'&&!$('#recDiscard')&&!$('#dlg').classList.contains('open')){recUi()}},500);
}
function recUi(){if(!recSt)return;const s=recSt;dialog(`<h2>🎙 Recording</h2><div class="recui"><span class="recdot${s.mr.state==='paused'?' off':''}"></span><b id="recTime">…</b></div><p class="note" style="margin:0 0 12px">Keep this app open and the screen on. If the iPad locks or you switch apps, the recording stops, but what was recorded is kept.</p><div class="row"><button class="btn ghost left" type="button" id="recCancel">Discard</button><button class="btn ghost" type="button" id="recPause">${s.mr.state==='paused'?'⏺ Resume':'⏸ Pause'}</button><button class="btn" type="button" id="recStop">⏹ Stop and save</button></div>`,()=>false);const d=$('#dlg');d.onclick=null;d.onkeydown=null;
  $('#recStop').onclick=()=>{if(!recSt)return;recSt.save=true;$('#recStop').disabled=true;try{recSt.mr.stop()}catch(e){recFinish()}};
  $('#recPause').onclick=()=>{const s=recSt;if(!s)return;if(s.mr.state==='recording'){s.mr.pause();s.acc+=Date.now()-s.start;recUi()}else{s.mr.resume();s.start=Date.now();recUi()}};
  $('#recCancel').onclick=()=>{dialog(`<h2>Discard this recording?</h2><p>It will be deleted.</p><div class="row"><button class="btn ghost" type="button" id="recBack">Keep recording</button><button class="btn" type="button" id="recDiscard">Discard</button></div>`,()=>false);const d2=$('#dlg');d2.onclick=null;d2.onkeydown=null;
    $('#recBack').onclick=recUi;$('#recDiscard').onclick=()=>{if(recSt){recSt.save=false;try{recSt.mr.stop()}catch(_){recFinish()}}}};
}
async function recFinish(){
  const s=recSt;if(!s||s.done)return;s.done=true;clearInterval(s.tick);
  s.stream.getTracks().forEach(x=>x.stop());try{s.lock&&s.lock.release()}catch(e){}
  await new Promise(r=>setTimeout(r,150));
  recSt=null;$('#dlg').classList.remove('open');
  if(s.save===false){await recClean(s.rid);toast('Recording discarded');return}
  if(!s.chunks.length){await recClean(s.rid);toast('Nothing was recorded');return}
  const type=s.type||s.chunks[0].type||'audio/mp4',ext=/webm/.test(type)?'webm':/ogg/.test(type)?'ogg':'m4a';
  const file=new File(s.chunks,recName(ext),{type});
  try{await saveRecTo(s.t,file);await recClean(s.rid);toast(`Recording saved (${fmtSize(file.size)})`);if(s.t.kind==='att')attDialog(s.t.k)}
  catch(e){toast(e&&e.name==='QuotaExceededError'?'Not enough space to save the recording':'Could not save the recording. It will be recovered next time you open the app.')}
}
// the player stays at the bottom while you read or study
let ap={f:null,url:null,lastSave:0};
const SPEEDS=[1,1.25,1.5,1.75,2,0.75];
function apSave(){const f=ap.f;if(!f)return;const a=$('#apAudio');f.pos=Math.floor(a.currentTime||0);if(notes.files.includes(f))saveNotes();else saveAtt()}
async function playAudio(f,file){
  const a=$('#apAudio');if(ap.f&&ap.f!==f)apSave();
  if(ap.url)URL.revokeObjectURL(ap.url);ap={f,url:URL.createObjectURL(file),lastSave:0};
  $('#apName').textContent=f.name.replace(/\.[^.]+$/,'');a.src=ap.url;a.playbackRate=prefs.apRate||1;$('#apRate').textContent=(prefs.apRate||1)+'×';
  $('#aplayer').hidden=false;
  a.onloadedmetadata=()=>{if(f.pos&&f.pos<(a.duration||1e9)-3){a.currentTime=f.pos;toast('Continuing from '+fmtDur(f.pos))}a.playbackRate=prefs.apRate||1};
  try{await a.play()}catch(e){}
  if('mediaSession'in navigator)try{navigator.mediaSession.metadata=new MediaMetadata({title:f.name.replace(/\.[^.]+$/,''),artist:'MBBS Clinical Pro'});navigator.mediaSession.setActionHandler('seekbackward',()=>{a.currentTime=Math.max(0,a.currentTime-15)});navigator.mediaSession.setActionHandler('seekforward',()=>{a.currentTime+=15})}catch(e){}
}
$('#apAudio').addEventListener('timeupdate',()=>{if(Date.now()-ap.lastSave>5000){ap.lastSave=Date.now();apSave()}});
$('#apAudio').addEventListener('pause',apSave);
$('#apAudio').addEventListener('ended',()=>{if(ap.f){ap.f.pos=0;apSave()}});
$('#apBack').onclick=()=>{const a=$('#apAudio');a.currentTime=Math.max(0,a.currentTime-15)};
$('#apFwd').onclick=()=>{const a=$('#apAudio');a.currentTime=Math.min(a.duration||1e9,a.currentTime+15)};
$('#apRate').onclick=()=>{const a=$('#apAudio'),r=SPEEDS[(SPEEDS.indexOf(prefs.apRate||1)+1)%SPEEDS.length];prefs.apRate=r;savePrefs();a.playbackRate=r;$('#apRate').textContent=r+'×'};
$('#apClose').onclick=()=>{const a=$('#apAudio');apSave();a.pause();a.removeAttribute('src');a.load();if(ap.url)URL.revokeObjectURL(ap.url);ap={f:null,url:null,lastSave:0};$('#aplayer').hidden=true};
function playVideo(f,file){
  const url=URL.createObjectURL(file);
  dialog(`<h2>${esc(f.name)}</h2><video id="vdV" src="${url}" controls playsinline style="width:100%;max-height:65vh;background:#000;border-radius:10px"></video><div class="row"><button class="btn" data-x>Close</button></div>`,()=>{});
  const v=$('#vdV'),mo=new MutationObserver(()=>{if(!$('#dlg').classList.contains('open')||!document.contains(v)){v.pause();URL.revokeObjectURL(url);mo.disconnect()}});mo.observe($('#dlg'),{attributes:true,childList:true,subtree:true});
}

window.__ink=()=>({inkData,panes,inkLb,recent,get lsel(){return lsel}});

if(!pdfjs)$('#status').textContent='The PDF reader failed to load. Reinstall the app.';
else init();
}

