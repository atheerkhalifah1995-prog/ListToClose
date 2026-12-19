/* ShahiTop core: helpers, state, Supabase access, sync, auth */
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'$'+Math.round(+n||0).toLocaleString('en-US');
const num=v=>{const n=parseFloat(String(v??'').replace(/[^\d.-]/g,''));return isFinite(n)?n:null};
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+Number(n||0));return x};
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=new Date();today.setHours(0,0,0,0);
/* A date string is valid only if it survives a round trip: 2027-02-31 is refused, never turned into March 3. Invalid or missing gives null, never today. */
const parse=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||''));if(!m)return null;const d=new Date(+m[1],+m[2]-1,+m[3]);return iso(d)===m[0]?d:null};
const md=d=>d?d.toLocaleDateString('en-US',{month:'short',day:'numeric'}):'not set';
const wd=d=>d?d.toLocaleDateString('en-US',{weekday:'short'}):'';
const fmt=d=>d?wd(d)+', '+md(d):'not set';
const days=d=>d?Math.round((d-today)/864e5):null;
const rel=d=>{if(!d)return 'date missing';const n=days(d);return n===0?'today':n===1?'tomorrow':n===-1?'yesterday':n>0?'in '+n+' days':-n+' days ago'};
const uid=()=>crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));
const toast=(m,kind)=>{const t=$('#toast');t.textContent=m;t.className='on'+(kind?' '+kind:'');clearTimeout(toast.h);toast.h=setTimeout(()=>t.className='',2800)};
const dl=(blob,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},3000)};
const safeName=s=>String(s||'file').replace(/[^\w\s.-]/g,'').trim().slice(0,80)||'file';
const normKey=a=>String(a||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const initials=n=>String(n||'').trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()||'·';
const loadScript=src=>new Promise((ok,no)=>{if(document.querySelector('script[src="'+src+'"]'))return ok();const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no({message:'A component could not load. Check your connection.'});document.head.appendChild(s)});

/* ---------- Supabase ---------- */
const CFG=window.SHAHITOP_CONFIG||{};
let sb=null;
function initClient(){
  if(window.ST_TEST_ADAPTER){sb=window.ST_TEST_ADAPTER;return true}
  if(!CFG.SUPABASE_URL||!CFG.SUPABASE_ANON_KEY||!window.supabase)return false;
  sb=window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  return true;
}

/* ---------- state ---------- */
let S=null; // {user,profile,sub,presentations,listings,deals,activity,exports,ui}
const blankState=user=>({user,profile:null,sub:{plan:'free'},presentations:[],listings:[],deals:[],activity:[],exports:[],ui:{pres:null,listing:null,deal:null,dealTab:'timeline',listTab:'prep'}});

/* table map: how state turns into rows (parents before children) */
const PCOLS=['id','address','city','client_name','beds','baths','sqft','year_built','lot','list_price','highlights','description','payoff','photo_order'];
const DCOLS=['id','state','listing_id','source','address','city','price','buyer','seller','effective_date','option_days','option_fee','earnest_money','financing_days','survey_days','closing_date','steps_done','parties','extraction','source_file','closed_at'];
let STATECOL=true; // deals.state column; falls back to extraction.state until the migration runs
let NULLTERMS=true; // deals may store unknown terms as empty; until the 20261219 migration runs the database needs a stand-in value
const TERMKEYS=['effective_date','closing_date','option_days','financing_days','survey_days'];
/* Unknown terms are listed in extraction.unset, so a stand-in value the database needed is never read back as a real term */
function dealRow(d){const r=pick(d,STATECOL?DCOLS:DCOLS.filter(c=>c!=='state'));const unset=TERMKEYS.filter(k=>d[k]===null||d[k]===undefined||d[k]==='');
  r.extraction=Object.assign({},d.extraction||{},{state:d.state||'TX',unset});
  if(!NULLTERMS){const e=r.effective_date||r.closing_date||iso(today),c=r.closing_date||e;r.effective_date=e;r.closing_date=c<e?e:c;['option_days','financing_days','survey_days'].forEach(k=>{if(r[k]===null||r[k]===undefined)r[k]=0})}
  return r}
const pick=(o,cols)=>{const r={};cols.forEach(c=>{if(o[c]!==undefined)r[c]=o[c]});return r};
const TABLES=[
  ['presentations',()=>S.presentations.map(p=>pick(p,PCOLS))],
  ['comps',()=>S.presentations.flatMap(p=>p.comps.map((c,i)=>({id:c.id,presentation_id:p.id,address:c.address||'',sqft:num(c.sqft)||null,sold_price:num(c.sold_price)||null,days_on_market:num(c.days_on_market),position:i})))],
  ['photos',()=>S.presentations.flatMap(p=>p.photos.map(f=>({id:f.id,presentation_id:p.id,storage_path:f.storage_path})))],
  ['listings',()=>S.listings.map(l=>pick(l,['id','presentation_id','address','city','list_price','status']))],
  ['listing_tasks',()=>S.listings.flatMap(l=>l.tasks.map((t,i)=>({id:t.id,listing_id:l.id,title:t.title,done:!!t.done,position:i})))],
  ['showings',()=>S.listings.flatMap(l=>l.showings.map(s=>({id:s.id,listing_id:l.id,shown_on:s.shown_on,agent_name:s.agent_name||'',interest:+s.interest||3,feedback:s.feedback||''})))],
  ['offers',()=>S.listings.flatMap(l=>l.offers.map(o=>({id:o.id,listing_id:l.id,buyer_name:o.buyer_name||'',price:+o.price,financing:o.financing,concessions:+o.concessions||0,earnest_money:+o.earnest_money||0,option_days:+o.option_days||0,option_fee:+o.option_fee||0,closing_date:o.closing_date||null,accepted_at:o.accepted_at||null})))],
  ['deals',()=>S.deals.map(dealRow)],
  ['deal_tasks',()=>S.deals.flatMap(d=>d.tasks.map((t,i)=>({id:t.id,deal_id:d.id,phase:t.phase,title:t.title,done:!!t.done,position:i})))],
  ['documents',()=>S.deals.flatMap(d=>d.documents.map(x=>({id:x.id,deal_id:d.id,file_name:x.file_name,mime_type:x.mime_type||'application/octet-stream',size_bytes:x.size_bytes||0,storage_path:x.storage_path})))]
];
const LAST={};let profileLast='';
let syncTimer=null,syncing=false,syncAgain=false;
function setSync(t,kind){const el=$('#syncState');if(el){el.textContent=t;el.dataset.k=kind||''}}
function save(){if(!S)return;setSync('Saving…','busy');clearTimeout(syncTimer);syncTimer=setTimeout(sync,500)}
function snapshot(){TABLES.forEach(([t,f])=>{LAST[t]=new Map(f().map(r=>[r.id,JSON.stringify(r)]))});profileLast=JSON.stringify(profileRow())}
const profileRow=()=>pick(S.profile||{},['full_name','brokerage','phone','license_no','accent','bio','headshot_path','logo_path','stats','net_defaults','acquisition','marketing_opt_out']);
/* Rows the database refused (for example a value outside its limits) are set aside, shown as not saved,
   and tried again only after they change. One bad row never blocks the rest. */
const REFUSED=new Map();
async function upsertRows(t,rows){
  let {error}=await sb.from(t).upsert(rows);
  if(error&&t==='deals'&&STATECOL&&/state/i.test(error.message||'')){STATECOL=false;return upsertRows(t,S.deals.filter(d=>rows.some(r=>r.id===d.id)).map(dealRow))}
  if(error&&t==='deals'&&NULLTERMS&&String(error.code)==='23502'){NULLTERMS=false;return upsertRows(t,S.deals.filter(d=>rows.some(r=>r.id===d.id)).map(dealRow))}
  if(!error)return[];
  if(!error.code||rows.length===1){if(!error.code)throw error;return rows.map(r=>({t,id:r.id,json:JSON.stringify(r),message:error.message}))}
  const bad=[];for(const r of rows)bad.push(...await upsertRows(t,[r]));return bad;
}
async function sync(){
  if(!S)return;if(syncing){syncAgain=true;return}syncing=true;
  try{
    const cur={};TABLES.forEach(([t,f])=>cur[t]=f());const refused=[];
    for(const [t] of TABLES){const prev=LAST[t]||new Map();const ch=cur[t].filter(r=>{const j=JSON.stringify(r);return prev.get(r.id)!==j&&REFUSED.get(t+':'+r.id)!==j});
      if(ch.length){const bad=await upsertRows(t,ch);bad.forEach(b=>REFUSED.set(t+':'+b.id,b.json));refused.push(...bad);
        ch.forEach(r=>{if(!bad.some(b=>b.id===r.id))REFUSED.delete(t+':'+r.id)})}}
    for(const [t] of [...TABLES].reverse()){const ids=new Set(cur[t].map(r=>r.id));const gone=[...(LAST[t]||new Map()).keys()].filter(id=>!ids.has(id));
      if(gone.length){const {error}=await sb.from(t).delete().in('id',gone);if(error)throw error}}
    const pr=JSON.stringify(profileRow());if(pr!==profileLast){const {error}=await sb.from('profiles').update(profileRow()).eq('id',S.user.id);if(error)throw error}
    TABLES.forEach(([t])=>{const m=new Map();cur[t].forEach(r=>{if(!refused.some(b=>b.t===t&&b.id===r.id))m.set(r.id,JSON.stringify(r));else if(LAST[t]&&LAST[t].has(r.id))m.set(r.id,LAST[t].get(r.id))});LAST[t]=m});profileLast=pr;
    const nRef=[...REFUSED.keys()].length;
    if(nRef){setSync('Not saved: '+nRef+' change'+(nRef>1?'s were':' was')+' refused','err');if(refused.length)toast('Not saved: '+refused[0].message,'err')}else setSync('All changes saved','ok');
  }catch(e){console.error(e);setSync('Not saved · retrying','err');clearTimeout(syncTimer);syncTimer=setTimeout(sync,5000)}
  finally{syncing=false;if(syncAgain){syncAgain=false;sync()}}
}
async function logAct(message){if(!S)return;const a={id:uid(),message:String(message).slice(0,300),created_at:new Date().toISOString()};S.activity.unshift(a);S.activity=S.activity.slice(0,40);sb.from('activity').insert({id:a.id,message:a.message}).then(()=>{},()=>{})}

/* ---------- load everything for the signed-in user ---------- */
async function loadAll(user){
  // every table is read in pages of 1,000 rows, so nothing goes missing past the first page; activity loads only the latest 40
  const q=async t=>{if(t==='activity')return sb.from(t).select('*').order('created_at',{ascending:false}).limit(40);
    const all=[];for(let from=0;;from+=1000){const r=await sb.from(t).select('*').range(from,from+999);if(r.error)return r;all.push(...(r.data||[]));if(!r.data||r.data.length<1000)return{data:all,error:null}}};
  const names=['profiles','subscriptions','presentations','comps','photos','listings','listing_tasks','showings','offers','deals','deal_tasks','documents','activity','exports'];
  const res=await Promise.all(names.map(q));const R={};res.forEach((r,i)=>{if(r.error)throw r.error;R[names[i]]=r.data||[]});
  const st=blankState(user);
  st.profile=R.profiles[0]||{id:user.id,email:user.email,full_name:'',brokerage:'',phone:'',license_no:'',accent:'#e8492c',bio:'',stats:{},net_defaults:{comm:5.5,cc:1.5}};
  st.sub=R.subscriptions[0]||{plan:'free'};
  const by=(rows,k)=>{const m={};rows.forEach(r=>(m[r[k]]=m[r[k]]||[]).push(r));return m};
  const C=by(R.comps,'presentation_id'),F=by(R.photos,'presentation_id');
  st.presentations=R.presentations.sort((a,b)=>b.updated_at>a.updated_at?1:-1).map(p=>Object.assign(p,{comps:(C[p.id]||[]).sort((a,b)=>a.position-b.position),photos:(F[p.id]||[])}));
  const LT=by(R.listing_tasks,'listing_id'),SH=by(R.showings,'listing_id'),OF=by(R.offers,'listing_id');
  st.listings=R.listings.sort((a,b)=>b.created_at>a.created_at?1:-1).map(l=>Object.assign(l,{tasks:(LT[l.id]||[]).sort((a,b)=>a.position-b.position),showings:(SH[l.id]||[]).sort((a,b)=>b.shown_on>a.shown_on?1:-1),offers:OF[l.id]||[]}));
  const DT=by(R.deal_tasks,'deal_id'),DO=by(R.documents,'deal_id');
  st.deals=R.deals.map(d=>{(((d.extraction||{}).unset)||[]).forEach(k=>{if(TERMKEYS.includes(k))d[k]=null});return d}).sort((a,b)=>(a.closing_date||'9999')>(b.closing_date||'9999')?1:-1).map(d=>Object.assign(d,{state:d.state||(d.extraction&&d.extraction.state)||'TX',parties:d.parties||{},steps_done:d.steps_done||['eff'],tasks:(DT[d.id]||[]).sort((a,b)=>a.position-b.position),documents:DO[d.id]||[]}));
  st.activity=R.activity.sort((a,b)=>b.created_at>a.created_at?1:-1).slice(0,40);
  st.exports=R.exports;
  try{Object.assign(st.ui,JSON.parse(localStorage.getItem('shahitop:ui:'+user.id)||'{}'))}catch(_){}
  return st;
}
const saveUI=()=>{try{localStorage.setItem('shahitop:ui:'+S.user.id,JSON.stringify(S.ui))}catch(_){}};

/* ---------- storage helpers ---------- */
const URLS=new Map();
async function fileURL(bucket,path){if(!path)return null;const k=bucket+':'+path;if(URLS.has(k))return URLS.get(k);
  const p=sb.storage.from(bucket).download(path).then(({data,error})=>{if(error||!data)return null;return URL.createObjectURL(data)}).catch(()=>null);URLS.set(k,p);return p}
async function putFile(bucket,path,blob,type){const {error}=await sb.storage.from(bucket).upload(path,blob,{upsert:true,contentType:type||blob.type||'application/octet-stream'});if(error)throw error;URLS.delete(bucket+':'+path)}
function readImg(file,max,png){return new Promise((ok,no)=>{const fr=new FileReader();fr.onerror=()=>no({message:'That image could not be read.'});fr.onload=()=>{const im=new Image();im.onerror=()=>no({message:'That image could not be read.'});im.onload=()=>{const r=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*r);c.height=Math.round(im.height*r);
  const x=c.getContext('2d');if(!png){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height)}x.drawImage(im,0,0,c.width,c.height);c.toBlob(b=>b?ok(b):no({message:'That image could not be read.'}),png?'image/png':'image/jpeg',.85)};im.src=fr.result};fr.readAsDataURL(file)})}

