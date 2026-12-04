/* ShahiTop Admin CRM */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=n=>Number(n||0).toLocaleString('en-US');
const usd=c=>'$'+(Number(c||0)/100).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:2});
const pct=(a,b)=>b?Math.round(a/b*1000)/10+'%':'—';
const dshort=d=>d?new Date(d).toLocaleDateString('en-US',{month:'short',day:'numeric'}):'—';
const dlong=d=>d?new Date(d).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}):'—';
const ago=d=>{if(!d)return'Never';const s=(Date.now()-new Date(d))/1000;if(s<60)return'Just now';if(s<3600)return Math.floor(s/60)+' min ago';if(s<86400)return Math.floor(s/3600)+' h ago';const n=Math.floor(s/86400);return n<30?n+' d ago':dshort(d)};
const toast=(m,err)=>{const t=$('#toast');t.textContent=m;t.className='on'+(err?' err':'');clearTimeout(toast.h);toast.h=setTimeout(()=>t.className='',3200)};
const STAGES=[['new','New'],['lead','Lead'],['active','Active'],['trial','Trial'],['customer','Customer'],['at_risk','At risk'],['churned','Churned']];
const stageLabel=s=>(STAGES.find(x=>x[0]===s)||[0,s])[1];
const SAMPLE={full_name:'Jordan Reyes',brokerage:'Hill Country Realty',email:'jordan@example.com'};
const APP_URL=(window.SHAHITOP_CONFIG&&window.SHAHITOP_CONFIG.SITE_URL||'https://atheerkhalifah1995-prog.github.io/ListToClose/')+'app/';
const SITE=(window.SHAHITOP_CONFIG&&window.SHAHITOP_CONFIG.SITE_URL)||'https://atheerkhalifah1995-prog.github.io/ListToClose/';
let sb=null,ME=null,DAYS=30,CUST=[],SEL=new Set(),TPL=[],CURT=null,cache={};

/* ---------- boot & auth ---------- */
function show(id){['boot','gate','shell'].forEach(x=>$('#'+x).hidden=x!==id)}
async function boot(){
  const C=window.SHAHITOP_CONFIG||{};
  sb=window.ST_TEST_ADAPTER||(window.supabase&&C.SUPABASE_URL?window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY,{auth:{flowType:'pkce',persistSession:true,detectSessionInUrl:true}}):null);
  if(!sb){show('gate');$('#gErr').textContent='The database is not configured.';return}
  sb.auth.onAuthStateChange((ev,s)=>{if(s&&s.user&&(!ME||ME.id!==s.user.id))enter(s.user)});
  const {data}=await sb.auth.getSession();if(data&&data.session)enter(data.session.user);else show('gate');
}
async function enter(user){
  ME=user;const {data:ok,error}=await sb.rpc('is_admin');
  if(error||!ok){show('gate');$('#gateMsg').textContent='This account ('+user.email+') is not an admin.';$('#gGo').textContent='Sign in with another email';await sb.auth.signOut();ME=null;return}
  $('#meMail').textContent=user.email;show('shell');
  if(!location.hash||location.hash.includes('code=')||location.hash.includes('access_token'))history.replaceState(null,'',location.pathname+'#overview');
  route();
}
$('#gateForm').addEventListener('submit',async e=>{e.preventDefault();const email=$('#gEmail').value.trim();if(!/^\S+@\S+\.\S+$/.test(email)){$('#gErr').textContent='Enter a valid email.';return}
  $('#gGo').disabled=true;const {error}=await sb.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:location.origin+location.pathname}});$('#gGo').disabled=false;
  if(error){$('#gErr').textContent=/signups? not allowed|not found/i.test(error.message)?'No account with this email. Sign up in the app first.':'Could not send the link. Try again in a minute.';return}
  $('#gateMsg').textContent='Check '+email+' and open the link in this browser.';$('#gErr').textContent=''});
$('#signOut').addEventListener('click',async()=>{await sb.auth.signOut();ME=null;show('gate')});

/* ---------- routing ---------- */
const VIEWS={overview:'Overview',customers:'Customers',billing:'Subscriptions & payments',marketing:'Marketing',emails:'Emails',waitlist:'Waitlist'};
function route(){if(!ME)return;let v=location.hash.slice(1).split('/')[0];if(!VIEWS[v])v='overview';
  Object.keys(VIEWS).forEach(k=>$('#v-'+k).hidden=k!==v);$$('.side nav a').forEach(a=>a.dataset.v===v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  $('#title').textContent=VIEWS[v];document.title=VIEWS[v]+' · ShahiTop Admin';$('#range').hidden=!['overview','marketing'].includes(v);
  ({overview:loadOverview,customers:loadCustomers,billing:loadBilling,marketing:loadMarketing,emails:loadEmails,waitlist:loadBilling})[v]()}
addEventListener('hashchange',route);
$('#range').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;DAYS=+b.dataset.days;$$('#range button').forEach(x=>x.setAttribute('aria-pressed',x===b));route()});
$('#refresh').addEventListener('click',route);
const rpc=async(fn,args)=>{const {data,error}=await sb.rpc(fn,args||{});if(error){toast(error.message||'Request failed','err');throw error}return data};

