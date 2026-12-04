/* ShahiTop core: helpers, state, Supabase access, sync, auth */
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'$'+Math.round(+n||0).toLocaleString('en-US');
const num=v=>{const n=parseFloat(String(v??'').replace(/[^\d.-]/g,''));return isFinite(n)?n:null};
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+Number(n||0));return x};
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=new Date();today.setHours(0,0,0,0);
const parse=s=>{const p=String(s||'').split('-').map(Number);return p.length===3&&p[0]?new Date(p[0],p[1]-1,p[2]):new Date(today)};
const md=d=>d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
const wd=d=>d.toLocaleDateString('en-US',{weekday:'short'});
const fmt=d=>wd(d)+', '+md(d);
const days=d=>Math.round((d-today)/864e5);
const rel=d=>{const n=days(d);return n===0?'today':n===1?'tomorrow':n===-1?'yesterday':n>0?'in '+n+' days':-n+' days ago'};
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
const pick=(o,cols)=>{const r={};cols.forEach(c=>{if(o[c]!==undefined)r[c]=o[c]});return r};
const TABLES=[
  ['presentations',()=>S.presentations.map(p=>pick(p,PCOLS))],
  ['comps',()=>S.presentations.flatMap(p=>p.comps.map((c,i)=>({id:c.id,presentation_id:p.id,address:c.address||'',sqft:num(c.sqft)||null,sold_price:num(c.sold_price)||null,days_on_market:num(c.days_on_market),position:i})))],
  ['photos',()=>S.presentations.flatMap(p=>p.photos.map(f=>({id:f.id,presentation_id:p.id,storage_path:f.storage_path})))],
  ['listings',()=>S.listings.map(l=>pick(l,['id','presentation_id','address','city','list_price','status']))],
  ['listing_tasks',()=>S.listings.flatMap(l=>l.tasks.map((t,i)=>({id:t.id,listing_id:l.id,title:t.title,done:!!t.done,position:i})))],
  ['showings',()=>S.listings.flatMap(l=>l.showings.map(s=>({id:s.id,listing_id:l.id,shown_on:s.shown_on,agent_name:s.agent_name||'',interest:+s.interest||3,feedback:s.feedback||''})))],
  ['offers',()=>S.listings.flatMap(l=>l.offers.map(o=>({id:o.id,listing_id:l.id,buyer_name:o.buyer_name||'',price:+o.price,financing:o.financing,concessions:+o.concessions||0,earnest_money:+o.earnest_money||0,option_days:+o.option_days||0,option_fee:+o.option_fee||0,closing_date:o.closing_date||null,accepted_at:o.accepted_at||null})))],
  ['deals',()=>S.deals.map(d=>{const r=pick(d,STATECOL?DCOLS:DCOLS.filter(c=>c!=='state'));r.extraction=Object.assign({},d.extraction||{},{state:d.state||'TX'});return r})],
  ['deal_tasks',()=>S.deals.flatMap(d=>d.tasks.map((t,i)=>({id:t.id,deal_id:d.id,phase:t.phase,title:t.title,done:!!t.done,position:i})))],
  ['documents',()=>S.deals.flatMap(d=>d.documents.map(x=>({id:x.id,deal_id:d.id,file_name:x.file_name,mime_type:x.mime_type||'application/octet-stream',size_bytes:x.size_bytes||0,storage_path:x.storage_path})))]
];
const LAST={};let profileLast='';
let syncTimer=null,syncing=false,syncAgain=false;
function setSync(t,kind){const el=$('#syncState');if(el){el.textContent=t;el.dataset.k=kind||''}}
function save(){if(!S)return;setSync('Saving…','busy');clearTimeout(syncTimer);syncTimer=setTimeout(sync,500)}
function snapshot(){TABLES.forEach(([t,f])=>{LAST[t]=new Map(f().map(r=>[r.id,JSON.stringify(r)]))});profileLast=JSON.stringify(profileRow())}
const profileRow=()=>pick(S.profile||{},['full_name','brokerage','phone','license_no','accent','bio','headshot_path','logo_path','stats','net_defaults','acquisition','marketing_opt_out']);
async function sync(){
  if(!S)return;if(syncing){syncAgain=true;return}syncing=true;
  try{
    const cur={};TABLES.forEach(([t,f])=>cur[t]=f());
    for(const [t] of TABLES){const prev=LAST[t]||new Map();const ch=cur[t].filter(r=>prev.get(r.id)!==JSON.stringify(r));
      if(ch.length){let {error}=await sb.from(t).upsert(ch);if(error&&t==='deals'&&STATECOL&&/state/i.test(error.message||'')){STATECOL=false;({error}=await sb.from(t).upsert(ch.map(r=>{const c=Object.assign({},r);delete c.state;return c})))}if(error)throw error}}
    for(const [t] of [...TABLES].reverse()){const ids=new Set(cur[t].map(r=>r.id));const gone=[...(LAST[t]||new Map()).keys()].filter(id=>!ids.has(id));
      if(gone.length){const {error}=await sb.from(t).delete().in('id',gone);if(error)throw error}}
    const pr=JSON.stringify(profileRow());if(pr!==profileLast){const {error}=await sb.from('profiles').update(profileRow()).eq('id',S.user.id);if(error)throw error}
    TABLES.forEach(([t])=>{LAST[t]=new Map(cur[t].map(r=>[r.id,JSON.stringify(r)]))});profileLast=pr;
    setSync('All changes saved','ok');
  }catch(e){console.error(e);setSync('Not saved · retrying','err');clearTimeout(syncTimer);syncTimer=setTimeout(sync,5000)}
  finally{syncing=false;if(syncAgain){syncAgain=false;sync()}}
}
async function logAct(message){if(!S)return;const a={id:uid(),message:String(message).slice(0,300),created_at:new Date().toISOString()};S.activity.unshift(a);S.activity=S.activity.slice(0,40);sb.from('activity').insert({id:a.id,message:a.message}).then(()=>{},()=>{})}

/* ---------- load everything for the signed-in user ---------- */
async function loadAll(user){
  const q=t=>sb.from(t).select('*');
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
  st.deals=R.deals.sort((a,b)=>a.closing_date>b.closing_date?1:-1).map(d=>Object.assign(d,{state:d.state||(d.extraction&&d.extraction.state)||'TX',parties:d.parties||{},steps_done:d.steps_done||['eff'],tasks:(DT[d.id]||[]).sort((a,b)=>a.position-b.position),documents:DO[d.id]||[]}));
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

/* ---------- exports: server enforces one free property per account ---------- */
async function allowExport(propKey,kind){
  const key=normKey(propKey);if(!key){toast('Add the property address first','err');return false}
  const {error}=await sb.from('exports').insert({property_key:key,kind});
  if(!error){S.exports.push({property_key:key,kind});return true}
  if(String(error.code)==='42501'||/row-level security/i.test(error.message||'')){paywall(propKey);return false}
  toast('Could not check your plan. Try again.','err');return false;
}
const freeUsedOn=()=>{const e=S.exports.find(x=>x.property_key);return e?e.property_key:null};
const isPaid=()=>S.sub&&S.sub.plan&&S.sub.plan!=='free';