/* ---------- exports: server enforces one free property per account ----------
   The free allowance belongs to a saved presentation, not to the address text. The server reserves the export
   before the file is made (the key is worked out on the server), the app confirms it once the file is delivered,
   and a reservation that is never confirmed lapses after 10 minutes. */
async function flushSave(){clearTimeout(syncTimer);for(let i=0;syncing&&i<50;i++)await new Promise(r=>setTimeout(r,100));await sync()}
async function allowExport(p,kind){
  if(!p||!String(p.address||'').trim()){toast('Add the property address first','err');return false}
  await flushSave();
  const {data,error}=await sb.rpc('reserve_export',{p_presentation:p.id,p_kind:kind});
  if(!error){S.exports.push({property_key:'pres:'+p.id,presentation_id:p.id,kind});return{id:data}}
  if(/free_export_used/.test(error.message||'')){paywall(fullAddr(p));return false}
  if(String(error.code)==='PGRST202'||/could not find the function|does not exist/i.test(error.message||'')){ // database not updated yet: the earlier check
    const key=normKey(fullAddr(p));const r=await sb.from('exports').insert({property_key:key,kind});
    if(!r.error){S.exports.push({property_key:key,kind});return{legacy:true}}
    if(String(r.error.code)==='42501'||/row-level security/i.test(r.error.message||'')){paywall(fullAddr(p));return false}}
  toast('Could not check your plan. Try again.','err');return false;
}
const confirmExport=r=>r&&r.id?sb.rpc('confirm_export',{p_id:r.id}).then(()=>{},()=>{}):Promise.resolve();
const releaseExport=r=>r&&r.id?sb.rpc('release_export',{p_id:r.id}).then(()=>{},()=>{}):Promise.resolve();
/* which property the free allowance went to, as an address the agent recognises */
const freeUsedOn=()=>{const e=S.exports.find(x=>x.property_key);if(!e)return null;const pid=e.presentation_id||(String(e.property_key).startsWith('pres:')?e.property_key.slice(5):null);
  const p=pid&&S.presentations.find(x=>x.id===pid);return p?fullAddr(p):pid?'another presentation':e.property_key};