/* ---------- overview ---------- */
async function loadOverview(){
  const [o,m,c]=await Promise.all([rpc('admin_overview',{p_days:DAYS}),rpc('admin_marketing',{p_days:DAYS}),rpc('admin_customers',{p_search:'',p_plan:'',p_stage:''})]);
  const conv=pct(o.signups,o.visitors);
  $('#kpis').innerHTML=[['Visitors',nf(o.visitors),nf(o.views)+' page views'],['Sign-ups',nf(o.signups),conv+' of visitors'],['Customers',nf(o.users),nf(o.waitlist)+' on the waitlist'],['Paying',nf(o.paying),pct(o.paying,o.users)+' of customers'],['MRR',usd(o.mrr_cents),usd(o.revenue_cents)+' collected in period',1]]
    .map(k=>`<div class="kpi${k[3]?' accent':''}"><span>${k[0]}</span><b>${k[1]}</b><small>${k[2]}</small></div>`).join('');
  drawChart($('#chart'),o.series||[]);
  const F=o.funnel||{},steps=[['Visited the site',F.visitors],['Signed up',F.signups],['Built a presentation',F.presentation],['Exported a PDF',F.exported],['Added a deal',F.deal],['Became paying',F.paid]],top=Math.max(1,F.visitors||0,F.signups||0);
  $('#funnel').innerHTML=steps.map((s,i)=>`<li><span>${s[0]}${i?`<small>${pct(s[1],steps[i-1][1])} of previous step</small>`:''}</span><span class="fb"><i style="width:${Math.round((s[1]||0)/top*100)}%"></i></span><b>${nf(s[1])}</b></li>`).join('');
  $('#ovSources').innerHTML=(m.sources||[]).length?`<ul class="mini">${m.sources.slice(0,6).map(s=>`<li><span>${esc(s.source)}</span><em>${nf(s.visitors)} visitors · ${nf(s.signups)} sign-ups</em></li>`).join('')}</ul>`:'<p class="empty">No visits yet.</p>';
  const U=o.usage||{};$('#ovUsage').innerHTML=[['Presentations',U.presentations],['Deals',U.deals],['PDF and kit exports',U.exports],['AI contract reads',U.contract_reads]].map(x=>`<div><b>${nf(x[1])}</b><span>${x[0]}</span></div>`).join('');
  $('#ovNew').innerHTML=c.length?`<ul class="mini">${c.slice(0,6).map(u=>`<li><a href="#customers" data-open="${u.id}">${esc(u.name||u.email)}</a><em>${dshort(u.created_at)}</em></li>`).join('')}</ul>`:'<p class="empty">No customers yet.</p>';
}
function drawChart(el,S){
  if(!S.length){el.innerHTML='<p class="empty">No data yet.</p>';return}
  const W=el.clientWidth||600,H=230,P={l:34,r:10,t:10,b:24},mx=Math.max(1,...S.map(d=>Math.max(d.visitors,d.signups)));
  const x=i=>P.l+(S.length===1?0:i*(W-P.l-P.r)/(S.length-1)),y=v=>H-P.b-v/mx*(H-P.t-P.b);
  const line=k=>S.map((d,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(d[k]).toFixed(1)).join(' ');
  const area=line('visitors')+` L${x(S.length-1)} ${H-P.b} L${x(0)} ${H-P.b} Z`;
  const ticks=[0,.5,1].map(f=>Math.round(mx*f));const step=Math.max(1,Math.ceil(S.length/7));
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Daily visitors and sign-ups"><defs><linearGradient id="ga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#4c78c9" stop-opacity=".22"/><stop offset="1" stop-color="#4c78c9" stop-opacity="0"/></linearGradient></defs>
  ${ticks.map(t=>`<line x1="${P.l}" x2="${W-P.r}" y1="${y(t)}" y2="${y(t)}" stroke="#eef2f7"/><text x="${P.l-6}" y="${y(t)+4}" font-size="11" fill="#6b7280" text-anchor="end">${t}</text>`).join('')}
  ${S.map((d,i)=>i%step===0?`<text x="${x(i)}" y="${H-6}" font-size="11" fill="#6b7280" text-anchor="middle">${dshort(d.d+'T12:00')}</text>`:'').join('')}
  <path d="${area}" fill="url(#ga)"/><path d="${line('visitors')}" fill="none" stroke="#4c78c9" stroke-width="2.2"/><path d="${line('signups')}" fill="none" stroke="#e8492c" stroke-width="2.2"/>
  <line id="hov" y1="${P.t}" y2="${H-P.b}" stroke="#12131a" stroke-opacity=".15" hidden/></svg><div class="tip" hidden></div>`;
  const svg=el.querySelector('svg'),tip=el.querySelector('.tip'),hov=el.querySelector('#hov');
  svg.addEventListener('mousemove',e=>{const r=svg.getBoundingClientRect(),px=(e.clientX-r.left)*W/r.width;const i=Math.max(0,Math.min(S.length-1,Math.round((px-P.l)/((W-P.l-P.r)/Math.max(1,S.length-1)))));
    hov.removeAttribute('hidden');hov.setAttribute('x1',x(i));hov.setAttribute('x2',x(i));tip.hidden=false;tip.style.left=(x(i)/W*100)+'%';tip.style.top=(y(S[i].visitors)/H*100)+'%';
    tip.textContent=`${dshort(S[i].d+'T12:00')}: ${S[i].visitors} visitors, ${S[i].signups} sign-ups`});
  svg.addEventListener('mouseleave',()=>{tip.hidden=true;hov.setAttribute('hidden','')});
}

/* ---------- customers ---------- */
$('#cStage').innerHTML='<option value="">All stages</option>'+STAGES.map(s=>`<option value="${s[0]}">${s[1]}</option>`).join('');
async function loadCustomers(){
  CUST=await rpc('admin_customers',{p_search:$('#cSearch').value.trim(),p_plan:$('#cPlan').value,p_stage:$('#cStage').value});SEL=new Set([...SEL].filter(id=>CUST.some(c=>c.id===id)));renderCustomers()}
function renderCustomers(){
  $('#cEmailSel').disabled=!SEL.size;$('#cEmailSel').textContent=SEL.size?`Email ${SEL.size} selected`:'Email selected';
  $('#cTable').innerHTML=CUST.length?`<thead><tr><th><input type="checkbox" id="cAll" aria-label="Select all"${SEL.size===CUST.length?' checked':''}></th><th>Customer</th><th>Plan</th><th>Stage</th><th>Source</th><th class="n">Presentations</th><th class="n">Deals</th><th>Last seen</th><th>Joined</th></tr></thead><tbody>${CUST.map(c=>`<tr class="click" data-open="${c.id}"><td><input type="checkbox" data-sel="${c.id}" aria-label="Select ${esc(c.email)}"${SEL.has(c.id)?' checked':''}></td><td class="who"><b>${esc(c.name||'No name yet')}</b><span>${esc(c.email)}${c.brokerage?' · '+esc(c.brokerage):''}</span></td><td><span class="pill ${esc(c.plan)}">${esc(c.plan||'free')}</span></td><td><span class="pill ${esc(c.stage)}">${esc(stageLabel(c.stage))}</span>${(c.tags||[]).map(t=>` <span class="tag">${esc(t)}</span>`).join('')}</td><td>${esc(c.source||'—')}${c.campaign?`<br><span class="hint">${esc(c.campaign)}</span>`:''}</td><td class="n">${nf(c.presentations)}</td><td class="n">${nf(c.deals)}</td><td>${ago(c.last_seen)}</td><td>${dshort(c.created_at)}</td></tr>`).join('')}</tbody>`:'<tbody><tr><td class="empty">No customers match.</td></tr></tbody>'}
let sT;$('#cSearch').addEventListener('input',()=>{clearTimeout(sT);sT=setTimeout(loadCustomers,300)});
['#cPlan','#cStage'].forEach(s=>$(s).addEventListener('change',loadCustomers));
$('#cTable').addEventListener('change',e=>{const t=e.target;if(t.id==='cAll'){SEL=t.checked?new Set(CUST.map(c=>c.id)):new Set();renderCustomers()}else if(t.dataset.sel){t.checked?SEL.add(t.dataset.sel):SEL.delete(t.dataset.sel);$('#cEmailSel').disabled=!SEL.size;$('#cEmailSel').textContent=SEL.size?`Email ${SEL.size} selected`:'Email selected'}});
$('#cEmailSel').addEventListener('click',()=>{location.hash='#emails';setTimeout(()=>{$('#eSelOpt').hidden=false;$('#eSelOpt').textContent=`Selected customers (${SEL.size})`;$('#eAud').value='selected';audCount()},50)});
const csv=(rows,cols)=>[cols.map(c=>c[0]).join(',')].concat(rows.map(r=>cols.map(c=>'"'+String(c[1](r)??'').replace(/"/g,'""')+'"').join(','))).join('\n');
const dl=(name,text)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
$('#cExport').addEventListener('click',()=>dl('shahitop-customers.csv',csv(CUST,[['Name',c=>c.name],['Email',c=>c.email],['Brokerage',c=>c.brokerage],['Phone',c=>c.phone],['Plan',c=>c.plan],['Stage',c=>c.stage],['Tags',c=>(c.tags||[]).join(' ')],['Source',c=>c.source],['Campaign',c=>c.campaign],['Presentations',c=>c.presentations],['Deals',c=>c.deals],['Exports',c=>c.exports],['Last seen',c=>c.last_seen],['Joined',c=>c.created_at],['Unsubscribed',c=>c.opt_out?'yes':'no']])));

/* ---------- customer drawer ---------- */
document.addEventListener('click',e=>{const o=e.target.closest('[data-open]');if(o&&!e.target.closest('input')){e.preventDefault();openCustomer(o.dataset.open)}if(e.target.closest('[data-close]'))$('#drawer').hidden=true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('#drawer').hidden=true;$$('.modal').forEach(m=>m.hidden=true)}});
async function openCustomer(id){
  $('#drawer').hidden=false;$('#dBody').innerHTML='<div class="empty">Loading…</div>';
  const d=await rpc('admin_customer',{p_user:id});if(!d){$('#dBody').innerHTML='<div class="empty">Customer not found.</div>';return}
  const p=d.profile,s=d.subscription||{},c=d.contact||{stage:'new',tags:[]},k=d.counts||{},acq=p.acquisition||{};
  $('#dName').textContent=p.full_name||p.email;$('#dMeta').textContent=[p.email,p.brokerage,p.phone].filter(Boolean).join(' · ');
  const list=(arr,f,emptyText)=>arr&&arr.length?`<ul class="tl">${arr.map(f).join('')}</ul>`:`<p class="hint">${emptyText}</p>`;
  $('#dBody').innerHTML=`
  <div class="dstats">${[['Presentations',k.presentations],['Deals',k.deals],['Listings',k.listings],['Exports',k.exports],['Contract reads',k.contract_reads],['Page views',k.views]].map(x=>`<div><b>${nf(x[1])}</b><span>${x[0]}</span></div>`).join('')}</div>
  <div class="card"><div class="ch"><h2>Relationship</h2></div>
    <div class="row" style="align-items:flex-end;gap:10px;flex-wrap:wrap">
      <label style="flex:1;min-width:150px;margin:0">Stage<select id="dStage">${STAGES.map(x=>`<option value="${x[0]}"${x[0]===c.stage?' selected':''}>${x[1]}</option>`).join('')}</select></label>
      <label style="flex:2;min-width:200px;margin:0">Tags, separated by commas<input id="dTags" value="${esc((c.tags||[]).join(', '))}" placeholder="texas, vip, referred"></label>
      <button class="pri" id="dSave">Save</button></div></div>
  <div class="card"><div class="ch"><h2>Plan</h2><span class="pill ${esc(s.plan)}">${esc(s.plan||'free')} · ${esc(s.status||'active')}</span></div>
    <div class="row" style="gap:8px;flex-wrap:wrap"><select id="dPlan" style="width:auto"><option value="free">Free</option><option value="solo">Solo</option><option value="team">Team</option></select><button class="ghost" id="dPlanGo">Change plan</button><span class="hint">${s.current_period_end?'Renews '+dshort(s.current_period_end):'Granting a plan here does not charge the customer.'}</span></div></div>
  <div class="card"><div class="ch"><h2>Notes</h2></div>
    <label style="margin-bottom:8px">Add a note<textarea id="dNote" rows="2" placeholder="Call notes, requests, follow-ups"></textarea></label>
    <div class="row" style="margin-bottom:8px"><span class="grow"></span><button class="ghost sm" id="dNoteGo">Add note</button></div>
    ${list(d.notes,n=>`<li class="notes"><time>${dshort(n.at)}</time><div style="display:flex;gap:8px"><p style="flex:1">${esc(n.body)}</p><button class="ghost sm" data-delnote="${n.id}" aria-label="Delete note">×</button></div></li>`,'No notes yet.')}</div>
  <div class="card"><div class="ch"><h2>Details</h2><button class="ghost sm" id="dMail">Email this customer</button></div><dl class="kv">
    <dt>Joined</dt><dd>${dlong(p.created_at)}</dd><dt>Came from</dt><dd>${esc(acq.utm_source||acq.ref_domain||(p.acquisition?'Direct':'Not recorded'))}${acq.utm_campaign?' · '+esc(acq.utm_campaign):''}</dd>
    <dt>First page</dt><dd>${esc(acq.landing||'—')}</dd><dt>License</dt><dd>${esc(p.license_no||'—')}</dd><dt>Marketing email</dt><dd>${p.marketing_opt_out?'Unsubscribed':'Subscribed'}</dd></dl></div>
  <div class="card"><div class="ch"><h2>Activity in the app</h2></div>${list(d.activity,a=>`<li><time>${dshort(a.at)}</time><span>${esc(a.message)}</span></li>`,'No activity yet.')}</div>
  <div class="card"><div class="ch"><h2>Pages visited</h2></div>${list(d.views,v=>`<li><time>${dlong(v.at)}</time><span>${esc(v.kind==='view'?v.path:v.kind+' · '+v.path)}</span></li>`,'No visits recorded.')}</div>
  <div class="card"><div class="ch"><h2>Emails sent</h2></div>${list(d.emails,m=>`<li><time>${dshort(m.at)}</time><span>${esc(m.subject)} <span class="pill ${esc(m.status)}">${esc(m.status)}</span></span></li>`,'No emails sent yet.')}</div>
  <div class="card"><div class="ch"><h2>Payments</h2></div>${list(d.payments,y=>`<li><time>${dshort(y.created_at)}</time><span>${usd(y.amount_cents)} · ${esc(y.description||'')} <span class="pill ${esc(y.status)}">${esc(y.status)}</span></span></li>`,'No payments yet.')}</div>`;
  $('#dPlan').value=s.plan||'free';
  $('#dSave').onclick=async()=>{await rpc('admin_save_contact',{p_user:id,p_stage:$('#dStage').value,p_tags:$('#dTags').value.split(',').map(t=>t.trim().toLowerCase()).filter(Boolean).slice(0,12)});toast('Saved');if(!$('#v-customers').hidden)loadCustomers()};
  $('#dPlanGo').onclick=()=>confirmBox(`Change ${p.email} to the ${$('#dPlan').value} plan? This does not charge them.`,async()=>{await rpc('admin_set_plan',{p_user:id,p_plan:$('#dPlan').value,p_status:'active'});toast('Plan changed');openCustomer(id)});
  $('#dNoteGo').onclick=async()=>{const b=$('#dNote').value.trim();if(!b)return;await rpc('admin_add_note',{p_user:id,p_body:b});openCustomer(id)};
  $('#dBody').querySelectorAll('[data-delnote]').forEach(b=>b.onclick=async()=>{await rpc('admin_delete_note',{p_id:b.dataset.delnote});openCustomer(id)});
  $('#dMail').onclick=()=>{SEL=new Set([id]);$('#drawer').hidden=true;location.hash='#emails';setTimeout(()=>{$('#eSelOpt').hidden=false;$('#eSelOpt').textContent='Selected customers (1)';$('#eAud').value='selected';audCount()},50)};
}

/* ---------- billing & waitlist ---------- */
async function loadBilling(){
  const b=await rpc('admin_billing');cache.billing=b;
  const subs=b.subscriptions||[],pays=b.payments||[],plans=b.plans||{},mrr=subs.reduce((a,s)=>a+(s.mrr_cents||0),0),paid=pays.filter(p=>p.status==='succeeded').reduce((a,p)=>a+p.amount_cents,0);
  $('#bKpis').innerHTML=[['MRR',usd(mrr),'Monthly recurring revenue',1],['Paying',nf((plans.solo||0)+(plans.team||0)),`${nf(plans.solo||0)} Solo · ${nf(plans.team||0)} Team`],['Free accounts',nf(plans.free||0),''],['Collected',usd(paid),nf(pays.length)+' payments']].map(k=>`<div class="kpi${k[3]?' accent':''}"><span>${k[0]}</span><b>${k[1]}</b><small>${k[2]}</small></div>`).join('');
  $('#stripeNote').hidden=pays.length>0;
  $('#bSubs').innerHTML=subs.length?`<thead><tr><th>Customer</th><th>Plan</th><th>Status</th><th class="n">MRR</th><th>Renews</th></tr></thead><tbody>${subs.map(s=>`<tr class="click" data-open="${s.user_id}"><td class="who"><b>${esc(s.name||s.email)}</b><span>${esc(s.email)}</span></td><td><span class="pill ${esc(s.plan)}">${esc(s.plan)}</span></td><td>${esc(s.status)}</td><td class="n">${usd(s.mrr_cents)}</td><td>${dshort(s.period_end)}</td></tr>`).join('')}</tbody>`:'<tbody><tr><td class="empty">No paid subscriptions yet.</td></tr></tbody>';
  $('#bPays').innerHTML=pays.length?`<thead><tr><th>Date</th><th>Customer</th><th class="n">Amount</th><th>Status</th></tr></thead><tbody>${pays.map(p=>`<tr${p.user_id?` class="click" data-open="${p.user_id}"`:''}><td>${dshort(p.created_at)}</td><td>${esc(p.email||'—')}<br><span class="hint">${esc(p.description||'')}</span></td><td class="n">${usd(p.amount_cents)}</td><td><span class="pill ${esc(p.status)}">${esc(p.status)}</span></td></tr>`).join('')}</tbody>`:'<tbody><tr><td class="empty">No payments yet.</td></tr></tbody>';
  const w=b.waitlist||[];$('#wCount').textContent=nf(w.length)+' people on the waitlist';
  $('#wTable').innerHTML=w.length?`<thead><tr><th>Email</th><th>Source</th><th>Joined</th></tr></thead><tbody>${w.map(x=>`<tr><td>${esc(x.email)}</td><td>${esc(x.source)}</td><td>${dlong(x.created_at)}</td></tr>`).join('')}</tbody>`:'<tbody><tr><td class="empty">Nobody on the waitlist yet.</td></tr></tbody>';
}
$('#wExport').addEventListener('click',()=>dl('shahitop-waitlist.csv',csv((cache.billing&&cache.billing.waitlist)||[],[['Email',x=>x.email],['Source',x=>x.source],['Joined',x=>x.created_at]])));
$('#wEmail').addEventListener('click',()=>{location.hash='#emails';setTimeout(()=>{$('#eAud').value='waitlist';audCount()},50)});

/* ---------- marketing ---------- */
async function loadMarketing(){
  const m=await rpc('admin_marketing',{p_days:DAYS});
  const T=(el,head,rows,emptyText)=>{$(el).innerHTML=rows.length?`<thead><tr>${head.map(h=>`<th${h[1]?' class="n"':''}>${h[0]}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody>`:`<tbody><tr><td class="empty">${emptyText}</td></tr></tbody>`};
  T('#mSources',[['Source'],['Visitors',1],['Sign-ups',1],['Conversion',1]],(m.sources||[]).map(s=>`<tr><td>${esc(s.source)}</td><td class="n">${nf(s.visitors)}</td><td class="n">${nf(s.signups)}</td><td class="n">${pct(s.signups,s.visitors)}</td></tr>`),'No visits in this period.');
  T('#mPages',[['Page'],['Views',1],['Visitors',1]],(m.pages||[]).map(p=>`<tr><td>${esc(p.path)}</td><td class="n">${nf(p.views)}</td><td class="n">${nf(p.visitors)}</td></tr>`),'No page views yet.');
  T('#mCamps',[['Campaign'],['Source'],['Visitors',1],['Sign-ups',1]],(m.campaigns||[]).map(c=>`<tr><td>${esc(c.campaign)}</td><td>${esc(c.source)}${c.medium?' / '+esc(c.medium):''}</td><td class="n">${nf(c.visitors)}</td><td class="n">${nf(c.signups)}</td></tr>`),'No tagged campaigns yet. Build a tracked link to start.');
  T('#mCtas',[['Button'],['Page'],['Clicks',1]],(m.ctas||[]).map(c=>`<tr><td>${esc(c.label)}</td><td>${esc(c.path)}</td><td class="n">${nf(c.clicks)}</td></tr>`),'No clicks yet.');
  T('#mFeed',[['When'],['Event'],['Page'],['Source'],['Device']],(m.recent||[]).map(r=>`<tr><td>${ago(r.at)}</td><td>${r.kind==='view'?'Page view':r.kind==='cta'?'Clicked '+esc(r.label||''):r.kind==='signup'?'<b>Signed up</b>':esc(r.kind)}</td><td>${esc(r.path)}</td><td>${esc(r.source)}</td><td>${esc(r.device||'')}</td></tr>`),'Nothing yet.');
  const dv=m.devices||{},tot=Object.values(dv).reduce((a,b)=>a+b,0)||1;
  $('#mDevices').innerHTML=Object.keys(dv).length?Object.entries(dv).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div><span>${esc(k)}</span><i style="width:${Math.round(v/tot*100)}%"></i><em>${Math.round(v/tot*100)}%</em></div>`).join(''):'<p class="hint">No data yet.</p>';
}
const openModal=id=>{$('#'+id).hidden=false;const f=$('#'+id).querySelector('input,select,button.pri');if(f)f.focus()};
$$('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m||e.target.closest('[data-mclose]'))m.hidden=true}));
$('#mBuilder').addEventListener('click',()=>{openModal('linkModal');buildLink()});
const slug=v=>v.trim().toLowerCase().replace(/[^a-z0-9_-]+/g,'_').replace(/^_|_$/g,'');
function buildLink(){const p=$('#lbPage').value,u=new URL(SITE+(p.startsWith('#')?'':p));const q={utm_source:slug($('#lbSrc').value),utm_medium:slug($('#lbMed').value),utm_campaign:slug($('#lbCamp').value)};Object.entries(q).forEach(([k,v])=>v&&u.searchParams.set(k,v));if(p.startsWith('#'))u.hash=p;$('#lbOut').value=u.toString()}
['#lbPage','#lbSrc','#lbMed','#lbCamp'].forEach(s=>$(s).addEventListener('input',buildLink));
$('#lbForm').addEventListener('submit',async e=>{e.preventDefault();if(!slug($('#lbSrc').value)){$('#lbSrc').focus();return}buildLink();try{await navigator.clipboard.writeText($('#lbOut').value);toast('Link copied')}catch(_){$('#lbOut').select()}});

/* ---------- emails ---------- */
let emailsLoaded=false;
async function loadEmails(){
  const {data,error}=await sb.from('email_templates').select('*').order('updated_at',{ascending:false});if(error){toast(error.message,'err');return}
  TPL=data||[];$('#eTpl').innerHTML='<option value="">Blank message</option>'+TPL.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('');
  renderTpl();if(!emailsLoaded){emailsLoaded=true;audCount();preview()}
  const tab=($$('[data-et]').find(b=>b.getAttribute('aria-selected')==='true')||{}).dataset;if(tab&&tab.et==='history')loadHistory();
}
$$('[data-et]').forEach(b=>b.addEventListener('click',()=>{$$('[data-et]').forEach(x=>x.setAttribute('aria-selected',x===b));$$('[data-ep]').forEach(p=>p.hidden=p.dataset.ep!==b.dataset.et);if(b.dataset.et==='history')loadHistory()}));
const fill=(t,r)=>{const name=(r.full_name||'').trim(),first=name.split(/\s+/)[0]||'there';return t.replace(/\{\{\s*first_name\s*\}\}/g,first).replace(/\{\{\s*name\s*\}\}/g,name||'there').replace(/\{\{\s*brokerage\s*\}\}/g,r.brokerage||'').replace(/\{\{\s*email\s*\}\}/g,r.email||'').replace(/\{\{\s*app_url\s*\}\}/g,APP_URL)};
function preview(){$('#pSub').textContent=fill($('#eSub').value||'Subject',SAMPLE);$('#pBody').innerHTML=esc(fill($('#eBody').value||'Your message appears here.',SAMPLE)).split(/\n{2,}/).map(p=>`<p>${p.replace(/\n/g,'<br>').replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1">$1</a>')}</p>`).join('')}
['#eSub','#eBody'].forEach(s=>$(s).addEventListener('input',preview));
$('#eTpl').addEventListener('change',()=>{const t=TPL.find(x=>x.id===$('#eTpl').value);if(t){$('#eSub').value=t.subject;$('#eBody').value=t.body}preview()});
$$('.chips [data-var]').forEach(b=>b.addEventListener('click',()=>{const ta=$('#eBody'),v='{{'+b.dataset.var+'}}',i=ta.selectionStart||ta.value.length;ta.value=ta.value.slice(0,i)+v+ta.value.slice(ta.selectionEnd||i);ta.focus();ta.selectionStart=ta.selectionEnd=i+v.length;preview()}));
async function audCount(){const a=$('#eAud').value;$('#eAudN').textContent='Counting…';let n=0;
  if(a==='selected')n=SEL.size;else if(a==='waitlist'){const b=cache.billing||await rpc('admin_billing');cache.billing=b;n=(b.waitlist||[]).length}else{const r=await rpc('admin_segment',{p_segment:a});n=(r||[]).length}
  $('#eAudN').textContent=`${nf(n)} ${n===1?'person':'people'} will receive this${a==='waitlist'?'':', not counting anyone who unsubscribed'}.`;$('#eSend').textContent=n?`Send to ${nf(n)}`:'Send';$('#eSend').dataset.n=n}
$('#eAud').addEventListener('change',audCount);
async function sendMail(test){
  const subject=$('#eSub').value.trim(),body=$('#eBody').value.trim();if(!subject||!body){toast('Add a subject and a message','err');return}
  const a=$('#eAud').value,t=TPL.find(x=>x.id===$('#eTpl').value);
  const payload={subject,body,template_id:t?t.id:null,category:t?t.category:'marketing',name:t?t.name:subject,test};
  if(!test){if(a==='selected')payload.user_ids=[...SEL];else payload.segment=a}
  const btn=test?$('#eTest'):$('#eSend');btn.disabled=true;const old=btn.textContent;btn.textContent='Sending…';
  const {data,error}=await sb.functions.invoke('send-email',{body:payload});btn.disabled=false;btn.textContent=old;
  if(error){let msg='Sending failed';try{const j=await error.context.json();msg=j.error||msg;if(error.context.status===503){$('#mailSetup').hidden=false;$('#mailSetup').textContent=msg}}catch(_){msg=error.message||msg}toast(msg,'err');return}
  toast(test?'Test sent to '+ME.email:`Sent to ${nf(data.sent)}${data.failed?', '+nf(data.failed)+' failed':''}`);if(!test)loadHistory()}
$('#eTest').addEventListener('click',()=>sendMail(true));
$('#eSend').addEventListener('click',()=>{const n=+($('#eSend').dataset.n||0);if(!n){toast('This audience is empty','err');return}confirmBox(`Send "${$('#eSub').value.trim()}" to ${nf(n)} ${n===1?'person':'people'}? This cannot be undone.`,()=>sendMail(false))});
function renderTpl(){$('#tList').innerHTML=TPL.length?TPL.map(t=>`<li data-tid="${t.id}" aria-current="${CURT===t.id}"><b>${esc(t.name)}</b><span>${esc(t.category)} · ${esc(t.subject)}</span></li>`).join(''):'<li class="hint">No templates yet.</li>';
  const t=TPL.find(x=>x.id===CURT);$('#tEdit').hidden=!t&&CURT!=='new';if(t){$('#tName').value=t.name;$('#tCat').value=t.category;$('#tSub').value=t.subject;$('#tBody').value=t.body}}
$('#tList').addEventListener('click',e=>{const li=e.target.closest('[data-tid]');if(li){CURT=li.dataset.tid;renderTpl()}});
$('#tNew').addEventListener('click',()=>{CURT='new';renderTpl();$('#tEdit').hidden=false;['#tName','#tSub','#tBody'].forEach(s=>$(s).value='');$('#tCat').value='marketing';$('#tName').focus()});
$('#tSave').addEventListener('click',async()=>{const row={name:$('#tName').value.trim(),category:$('#tCat').value,subject:$('#tSub').value.trim(),body:$('#tBody').value.trim(),updated_at:new Date().toISOString()};
  if(!row.name||!row.subject||!row.body){toast('Fill in the name, subject and message','err');return}
  const q=CURT&&CURT!=='new'?sb.from('email_templates').update(row).eq('id',CURT).select().single():sb.from('email_templates').insert(row).select().single();
  const {data,error}=await q;if(error){toast(error.message,'err');return}CURT=data.id;toast('Template saved');loadEmails()});
$('#tDel').addEventListener('click',()=>{if(!CURT||CURT==='new'){$('#tEdit').hidden=true;return}confirmBox('Delete this template?',async()=>{const {error}=await sb.from('email_templates').delete().eq('id',CURT);if(error){toast(error.message,'err');return}CURT=null;toast('Template deleted');loadEmails()})});
$('#tUse').addEventListener('click',()=>{$('#eSub').value=$('#tSub').value;$('#eBody').value=$('#tBody').value;if(CURT&&CURT!=='new')$('#eTpl').value=CURT;preview();$('[data-et="compose"]').click()});
async function loadHistory(){const h=await rpc('admin_email_history'),C=h.campaigns||[],L=h.log||[];
  $('#hCamps').innerHTML=C.length?`<thead><tr><th>Sent</th><th>Campaign</th><th>Audience</th><th class="n">Recipients</th><th class="n">Delivered</th><th class="n">Failed</th></tr></thead><tbody>${C.map(c=>`<tr><td>${dlong(c.created_at)}</td><td class="who"><b>${esc(c.name)}</b><span>${esc(c.subject)}</span></td><td>${esc(c.segment)}</td><td class="n">${nf(c.recipients)}</td><td class="n">${nf(c.sent)}</td><td class="n">${nf(c.failed)}</td></tr>`).join('')}</tbody>`:'<tbody><tr><td class="empty">No campaigns sent yet.</td></tr></tbody>';
  $('#hLog').innerHTML=L.length?`<thead><tr><th>When</th><th>To</th><th>Subject</th><th>Status</th></tr></thead><tbody>${L.map(l=>`<tr${l.user_id?` class="click" data-open="${l.user_id}"`:''}><td>${dlong(l.created_at)}</td><td>${esc(l.to_email)}</td><td>${esc(l.subject)}</td><td><span class="pill ${esc(l.status)}">${esc(l.status)}</span>${l.error?`<br><span class="hint">${esc(l.error)}</span>`:''}</td></tr>`).join('')}</tbody>`:'<tbody><tr><td class="empty">Nothing sent yet.</td></tr></tbody>'}

/* ---------- confirm ---------- */
let CONF=null;function confirmBox(text,fn){CONF=fn;$('#cmText').textContent=text;openModal('confirmM')}
$('#cmYes').addEventListener('click',async()=>{$('#confirmM').hidden=true;const f=CONF;CONF=null;if(f)await f()});

boot();