const freeUsedFor=p=>{if(!p)return false;const e=S.exports.find(x=>x.property_key);if(!e)return false;return e.presentation_id===p.id||e.property_key==='pres:'+p.id||e.property_key===normKey(fullAddr(p))};
const isPaid=()=>S.sub&&S.sub.plan&&S.sub.plan!=='free';

/* ---------- a plain .zip file (stored, no compression), for the data export ---------- */
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC_T[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
function makeZip(files){const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  const u16=(v,a,i)=>{a[i]=v&255;a[i+1]=(v>>>8)&255},u32=(v,a,i)=>{u16(v&0xFFFF,a,i);u16(v>>>16,a,i+2)};
  for(const f of files){const name=enc.encode(f.name),data=f.data,crc=crc32(data);
    const h=new Uint8Array(30+name.length);u32(0x04034b50,h,0);u16(20,h,4);u16(0x0800,h,6);u16(0,h,8);u32(0,h,10);u32(crc,h,14);u32(data.length,h,18);u32(data.length,h,22);u16(name.length,h,26);u16(0,h,28);h.set(name,30);
    const c=new Uint8Array(46+name.length);u32(0x02014b50,c,0);u16(20,c,4);u16(20,c,6);u16(0x0800,c,8);u16(0,c,10);u32(0,c,12);u32(crc,c,16);u32(data.length,c,20);u32(data.length,c,24);u16(name.length,c,28);u32(off,c,42);c.set(name,46);
    parts.push(h,data);cen.push(c);off+=h.length+data.length}
  const cs=cen.reduce((n,c)=>n+c.length,0),e=new Uint8Array(22);u32(0x06054b50,e,0);u16(files.length,e,8);u16(files.length,e,10);u32(cs,e,12);u32(off,e,16);
  return new Blob([...parts,...cen,e],{type:'application/zip'})}
