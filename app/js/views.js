/* ShahiTop screens: auth, routing, rendering and events */
const VIEWS={home:'Home',presentations:'Presentations',listings:'Listings',deals:'Deals',marketing:'Marketing',settings:'Settings'};
const ACCENTS=[['#e8492c','Ember'],['#1d3557','Harbor navy'],['#1f5f4a','Live oak'],['#7a3e9d','Plum'],['#17171a','Charcoal']];
let CODE_EMAIL='';

/* ================= boot & auth ================= */
function show(id){['boot','auth','setup','shell'].forEach(x=>{$('#'+x).hidden=x!==id})}
async function boot(){
  $('#yr').textContent=new Date().getFullYear();
  if(!initClient()){show('setup');return}
  sb.auth.onAuthStateChange((ev,session)=>{if(ev==='SIGNED_OUT'){S=null;show('auth')}else if(session&&session.user&&(!S||S.user.id!==session.user.id))start(session.user)});
  const {data}=await sb.auth.getSession();
  if(data&&data.session&&data.session.user)start(data.session.user);else show('auth');
}
let starting=false;
async function start(user){
  if(starting)return;starting=true;show('boot');
  try{S=await loadAll(user);snapshot();
    try{const {data:ss}=await sb.auth.getSession();if(window.stTrack&&ss&&ss.session)stTrack.identify(ss.session.access_token,user.id);if(!S.profile.acquisition){S.profile.acquisition=(window.stTrack&&stTrack.firstTouch())||{};save();if(window.stTrack)stTrack.event('signup')}}catch(_){}
    await loadBrand();await loadPhotoURLs(curPres());show('shell');
    if(!location.hash||location.hash.length<2||location.hash.includes('access_token'))history.replaceState(null,'',location.pathname+'#home');
    route();if(!S.profile.full_name&&!S.presentations.length&&!S.deals.length)toast('Welcome to ShahiTop. Drop a contract or house photos to begin.');}
  catch(e){console.error(e);show('auth');$('#authErr').textContent='We could not load your workspace. Refresh to try again.'}
  finally{starting=false}
}
$('#emailForm').addEventListener('submit',async e=>{e.preventDefault();const email=$('#authEmail').value.trim().toLowerCase(),b=$('#authGo');
  if(!/^\S+@\S+\.\S+$/.test(email)){$('#authErr').textContent='Enter a valid email address.';return}
  b.disabled=true;b.textContent='Sending…';$('#authErr').textContent='';
  const {error}=await sb.auth.signInWithOtp({email,options:{shouldCreateUser:true,emailRedirectTo:location.origin+location.pathname}});
  b.disabled=false;b.textContent='Continue with email';
  if(error){$('#authErr').textContent=/rate|seconds/i.test(error.message)?'Please wait a minute before asking for another email.':'We could not send the email. Try again.';return}
  CODE_EMAIL=email;$('#sentTo').textContent=email;$('#emailForm').hidden=true;$('#codeForm').hidden=false;$('#authCode').focus();resendWait()});
/* a new sign-in email can be asked for after a short wait */
function resendWait(){const b=$('#authResend');let n=30;b.disabled=true;clearInterval(resendWait.h);b.textContent='Send a new email in '+n+' s';
  resendWait.h=setInterval(()=>{n--;if(n<=0){clearInterval(resendWait.h);b.disabled=false;b.textContent='Send a new email'}else b.textContent='Send a new email in '+n+' s'},1000)}
$('#authResend').addEventListener('click',async()=>{const b=$('#authResend');if(b.disabled||!CODE_EMAIL)return;b.disabled=true;b.textContent='Sending…';$('#codeErr').textContent='';
  const {error}=await sb.auth.signInWithOtp({email:CODE_EMAIL,options:{shouldCreateUser:true,emailRedirectTo:location.origin+location.pathname}});
  if(error){$('#codeErr').textContent=/rate|seconds/i.test(error.message)?'Please wait a minute before asking for another email.':'We could not send the email. Try again.';b.disabled=false;b.textContent='Send a new email';return}
  $('#codeErr').textContent='A new email is on its way.';resendWait()});
$('#codeForm').addEventListener('submit',async e=>{e.preventDefault();const token=$('#authCode').value.replace(/\D/g,'');if(token.length!==6){$('#codeErr').textContent='Enter the 6 digits from the email.';return}
  const {error}=await sb.auth.verifyOtp({email:CODE_EMAIL,token,type:'email'});if(error)$('#codeErr').textContent='That code is not valid or has expired.'});
$('#authBack').addEventListener('click',()=>{$('#codeForm').hidden=true;$('#emailForm').hidden=false;$('#authEmail').focus()});

/* ================= routing ================= */
function route(){
  if(!S)return;let v=location.hash.slice(1);if(!VIEWS[v])v='home';if(window.stTrack)stTrack.view('/app/#'+v);
  Object.keys(VIEWS).forEach(k=>$('#v-'+k).hidden=k!==v);
  $$('.nav a').forEach(a=>a.dataset.v===v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  $('#pageTitle').textContent=VIEWS[v];document.title=VIEWS[v]+' · ShahiTop';
  renderShell();({home:renderHome,presentations:renderPres,listings:renderListings,deals:renderDeals,marketing:renderMarketing,settings:renderSettings})[v]();window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);
const go=v=>{if(location.hash==='#'+v)route();else location.hash='#'+v};

function renderShell(){
  const open=S.deals.filter(d=>!isClosed(d)).length,ls=S.listings.filter(l=>['preparing','active'].includes(l.status)).length;
  $('#ctP').textContent=S.presentations.length||'';$('#ctL').textContent=ls||'';$('#ctD').textContent=open||'';
  const name=S.profile.full_name||S.user.email.split('@')[0];$('#meName').textContent=name;$('#meEmail').textContent=S.user.email;
  const av=$('#meAv');av.textContent=BRAND.headshot?'':initials(name);av.style.backgroundImage=BRAND.headshot?`url('${BRAND.headshot}')`:'';
  const used=freeUsedOn();
  $('#planBox').innerHTML=isPaid()?`<b>${esc(S.sub.plan[0].toUpperCase()+S.sub.plan.slice(1))} plan</b><br>Unlimited presentations`:used?`<b>Free plan</b><br>Free presentation used`:`<b>Free plan</b><br>Your first presentation is free`;
}

/* ================= home ================= */
function renderHome(){
  const h=new Date().getHours(),n=(S.profile.full_name||'').split(' ')[0];
  $('#hello').textContent=(h<12?'Good morning':h<18?'Good afternoon':'Good evening')+(n?', '+n:'');
  const all=S.deals.filter(isConfirmed).flatMap(D=>items(D).filter(i=>i.d&&st(D,i)!=='done').map(i=>({D,i}))),wk=all.filter(x=>days(x.i.d)<=7).sort((a,b)=>a.i.d-b.i.d),late=all.filter(x=>st(x.D,x.i)==='late').length;
  const unconf=S.deals.filter(d=>!isClosed(d)&&!isConfirmed(d)).length;
  $('#helloSub').textContent=(unconf?unconf+' deal'+(unconf>1?'s':'')+' waiting for you to confirm the terms. ':'')+(wk.length?`${wk.length} deadline${wk.length>1?'s':''} in the next 7 days${late?' · '+late+' overdue':''}.`:S.deals.length?'Nothing due this week.':'Start by dropping a signed contract or a few house photos.');
  $('#kpis').innerHTML=[[S.deals.filter(d=>!isClosed(d)).length,'Active deals'],[wk.length,'Deadlines this week',wk.length>0],[S.listings.filter(l=>l.status==='active').length,'Active listings'],[S.presentations.length,'Presentations']].map(k=>`<div class="kpi${k[2]?' hot':''}"><b>${k[0]}</b><span>${k[1]}</span></div>`).join('');
  $('#week').innerHTML=wk.length?wk.slice(0,8).map(x=>`<li><time class="${st(x.D,x.i)==='late'?'danger':''}">${esc(md(x.i.d))}</time><a href="#deals" data-open-deal="${x.D.id}">${esc(x.i.name)}</a><span class="note">${esc(x.D.address.split(' ').slice(0,3).join(' '))}</span></li>`).join(''):'<li><span></span><span class="note">No deadlines in the next 7 days.</span><span></span></li>';
  $('#activity').innerHTML=S.activity.length?S.activity.slice(0,7).map(a=>`<li><time>${esc(new Date(a.created_at).toLocaleDateString('en-US',{month:'short',day:'numeric'}))}</time><span>${esc(a.message)}</span><span></span></li>`).join(''):'<li><span></span><span class="note">Your activity shows up here.</span><span></span></li>';
}
const homeDrop=$('#homeDrop');
['dragover','dragenter'].forEach(ev=>homeDrop.addEventListener(ev,e=>{e.preventDefault();homeDrop.classList.add('over')}));
['dragleave','drop'].forEach(ev=>homeDrop.addEventListener(ev,()=>homeDrop.classList.remove('over')));
homeDrop.addEventListener('drop',e=>{e.preventDefault();routeFiles([...e.dataTransfer.files])});
function routeFiles(fs){if(!fs.length)return;const pdf=fs.find(f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name));const imgs=fs.filter(f=>/^image\//.test(f.type));
  if(pdf)handleContract(pdf);else if(imgs.length)newPresFromPhotos(imgs)}

/* ================= contract → deal ================= */
let busyContract=false;
async function handleContract(file){
  if(busyContract)return;busyContract=true;homeDrop.classList.add('busy');const t=$('#dropTitle'),old=t.textContent;
  try{
    const x=await readContract(file,m=>t.textContent=m);
    const {t:tm,src}=termsFromRead(x);const found=['price','effective_date','option_days','earnest_money','financing_days','closing_date'].filter(k=>k==='price'||k==='earnest_money'?tm[k]>0:tm[k]!==null).length;
    const stc=STATES[String(x.state||'').toUpperCase()]?String(x.state).toUpperCase():(detectState(', '+(x.city||''))||'OT');
    if(!found)throw{message:'No contract terms found in '+file.name+'.'};
    const D=newDeal(Object.assign({state:STATES[stc]?stc:'OT',address:clean(x.address)||'New deal',city:clean(x.city)||'',buyer:clean(x.buyer)||'',seller:clean(x.seller)||'',source:'upload',source_file:file.name},tm,{extraction:Object.assign({},x,{src})}));
    S.deals.unshift(D);S.ui.deal=D.id;S.ui.dealTab='timeline';saveUI();save();
    t.textContent='Saving the contract file…';await addDoc(D,file);
    const miss=missingTerms(D).length;
    logAct('Contract read · '+D.address+' · '+STATES[D.state].name+' · '+found+' of 6 key terms');toast(miss?'Draft: review '+miss+' missing term'+(miss>1?'s':'')+' before any deadline is shown.':'Draft: check the terms against the contract, then confirm them.');go('deals');
  }catch(e){toast((e&&e.message)||'Could not read this file.','err')}
  finally{busyContract=false;homeDrop.classList.remove('busy');t.textContent=old}
}
async function addDoc(D,file){const id=uid(),path=`${S.user.id}/${D.id}/${id}-${safeName(file.name)}`;
  try{await putFile('documents',path,file,file.type);D.documents.push({id,file_name:file.name.slice(0,255),mime_type:file.type||'application/octet-stream',size_bytes:file.size,storage_path:path,created_at:new Date().toISOString()});save()}
  catch(e){toast('The file could not be uploaded: '+(e.message||'storage error'),'err')}}
/* Amendments: the new file is read, the changed terms are shown, and nothing changes until the agent approves */
const AMEND_KEYS=[['effective_date','Effective date'],['closing_date','Closing date'],['option_days','Option or inspection days'],['financing_days','Financing days'],['survey_days','Survey days'],['price','Price'],['option_fee','Option fee'],['earnest_money','Earnest money']];
let AMEND=null;
const amendVal=(k,v)=>v===null||v===undefined||v===''?'not set':/_date$/.test(k)?fmt(parse(v)):/_days$/.test(k)?v+' days':money(v);
function renderAmend(){const box=$('#amendBox');if(!box)return;const D=curD();if(!AMEND||!D||AMEND.deal!==D.id){box.innerHTML='';return}
  box.innerHTML=AMEND.changes.length?`<div class="card" style="margin:0 0 12px"><p style="margin-top:0"><b>${esc(AMEND.file)}: ${AMEND.changes.length} changed term${AMEND.changes.length>1?'s':''}</b></p><ul class="list">${AMEND.changes.map(c=>`<li><span>${esc(c.label)}</span><span>${esc(amendVal(c.k,c.from))} → <b>${esc(amendVal(c.k,c.to))}</b></span><span></span></li>`).join('')}</ul><p class="note">Approving updates the terms and asks you to confirm them again.</p><div class="row"><button type="button" class="pri sm" data-act="amendApply">Apply these changes</button><button type="button" class="ghost sm" data-act="amendDrop">Ignore</button></div></div>`
  :`<p class="note">${esc(AMEND.file)}: no changed terms were found. Read it yourself to be sure.</p>`}
$('#amendIn').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';const D=curD();if(!f||!D)return;
  try{toast('Reading '+f.name+'…');const x=await readContract(f,()=>{});const {t:tm}=termsFromRead(x);
    const changes=AMEND_KEYS.filter(([k])=>tm[k]!==null&&tm[k]!==undefined&&!((k==='price'||k==='option_fee'||k==='earnest_money')&&!tm[k])&&String(tm[k])!==String(D[k]??'')).map(([k,label])=>({k,label,from:D[k],to:tm[k]}));
    const bad=changes.find(c=>checkTerm(Object.assign({},D,Object.fromEntries(changes.map(z=>[z.k,z.to]))),c.k,c.to));if(bad)throw{message:'The amendment gives a '+bad.label.toLowerCase()+' that does not fit the other terms. Nothing was changed.'};
    AMEND={deal:D.id,file:f.name,changes};await addDoc(D,f);renderAmend();renderDeals()}
  catch(err){toast((err&&err.message)||'Could not read this file.','err')}});
$('#contractIn').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f){if(location.hash!=='#home')go('home');handleContract(f)}});

/* ================= presentations ================= */
async function newPresFromPhotos(files){const p=newPresentation();S.presentations.unshift(p);S.ui.pres=p.id;saveUI();save();go('presentations');openEditor();await addPhotos(p,files);$('#pAddr').focus()}
function createPres(){const p=newPresentation();S.presentations.unshift(p);S.ui.pres=p.id;S.ui.editing=true;saveUI();save();logAct('New presentation');go('presentations');setTimeout(()=>$('#pAddr').focus(),50)}
function openEditor(){S.ui.editing=true;saveUI();renderPres()}
function renderPres(){
  const editing=S.ui.editing&&curPres();$('#presList').hidden=!!editing;$('#presEdit').hidden=!editing;freeBadges();
  if(!editing){
    $('#presTiles').innerHTML=`<button type="button" class="tile" data-act="newPres" style="border-style:dashed"><div class="ph" style="background:none"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></div><div class="bd"><b>New presentation</b><span>Start with photos or an address</span></div></button>`+
      S.presentations.map(p=>`<button type="button" class="tile" data-open-pres="${p.id}"><div class="ph" data-cover="${p.id}"></div><div class="bd"><b>${esc(p.address||'Untitled presentation')}</b><span>${esc(p.city||'Add the address')} · ${p.photos.length} photo${p.photos.length===1?'':'s'}</span></div></button>`).join('');
    S.presentations.forEach(async p=>{const id=(p.photo_order||[])[0]||(p.photos[0]&&p.photos[0].id);if(!id)return;const f=p.photos.find(x=>x.id===id);if(!f)return;const u=PHOTOURL[id]||(PHOTOURL[id]=await fileURL('media',f.storage_path));const el=document.querySelector(`[data-cover="${p.id}"]`);if(el&&u)el.style.backgroundImage=`url('${u}')`});
    return}
  const p=curPres();
  $$('[data-pf]').forEach(el=>{if(document.activeElement===el)return;const k=el.dataset.pf;el.value=k==='fulladdr'?fullAddr(p):(p[k]??'')});
  const nd=S.profile.net_defaults||{};$$('[data-nd]').forEach(el=>{if(document.activeElement!==el)el.value=nd[el.dataset.nd]??''});
  $('#pPrice').placeholder=pricing(Object.assign({},p,{list_price:null})).fromComps?money(pricing(Object.assign({},p,{list_price:null})).fromComps)+' from comps':'Or add comps below';
  renderComps();renderThumbs();renderDeck();
}
function renderComps(){const p=curPres();$('#compRows').innerHTML=p.comps.map((c,i)=>`<tr><td><input aria-label="Comp ${i+1} address" data-ci="${i}" data-cf="address" value="${esc(c.address)}"></td><td><input type="number" aria-label="Comp ${i+1} sq ft" data-ci="${i}" data-cf="sqft" value="${esc(c.sqft??'')}" style="width:5.2em"></td><td><input type="number" aria-label="Comp ${i+1} sold price" data-ci="${i}" data-cf="sold_price" value="${esc(c.sold_price??'')}" style="width:7em"></td><td><input type="number" aria-label="Comp ${i+1} days on market" data-ci="${i}" data-cf="days_on_market" value="${esc(c.days_on_market??'')}" style="width:4em"></td><td><button type="button" class="ghost sm" data-rmcomp="${i}" aria-label="Remove comp ${i+1}">×</button></td></tr>`).join('')||'<tr><td colspan="5" class="note">No comps yet. Add them, paste from your MLS, or enter a list price.</td></tr>'}
function orderedPhotoIds(p){const o=(p.photo_order||[]).filter(id=>p.photos.some(f=>f.id===id));p.photos.forEach(f=>{if(!o.includes(f.id))o.push(f.id)});return o}
function renderThumbs(){const p=curPres(),ids=orderedPhotoIds(p);
  $('#thumbs').innerHTML=ids.map((id,i)=>`<div class="th" style="background-image:url('${esc(PHOTOURL[id]||'')}')">${i?`<button type="button" class="mkc" data-cover-id="${id}">Make cover</button>`:'<span class="cvb">Cover</span>'}<button type="button" class="rmv" data-rmphoto="${id}" aria-label="Remove photo ${i+1}">×</button></div>`).join('')}
async function addPhotos(p,files){const room=20-p.photos.length;const fs=files.filter(f=>/^image\//.test(f.type)).slice(0,Math.max(0,room));if(!fs.length){if(room<=0)toast('20 photos is the limit per presentation','err');return}
  const lab=$('#photoDrop');let n=0;
  for(const f of fs){n++;lab.firstChild.nodeValue='';lab.lastChild.nodeValue=`Uploading ${n} of ${fs.length}…`;
    try{const blob=await readImg(f,1800,false),id=uid(),path=`${S.user.id}/photos/${id}.jpg`;await putFile('media',path,blob,'image/jpeg');PHOTOURL[id]=URL.createObjectURL(blob);p.photos.push({id,storage_path:path});p.photo_order=orderedPhotoIds(p);renderThumbs();renderDeck()}
    catch(e){toast('A photo could not be uploaded','err')}}
  lab.lastChild.nodeValue='Drop house photos or click to add · first is the cover';p.updated_at=new Date().toISOString();save();logAct(fs.length+' photo'+(fs.length>1?'s':'')+' added · '+(p.address||'presentation'))}
$('#photoIn').addEventListener('change',e=>{const fs=[...e.target.files];e.target.value='';const p=curPres();if(p)addPhotos(p,fs)});
const pd=$('#photoDrop');['dragover','dragenter'].forEach(ev=>pd.addEventListener(ev,e=>{e.preventDefault();pd.classList.add('over')}));['dragleave','drop'].forEach(ev=>pd.addEventListener(ev,()=>pd.classList.remove('over')));
pd.addEventListener('drop',e=>{e.preventDefault();const p=curPres();if(p)addPhotos(p,[...e.dataTransfer.files])});
function renderDeck(){const deck=$('#deck');if(!deck)return;const sl=deck.scrollLeft;SL=slideLabels();deck.style.setProperty('--ac',S.profile.accent||'#e8492c');deck.innerHTML=slidesHTML();deck.scrollLeft=sl;sizeDeck();
  $('#dots').innerHTML=SL.map((s,i)=>`<button type="button" data-go="${i}">${s}</button>`).join('');markDot()}
const sizeDeck=()=>{const d=$('#deck');if(d&&d.clientWidth)d.style.setProperty('--u',(d.clientWidth/100)+'px')};
new ResizeObserver(sizeDeck).observe($('#deck'));
const goSlide=i=>{const d=$('#deck'),s=d.children[i];if(s)d.scrollTo({left:s.offsetLeft-d.offsetLeft,behavior:'smooth'})};
const curSlide=()=>{const d=$('#deck');return Math.round(d.scrollLeft/Math.max(1,d.clientWidth+12))};
const markDot=()=>{const c=curSlide();$$('#dots button').forEach((b,i)=>b.classList.toggle('on',i===c))};
$('#deck').addEventListener('scroll',()=>{clearTimeout(markDot.h);markDot.h=setTimeout(markDot,80)});
$('#deck').addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();goSlide(curSlide()+1)}if(e.key==='ArrowLeft'){e.preventDefault();goSlide(Math.max(0,curSlide()-1))}});
function freeBadges(){const used=freeUsedOn(),p=curPres();
  const t=isPaid()?'Unlimited plan':!used?'Your first presentation is free':freeUsedFor(p)?'Free presentation: this property':'Free presentation used';
  ['#freeBadge','#freeBadge2'].forEach(s=>{const b=$(s);if(b)b.textContent=t})}
$('#pdfBtn').addEventListener('click',()=>exportPDF());
$('#printBtn').addEventListener('click',()=>printDeck());
/* ================= listings ================= */
const curL=()=>S.listings.find(l=>l.id===S.ui.listing)||S.listings[0]||null;
const netOf=o=>{const nd=S.profile.net_defaults||{},L=curL(),p=L&&S.presentations.find(x=>x.id===L.presentation_id),pr=+o.price||0;return pr-pr*(+nd.comm||0)/100-pr*(+nd.cc||0)/100-(+o.concessions||0)-(p?+p.payoff||0:0)};
const stars=n=>'★'.repeat(n)+'☆'.repeat(5-n);
function createListing(p){let L=p&&S.listings.find(l=>l.presentation_id===p.id);if(!L){L=newListing(p);S.listings.unshift(L);logAct('Listing created · '+L.address)}S.ui.listing=L.id;S.ui.listTab='prep';saveUI();save();go('listings')}
function renderListings(){
  const L=curL();$('#lsNone').hidden=!!L;$('#lsWrap').hidden=!L;if(!L)return;
  $('#lsPick').innerHTML=S.listings.map(l=>`<button type="button" data-pick-ls="${l.id}" aria-current="${l.id===L.id}"><b>${esc(l.address)}</b><span>${esc(lstatLabel(l.status))} · ${l.showings.length} showings · ${l.offers.length} offers</span></button>`).join('');
  const sc=L.showings.map(s=>+s.interest),avg=sc.length?(sc.reduce((a,b)=>a+b,0)/sc.length).toFixed(1):'—';
  $('#lsTitle').textContent=L.address;$('#lsMeta').textContent=`${L.city||''}${L.city?' · ':''}list ${L.list_price?money(L.list_price):'—'} · avg interest ${avg}/5`;
  $('#lsStatus').innerHTML=LSTAT.map(s=>`<option value="${s[0]}"${s[0]===L.status?' selected':''}>${s[1]}</option>`).join('');
  const tab=S.ui.listTab||'prep';$$('[data-lt]').forEach(b=>b.setAttribute('aria-selected',b.dataset.lt===tab));$$('[data-lp]').forEach(d=>d.hidden=d.dataset.lp!==tab);
  const dn=L.tasks.filter(x=>x.done).length;
  $('#prepList').innerHTML=`<p class="note" style="margin-top:0">${dn} of ${L.tasks.length} done</p>`+L.tasks.map(x=>`<label class="task${x.done?' done':''}"><input type="checkbox" data-prep="${x.id}"${x.done?' checked':''}><span>${esc(x.title)}</span><span></span></label>`).join('');
  $('#shList').innerHTML=L.showings.length?L.showings.map(s=>`<li><time>${esc(md(parse(s.shown_on)))}</time><span><b>${esc(s.agent_name||'Buyer agent')}</b> <span class="stars" aria-label="${s.interest} of 5">${stars(+s.interest)}</span><br><span class="note">${esc(s.feedback||'No feedback')}</span></span><button type="button" class="ghost sm" data-rmshow="${s.id}" aria-label="Remove showing">×</button></li>`).join(''):'<li><span></span><span class="note">No showings yet.</span><span></span></li>';
  $('#ofFin').innerHTML=FIN.map(f=>`<option value="${f[0]}">${f[1]}</option>`).join('');
  const best=L.offers.length>1?Math.max(...L.offers.map(netOf)):null;
  $('#ofTable').innerHTML=L.offers.length?`<thead><tr><th>Buyer</th><th>Price</th><th>Financing</th><th>Concessions</th><th>Earnest</th><th>Option</th><th>Closing</th><th>Net to seller</th><th></th></tr></thead><tbody>${L.offers.map(o=>`<tr class="${netOf(o)===best?'best':''}"><td>${esc(o.buyer_name||'Buyer')}</td><td>${money(o.price)}</td><td>${esc((FIN.find(f=>f[0]===o.financing)||[0,o.financing])[1])}</td><td>${money(o.concessions)}</td><td>${money(o.earnest_money)}</td><td>${esc(o.option_days)} d · ${money(o.option_fee)}</td><td>${o.closing_date?esc(md(parse(o.closing_date))):'—'}</td><td><b>${money(netOf(o))}</b></td><td><button type="button" class="pri sm" data-accept="${o.id}">Accept</button> <button type="button" class="ghost sm" data-rmoffer="${o.id}" aria-label="Remove offer">×</button></td></tr>`).join('')}</tbody>`:'<tbody><tr><td class="note">No offers yet.</td></tr></tbody>';
  if(!$('#shDate').value)$('#shDate').value=iso(today);if(!$('#ofClose').value)$('#ofClose').value=iso(addD(today,30));
}
$('#shForm').addEventListener('submit',()=>{const L=curL();if(!L)return;L.showings.unshift({id:uid(),shown_on:$('#shDate').value||iso(today),agent_name:$('#shAgent').value.trim().slice(0,120),interest:+$('#shScore').value,feedback:$('#shFb').value.trim().slice(0,2000)});$('#shAgent').value='';$('#shFb').value='';save();renderListings();toast('Showing added')});
$('#ofForm').addEventListener('submit',()=>{const L=curL();if(!L)return;const v=id=>$('#'+id).value;if(!(+v('ofPrice')>0)){$('#ofPrice').focus();return}
  L.offers.push({id:uid(),buyer_name:v('ofBuyer').trim().slice(0,160),price:+v('ofPrice'),financing:v('ofFin'),concessions:+v('ofConc')||0,earnest_money:+v('ofEm')||0,option_days:Math.min(60,+v('ofOpt')||0),option_fee:+v('ofFee')||0,closing_date:v('ofClose')||null});$('#ofBuyer').value='';$('#ofPrice').value='';save();renderListings();toast('Offer added')});

/* ================= deals ================= */
const curD=()=>S.deals.find(d=>d.id===S.ui.deal)||S.deals[0]||null;
const dDate=(D,id)=>{if(!isConfirmed(D))return '[confirm the terms first]';const it=byId(items(D),id);return it&&it.d?fmt(it.d):'[not set]'};
function emails(D){const P=D.parties||{},u=UV(),ph=S.profile.phone||'',first=String(D.buyer||'there').split(/[ &,]/)[0],sig=`\n\n${u.name}${u.brok?'\n'+u.brok:''}${ph?'\n'+ph:''}\n${u.email}`;
  return[
  {n:'Contract executed: all parties',to:[P.buyerEmail,P.otherAgent,P.lenderEmail,P.titleEmail].filter(Boolean).join(','),s:`Executed contract: ${D.address}`,b:`Hello everyone,\n\nThe contract for ${fullAddr(D)} is fully executed. Key dates:\n\n• Effective date: ${dDate(D,'eff')}\n• Earnest money (${money(D.earnest_money)}) due: ${dDate(D,'em')}\n• ${stateOf(D).inspEnd}: ${dDate(D,'opt')}\n${+D.financing_days>0?'• '+stateOf(D).finLabel+': '+dDate(D,'fin')+'\n':''}• Closing: ${dDate(D,'cls')}\n\nPlease reply with any corrections.${sig}`},
  {n:'Earnest money reminder: buyer',to:P.buyerEmail||'',s:`Earnest money due ${dDate(D,'em')}: ${D.address}`,b:`Hi ${first},\n\nA reminder that the earnest money of ${money(D.earnest_money)}${stateOf(D).fee&&+D.option_fee?' and the '+stateOf(D).fee.toLowerCase()+' of '+money(D.option_fee):''} ${stateOf(D).fee&&+D.option_fee?'are':'is'} due by ${dDate(D,'em')}${P.title?' to '+P.title:''}.\n\nBefore you wire anything, call the title company at a number you already know to confirm the instructions. Never trust wiring details sent only by email.${sig}`},
  {n:stateOf(D).insp+' ending: buyer',to:P.buyerEmail||'',s:`${stateOf(D).insp} ends ${dDate(D,'opt')}: ${D.address}`,b:`Hi ${first},\n\nYour ${stateOf(D).insp.toLowerCase()} on ${D.address} ends ${dDate(D,'opt')}. If you want to request repairs or terminate, we need to act before then. Let's talk today about the inspection findings.${sig}`},
  {n:'Financing check-in: lender',to:P.lenderEmail||'',s:`Status check: ${D.address}`,b:`Hi ${P.lender||'there'},\n\nChecking in on ${D.buyer||'the buyer'}'s loan for ${D.address}.${+D.financing_days>0?' The buyer approval deadline is '+dDate(D,'fin')+'.':''} Closing is ${dDate(D,'cls')}. Could you share the appraisal status and anything still needed?${sig}`},
  {n:'Title commitment and survey: title',to:P.titleEmail||'',s:`Title commitment and survey: ${D.address}`,b:`Hello ${P.title||'team'},\n\nFor ${D.address}, could you confirm when the title commitment and survey will be delivered? Title review is due ${dDate(D,'tc')}. Closing is ${dDate(D,'cls')}.${sig}`},
  {n:'Closing details: buyer',to:P.buyerEmail||'',s:`Closing day details: ${D.address}`,b:`Hi ${first},\n\nWe close on ${dDate(D,'cls')}${P.title?' at '+P.title:''}. Bring a government photo ID. Our final walkthrough is ${dDate(D,'walk')}.\n\nCall the title company at a known number to confirm wiring instructions before sending funds.${sig}`},
  {n:'Congratulations and review request',to:P.buyerEmail||'',s:`Congratulations on ${D.address}!`,b:`Hi ${first},\n\nCongratulations on your new home! It was a pleasure working with you. If you have a minute, a short review would mean a lot.${sig}`}]}
function fillEmail(){const D=curD();if(!D)return;const E=emails(D)[+($('#emSel').value||0)];$('#emTo').value=E.to;$('#emSub').value=E.s;$('#emBody').value=E.b;mailLink()}
function mailLink(){$('#emOpen').href='mailto:'+encodeURIComponent($('#emTo').value).replace(/%2C/g,',')+'?subject='+encodeURIComponent($('#emSub').value)+'&body='+encodeURIComponent($('#emBody').value)}
const SRC={read:'read from the contract · check it',typed:'typed by you',offer:'from the accepted offer',amendment:'from an amendment you approved'};
function reviewHTML(D,miss){const P=stateOf(D);
  const row=(k,label)=>{const m=termMissing(D,k),src=termSrc(D,k);const v=m?'<b class="danger">Missing</b>':/_date$/.test(k)?esc(fmt(parse(D[k]))):esc(D[k]+' days');
    return `<li><span>${esc(label)}</span><span>${v}</span><span class="note">${m?'enter it in Terms':esc(SRC[src]||'entered')}</span></li>`};
  return `<div class="card" style="margin:0 0 12px"><p style="margin-top:0"><b>Draft: ${miss.length?'review '+miss.length+' missing term'+(miss.length>1?'s':''):'confirm the terms'}.</b> No deadline is shown, exported or shared until you check these against the signed contract.</p>
  <ul class="list">${REQUIRED_TERMS.map(([k,l])=>row(k,l(P))).join('')}</ul>
  <p class="note">Open Terms to fill in or correct a value.${P.title?' Title deadlines also need the date the title company received the contract.':''}</p>
  <div class="row"><button type="button" class="sm" data-dt="terms">Open Terms</button><button type="button" class="pri sm" data-act="confirmTerms"${miss.length?' disabled':''}>I checked these against the contract</button></div></div>`}
function renderDeals(){
  const D=curD();$('#dlNone').hidden=!!D;$('#dlWrap').hidden=!D;if(!D)return;
  $('#dlPick').innerHTML=S.deals.map(d=>{const ok=isConfirmed(d),o=items(d).filter(i=>st(d,i)!=='done'),late=ok&&o.some(i=>st(d,i)==='late');return `<button type="button" data-pick-deal="${d.id}" aria-current="${d.id===D.id}"><b>${esc(d.address)}</b><span>${isClosed(d)?'Closed':!ok?'Draft: confirm terms':late?'Overdue step':'Closing '+esc(md(parse(d.closing_date)))}</span></button>`}).join('');
  const L=items(D),done=L.filter(i=>st(D,i)==='done').length,open=L.filter(i=>st(D,i)!=='done'),late=L.filter(i=>st(D,i)==='late').length;
  const SP=stateOf(D);$('#dlTitle').textContent=D.address;$('#lOpt').textContent=SP.insp+(SP.inspBiz?' (business days)':' days');$('#wFee').hidden=!SP.fee;if(SP.fee)$('#lFee').textContent=SP.fee+' $';$('#wSurvey').hidden=!SP.survey;$('#dlMeta').textContent=[SP.name,D.city,D.price?money(D.price):'',D.buyer?'Buyer '+D.buyer:'',D.seller?'Seller '+D.seller:''].filter(Boolean).join(' · ');
  const OK=isConfirmed(D),miss=missingTerms(D);$('#wTitle').hidden=!SP.title;
  $('#dlProg i').style.width=(done/L.length*100)+'%';$('#dlNext').innerHTML=OK?`${done} of ${L.length} steps done${late?` · <b class="danger">${late} overdue</b>`:''}${open[0]&&open[0].d?' · next: '+esc(open[0].name)+' '+rel(open[0].d):''}`:`<b class="danger">Draft: ${miss.length?'review '+miss.length+' missing term'+(miss.length>1?'s':''):'confirm the terms'}</b> before any deadline is shown, exported or shared.`;
  const tab=S.ui.dealTab||'timeline';$$('[data-dt]').forEach(b=>b.setAttribute('aria-selected',b.dataset.dt===tab));$$('[data-dp]').forEach(d=>d.hidden=d.dataset.dp!==tab);
  $('#review').innerHTML=OK?`<p class="note" style="margin:0 0 10px"><b>Draft: check every date against the contract.</b> Terms confirmed by ${esc(D.extraction.confirmed_by||'you')} on ${esc(new Date(D.extraction.confirmed_at).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}))}. <button type="button" class="ghost sm" data-act="unconfirm">Review again</button></p>`:reviewHTML(D,miss);
  $('#tl').hidden=!OK;$('#tl').innerHTML=OK?L.map(i=>{const s=st(D,i);const when=i.d?`<b>${md(i.d)}</b><span>${wd(i.d)} · ${rel(i.d)}</span>`:'<b>—</b><span>no date</span>';
    const moved=i.moved?` · contract date ${esc(fmt(i.contract))}; ${esc(i.rule)}, so it is due ${esc(fmt(i.d))}`:'';
    return `<li class="${s}"><div class="dt">${when}</div><span class="dot"></span><div><p class="nm">${esc(i.name)}</p><p class="ref">${esc(i.need||i.ref)} · ${esc(i.who)}${moved}</p></div><div class="rt"><span class="pill ${s==='done'?'ok':s==='soon'?'warn':s==='late'||s==='missing'?'late':''}">${LAB[s]}</span><input type="checkbox" class="ck" data-step="${i.id}" ${D.steps_done.includes(i.id)?'checked':''} aria-label="Mark done: ${esc(i.name)}"></div></li>`}).join(''):'';
  $$('[data-df]').forEach(el=>{if(document.activeElement!==el)el.value=D[el.dataset.df]??''});
  renderAmend();
  const x=D.extraction;$('#xres').innerHTML=x&&x.by?`<p class="note" style="margin-top:0">Read from <b>${esc(D.source_file||'contract')}</b> by the ${esc(x.by||'reader')}. Check every value against the contract.</p>${Array.isArray(x.notes)&&x.notes.length?`<ul class="note">${x.notes.slice(0,8).map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:''}`:'';
  const ph=[...new Set(D.tasks.map(t=>t.phase))],tdn=D.tasks.filter(t=>t.done).length;$('#taskCount').textContent=tdn+' of '+D.tasks.length+' done';
  $('#taskList').innerHTML=ph.map(p=>`<p class="phase">${esc(p)}</p>`+D.tasks.filter(t=>t.phase===p).map(t=>`<label class="task${t.done?' done':''}"><input type="checkbox" data-tk="${t.id}"${t.done?' checked':''}><span>${esc(t.title)}</span><button type="button" class="ghost sm" data-rmtask="${t.id}" aria-label="Remove task">×</button></label>`).join('')).join('');
  $('#docList').innerHTML=D.documents.length?D.documents.map(d=>`<li><span class="note">${esc(new Date(d.created_at||Date.now()).toLocaleDateString('en-US',{month:'short',day:'numeric'}))}</span><span><b>${esc(d.file_name)}</b> <span class="note">${Math.max(1,Math.round(d.size_bytes/1024))} KB</span></span><span class="row"><button type="button" class="sm" data-getdoc="${d.id}">Download</button><button type="button" class="ghost sm" data-rmdoc="${d.id}" aria-label="Delete ${esc(d.file_name)}">×</button></span></li>`).join(''):'<li><span></span><span class="note">No documents yet.</span><span></span></li>';
  $$('[data-pa]').forEach(el=>{if(document.activeElement!==el)el.value=D.parties[el.dataset.pa]||''});
  const cur=+($('#emSel').value||0);$('#emSel').innerHTML=emails(D).map((E,i)=>`<option value="${i}"${i===cur?' selected':''}>${esc(E.n)}</option>`).join('');fillEmail();
  $('#phone').innerHTML=!OK?'<p class="note" style="margin:0">The client page is available once the terms are confirmed.</p>':`<p class="note" style="margin:0">Your home purchase</p><b style="font:800 20px/1.2 Archivo,sans-serif">${esc(D.address)}</b><div class="prog"><i style="width:${done/L.length*100}%"></i></div><p class="note" style="margin:0">${done} of ${L.length} steps done</p><ul>${open.slice(0,4).map(i=>`<li><span>${esc(i.name)}</span><span class="note">${md(i.d)}</span></li>`).join('')||'<li>All done 🎉</li>'}</ul><p class="note" style="margin:10px 0 0">${esc(UV().name)}${S.profile.phone?' · '+esc(S.profile.phone):''}</p>`;
}
const icsEsc=s=>String(s).replace(/\\/g,'\\\\').replace(/[,;]/g,m=>'\\'+m).replace(/\n/g,'\\n');
function downloadICS(){const D=curD();if(!D)return;if(!isConfirmed(D)){toast('Confirm the terms first. No calendar file is made from a draft.','err');return}
  const P=stateOf(D),stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');const dd=d=>iso(d).replace(/-/g,'');
  const ev=items(D).filter(i=>i.d).map(i=>{const timed=i.id==='opt'&&P.optTime,hm=timed?P.optTime.replace(':','')+'00':'';
    const when=timed?['DTSTART:'+dd(i.d)+'T'+hm,'DTEND:'+dd(i.d)+'T'+hm]:['DTSTART;VALUE=DATE:'+dd(i.d),'DTEND;VALUE=DATE:'+dd(addD(i.d,1))];
    return ['BEGIN:VEVENT','UID:'+i.id+'-'+D.id+'@shahitop','DTSTAMP:'+stamp,...when,'SUMMARY:'+icsEsc(i.name+' · '+D.address),'DESCRIPTION:'+icsEsc('Draft: check against the contract. '+i.ref+' · '+i.who+(i.moved?' · contract date '+fmt(i.contract):'')),'BEGIN:VALARM','TRIGGER:-P2D','ACTION:DISPLAY','DESCRIPTION:'+icsEsc(i.name),'END:VALARM','END:VEVENT'].join('\r\n')});
  dl(new Blob([['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ShahiTop//EN','CALSCALE:GREGORIAN',...ev,'END:VCALENDAR'].join('\r\n')],{type:'text/calendar'}),'Deadlines - '+safeName(D.address)+'.ics');toast('Calendar downloaded')}
function downloadClientPage(){const D=curD();if(!D)return;if(!isConfirmed(D)){toast('Confirm the terms first. No client page is made from a draft.','err');return}const L=items(D).filter(i=>i.d),cls=byId(L,'cls'),dn=L.filter(i=>st(D,i)==='done').length,u=UV(),ph=S.profile.phone||'',ac=S.profile.accent||'#e8492c';
  const rows=L.map(i=>{const s=st(D,i);return `<li class="${s}"><span class="d">${esc(md(i.d))}</span><span>${esc(i.name)}</span><span class="s">${s==='done'?'Done':'Upcoming'}</span></li>`}).join('');
  const html=`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(D.address)} · your home purchase</title><style>*{box-sizing:border-box}body{margin:0;font:16px/1.5 system-ui,sans-serif;color:#12131a;background:#f6f5f2}main{max-width:560px;margin:0 auto;padding:28px 18px}.card{background:#fff;border-radius:20px;padding:22px;margin-bottom:14px}h1{font-size:28px;line-height:1.1;margin:4px 0 2px}.bar{height:12px;background:#ece6dc;border-radius:99px;overflow:hidden;margin:14px 0 6px}.bar i{display:block;height:100%;width:${Math.round(dn/L.length*100)}%;background:#16835a}ul{list-style:none;padding:0;margin:0}li{display:grid;grid-template-columns:4.5em 1fr auto;gap:10px;padding:10px 0;border-top:1px solid #ece6dc}.d{font-weight:700}.s{font-size:13px;color:#676470}li.done span{color:#8a857c}li.done .s{color:#16835a;font-weight:700}a{display:inline-block;margin:6px 8px 0 0;background:${ac};color:#fff;text-decoration:none;padding:12px 18px;border-radius:99px;font-weight:600}</style></head><body><main>
<div class="card"><p style="margin:0;color:#676470">Your home purchase</p><h1>${esc(D.address)}</h1><p style="margin:0;color:#676470">${esc(D.city)}</p><div class="bar"><i></i></div><p style="margin:0">${dn} of ${L.length} steps done · closing ${esc(cls?fmt(cls.d):'not set')}</p><p style="margin:6px 0 0;font-size:13px;color:#676470">Draft: your agent checks every date against the signed contract.</p></div>
<div class="card"><ul>${rows}</ul></div><div class="card"><b>${esc(u.name)}</b><br><span style="color:#676470">${esc(u.brok)}</span><br>${ph?`<a href="tel:${esc(ph.replace(/[^\d+]/g,''))}">Call ${esc(ph)}</a>`:''}<a href="mailto:${esc(u.email)}">Email</a><p style="font-size:13px;color:#8a857c;margin:12px 0 0">Updated ${esc(new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}))}</p></div></main></body></html>`;
  dl(new Blob([html],{type:'text/html'}),safeName(D.address)+' - status.html');toast('Client page downloaded')}
$('#taskForm').addEventListener('submit',()=>{const D=curD(),v=$('#taskNew').value.trim();if(!D||!v)return;D.tasks.push({id:uid(),phase:'My tasks',title:v.slice(0,200),done:false});$('#taskNew').value='';save();renderDeals()});
$('#docIn').addEventListener('change',async e=>{const D=curD(),fs=[...e.target.files];e.target.value='';if(!D||!fs.length)return;for(const f of fs){if(f.size>52428800){toast(f.name+' is over 50 MB','err');continue}await addDoc(D,f)}logAct(fs.length+' document'+(fs.length>1?'s':'')+' · '+D.address);renderDeals();toast('Documents uploaded')});

/* ================= marketing ================= */
async function renderMarketing(){const has=S.presentations.length>0;$('#mkNone').hidden=has;$('#mkWrap').hidden=!has;if(!has)return;
  const p=curPres();$('#mkPres').innerHTML=S.presentations.map(x=>`<option value="${x.id}"${x.id===p.id?' selected':''}>${esc(x.address||'Untitled presentation')}</option>`).join('');
  await loadPhotoURLs(p);renderMarket()}

/* ================= settings ================= */
function renderSettings(){const pr=S.profile,st2=pr.stats||{};
  $$('[data-sp]').forEach(el=>{if(document.activeElement!==el)el.value=pr[el.dataset.sp]||''});
  $$('[data-ss]').forEach(el=>{if(document.activeElement!==el)el.value=st2[el.dataset.ss]??''});
  $('#swatches').innerHTML=ACCENTS.map(a=>`<button type="button" role="radio" aria-checked="${pr.accent===a[0]}" aria-label="${a[1]}" data-accent="${a[0]}" style="background:${a[0]}"></button>`).join('');
  $('#pvHead').style.backgroundImage=BRAND.headshot?`url('${BRAND.headshot}')`:'';$('#pvLogo').style.backgroundImage=BRAND.logo?`url('${BRAND.logo}')`:'';
  const used=freeUsedOn();
  $('#planInfo').innerHTML=isPaid()?`<p><b>${esc(S.sub.plan)}</b> · unlimited presentations</p>`:`<p style="margin-top:0"><b>Free plan.</b> ${used?'Your free presentation is used on <b>'+esc(used)+'</b>. You can keep editing and downloading it.':'Your first listing presentation and marketing kit are free.'}</p><div class="plancard" style="margin:0"><div class="spread"><b>$39<span class="note" style="font:400 14px Inter"> / month</span></b><span class="pill brand">Solo</span></div><p class="note" style="margin:6px 0 10px">Unlimited presentations and marketing, AI contract reading, listings and deals.</p><button type="button" class="pri" data-act="reserveSolo">Reserve Solo</button></div>`;
  $('#sessEmail').textContent='Signed in as '+S.user.email;
  $('#sOptIn').checked=!S.profile.marketing_opt_out;
}
async function uploadBrand(kind,file){try{const png=kind==='logo';const blob=await readImg(file,png?800:600,png);const path=`${S.user.id}/brand/${kind}.${png?'png':'jpg'}`;await putFile('media',path,blob,png?'image/png':'image/jpeg');
  S.profile[kind==='logo'?'logo_path':'headshot_path']=path;save();BRAND[kind]=URL.createObjectURL(blob);renderSettings();renderShell();toast(kind==='logo'?'Logo saved':'Photo saved')}catch(e){toast(e.message||'Upload failed','err')}}
$('#sHead').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)uploadBrand('headshot',f)});
$('#sLogo').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)uploadBrand('logo',f)});

/* ================= dialogs ================= */
/* dialogs keep keyboard focus inside while open, and give it back to where it was when they close */
let MODAL_RETURN=null;
const openModal=id=>{if(!$$('.modal').some(m=>!m.hidden))MODAL_RETURN=document.activeElement;$('#'+id).hidden=false;const f=$('#'+id).querySelector('input,button.pri');if(f)f.focus()};
const closeModals=()=>{const was=$$('.modal').some(m=>!m.hidden);$$('.modal').forEach(m=>m.hidden=true);if(was&&MODAL_RETURN&&MODAL_RETURN.focus){try{MODAL_RETURN.focus()}catch(_){}}MODAL_RETURN=null};
document.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const m=$$('.modal').find(x=>!x.hidden);if(!m)return;
  const f=[...m.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x=>x.offsetParent!==null);if(!f.length)return;
  const first=f[0],last=f[f.length-1];if(!m.contains(document.activeElement)){e.preventDefault();first.focus()}else if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeModals();$('#newMenu').hidden=true}});
$$('.modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.hidden=true}));
function paywall(addr){$('#pwText').textContent=`Your free presentation is for ${freeUsedOn()||'another property'}. You can edit and download it as often as you like. A presentation or marketing kit for ${addr||'another home'} needs the Solo plan.`;openModal('paywall')}
let QP_NEXT=null;function openProfileQuick(next){QP_NEXT=next;$('#qpName').value=S.profile.full_name||'';$('#qpBrok').value=S.profile.brokerage||'';$('#qpPhone').value=S.profile.phone||'';openModal('quickProfile')}
$('#qpForm').addEventListener('submit',()=>{const n=$('#qpName').value.trim();if(!n){$('#qpName').focus();return}Object.assign(S.profile,{full_name:n.slice(0,120),brokerage:$('#qpBrok').value.trim().slice(0,160),phone:$('#qpPhone').value.trim().slice(0,40)});save();closeModals();renderShell();renderDeck();if(QP_NEXT)QP_NEXT()});
$('#pasteForm').addEventListener('submit',()=>{const p=curPres(),rows=parseComps($('#pasteBox').value),bad=rows.bad||[];if(!rows.length){toast(bad.length?'Not added: '+bad.length+' row'+(bad.length>1?'s look':' looks')+' wrong (under 200 sq ft or under $10,000). Check the columns.':'No comps found. Use: address, sq ft, sold price, days','err');return}p.comps.push(...rows);$('#pasteBox').value='';closeModals();save();renderPres();toast(rows.length+' comps added'+(bad.length?' · '+bad.length+' skipped as out of range: '+bad.slice(0,2).join(', '):'')+'. Check them in the table.')});
let CONFIRM=null;function confirmDel(text,fn,typed){CONFIRM=fn;$('#cfText').textContent=text;$('#cfLabel').hidden=!typed;$('#cfInput').value='';$('#cfYes').dataset.typed=typed?'1':'';openModal('confirmBox')}
$('#cfYes').addEventListener('click',async()=>{if($('#cfYes').dataset.typed&&$('#cfInput').value!=='DELETE'){$('#cfInput').focus();return}const f=CONFIRM;CONFIRM=null;closeModals();if(f)await f()});

/* ================= global events ================= */
$('#newBtn').addEventListener('click',e=>{e.stopPropagation();const m=$('#newMenu');m.hidden=!m.hidden;$('#newBtn').setAttribute('aria-expanded',String(!m.hidden))});
document.addEventListener('click',e=>{if(!e.target.closest('.newwrap'))$('#newMenu').hidden=true});
document.addEventListener('click',async e=>{
  if(!S)return;const t=e.target.closest('[data-act],[data-open-pres],[data-open-deal],[data-pick-ls],[data-pick-deal],[data-lt],[data-dt],[data-go],[data-rmcomp],[data-rmphoto],[data-cover-id],[data-accent],[data-rmshow],[data-rmoffer],[data-accept],[data-rmtask],[data-getdoc],[data-rmdoc]');if(!t)return;
  const a=t.dataset.act;$('#newMenu').hidden=true;
  if(a==='newPres')createPres();
  else if(a==='uploadContract')$('#contractIn').click();
  else if(a==='newListing')createListing(null);
  else if(a==='presBack'){S.ui.editing=false;saveUI();renderPres()}
  else if(a==='presDelete'){const p=curPres();confirmDel('Delete the presentation for '+(p.address||'this property')+' and its photos? This cannot be undone.',async()=>{sb.storage.from('media').remove(p.photos.map(f=>f.storage_path)).then(()=>{},()=>{});S.presentations=S.presentations.filter(x=>x.id!==p.id);S.ui.pres=null;S.ui.editing=false;saveUI();save();renderPres();toast('Presentation deleted')})}
  else if(a==='presToListing')createListing(curPres());
  else if(a==='presToMarketing')go('marketing');
  else if(a==='addComp'){curPres().comps.push({id:uid(),address:'',sqft:null,sold_price:null,days_on_market:null});save();renderComps();const ins=$$('#compRows input[data-cf=address]');ins[ins.length-1].focus()}
  else if(a==='pasteComps')openModal('pasteModal');
  else if(a==='lsDelete'){const L=curL();confirmDel('Delete the listing '+L.address+' with its showings and offers?',async()=>{S.listings=S.listings.filter(x=>x.id!==L.id);S.ui.listing=null;saveUI();save();renderListings();toast('Listing deleted')})}
  else if(a==='dlDelete'){const D=curD();confirmDel('Delete the deal '+D.address+' with its tasks and documents?',async()=>{sb.storage.from('documents').remove(D.documents.map(d=>d.storage_path)).then(()=>{},()=>{});S.deals=S.deals.filter(x=>x.id!==D.id);S.ui.deal=null;saveUI();save();renderDeals();toast('Deal deleted')})}
  else if(a==='sellerReport'){const L=curL();const sc=L.showings.map(s=>+s.interest);const txt=`Weekly update: ${L.address}\n\nShowings: ${L.showings.length} (last 7 days: ${L.showings.filter(s=>days(parse(s.shown_on))>=-7).length})\nAverage buyer interest: ${sc.length?(sc.reduce((x,y)=>x+y,0)/sc.length).toFixed(1):'—'} / 5\nOffers: ${L.offers.length}\n\nFeedback:\n${L.showings.map(s=>`- ${md(parse(s.shown_on))} · ${s.agent_name||'Buyer agent'} (${s.interest}/5): ${s.feedback||'no comment'}`).join('\n')||'- None yet'}\n\n${UV().name}${S.profile.phone?' · '+S.profile.phone:''}`;try{await navigator.clipboard.writeText(txt);toast('Seller report copied')}catch(_){toast('Copy was blocked by the browser','err')}}
  else if(a==='emCopy'){try{await navigator.clipboard.writeText($('#emSub').value+'\n\n'+$('#emBody').value);toast('Email copied')}catch(_){$('#emBody').select()}}
  else if(a==='confirmTerms'){const D=curD();if(!D||missingTerms(D).length)return;D.extraction=Object.assign({},D.extraction,{confirmed_at:new Date().toISOString(),confirmed_by:S.user.email});save();logAct('Terms confirmed · '+D.address);renderDeals();renderShell();toast('Terms confirmed. Every date is still a draft: check it against the contract.')}
  else if(a==='unconfirm'){const D=curD();if(!D)return;const x=Object.assign({},D.extraction);delete x.confirmed_at;delete x.confirmed_by;D.extraction=x;save();renderDeals()}
  else if(a==='amendApply'){const D=curD();if(!AMEND||!D||AMEND.deal!==D.id)return;const src=Object.assign({},D.extraction&&D.extraction.src);AMEND.changes.forEach(c=>{D[c.k]=c.to;src[c.k]='amendment'});const x=Object.assign({},D.extraction,{src});delete x.confirmed_at;delete x.confirmed_by;D.extraction=x;
    logAct('Amendment applied · '+D.address+' · '+AMEND.changes.map(c=>c.label).join(', '));AMEND=null;save();renderAmend();renderDeals();toast('Terms updated. Check them and confirm again.')}
  else if(a==='amendDrop'){AMEND=null;renderAmend()}
  else if(a==='ics')downloadICS();
  else if(a==='clientPage')downloadClientPage();
  else if(a==='reserveSolo'){const {error}=await sb.from('waitlist').insert({email:S.user.email,source:'solo-upgrade'});closeModals();toast(error&&!/duplicate|unique/i.test(error.message)?'Could not reserve. Try again.':'Reserved. We will email you when Solo opens.')}
  else if(a==='closeModal')closeModals();
  else if(a==='signOut'){await sb.auth.signOut();S=null;show('auth')}
  else if(a==='exportData'){/* one archive: the data as JSON plus every document and photo file */
    const strip=o=>JSON.parse(JSON.stringify(o)),enc=new TextEncoder(),files=[],missing=[];toast('Preparing your archive…');
    const add=async(bucket,path,name)=>{const {data,error}=await sb.storage.from(bucket).download(path);if(error||!data){missing.push(name);return}files.push({name,data:new Uint8Array(await data.arrayBuffer())})};
    for(const D of S.deals)for(const d of D.documents)await add('documents',d.storage_path,'documents/'+safeName(D.address)+'/'+safeName(d.file_name));
    for(const p of S.presentations)for(const [i,f] of p.photos.entries())await add('media',f.storage_path,'photos/'+safeName(p.address||'presentation')+'/'+(i+1)+'.jpg');
    for(const k of ['headshot_path','logo_path'])if(S.profile[k])await add('media',S.profile[k],'brand/'+S.profile[k].split('/').pop());
    files.unshift({name:'shahitop-data.json',data:enc.encode(JSON.stringify({exported_at:new Date().toISOString(),account:{email:S.user.email},profile:strip(S.profile),plan:S.sub,presentations:strip(S.presentations),listings:strip(S.listings),deals:strip(S.deals),activity:S.activity,files_not_included:missing},null,2))});
    dl(makeZip(files),'shahitop-data.zip');toast(missing.length?'Downloaded. '+missing.length+' file'+(missing.length>1?'s':'')+' could not be included; the list is in shahitop-data.json.':'Your data and files were downloaded',missing.length?'err':undefined)}
  else if(a==='deleteAccount')confirmDel('This permanently deletes your account, presentations, photos, listings, deals and documents.',async()=>{const {error}=await sb.functions.invoke('delete-account',{body:{confirm:'DELETE'}});if(error){toast('Could not delete the account. Email support.','err');return}await sb.auth.signOut();S=null;show('auth');toast('Your account was deleted')},true);
  if(t.dataset.openPres){S.ui.pres=t.dataset.openPres;S.ui.editing=true;saveUI();await loadPhotoURLs(curPres());renderPres()}
  if(t.dataset.openDeal){S.ui.deal=t.dataset.openDeal;S.ui.dealTab='timeline';saveUI()}
  if(t.dataset.pickLs){S.ui.listing=t.dataset.pickLs;saveUI();renderListings()}
  if(t.dataset.pickDeal){S.ui.deal=t.dataset.pickDeal;saveUI();renderDeals()}
  if(t.dataset.lt){S.ui.listTab=t.dataset.lt;saveUI();renderListings()}
  if(t.dataset.dt){S.ui.dealTab=t.dataset.dt;saveUI();renderDeals()}
  if(t.dataset.go)goSlide(+t.dataset.go);
  if(t.dataset.rmcomp!=null){curPres().comps.splice(+t.dataset.rmcomp,1);save();renderComps();renderDeck()}
  if(t.dataset.rmphoto){const p=curPres(),f=p.photos.find(x=>x.id===t.dataset.rmphoto);if(f)sb.storage.from('media').remove([f.storage_path]).then(()=>{},()=>{});p.photos=p.photos.filter(x=>x.id!==t.dataset.rmphoto);p.photo_order=orderedPhotoIds(p);save();renderThumbs();renderDeck()}
  if(t.dataset.coverId){const p=curPres();p.photo_order=[t.dataset.coverId].concat(orderedPhotoIds(p).filter(x=>x!==t.dataset.coverId));save();renderThumbs();renderDeck();goSlide(0)}
  if(t.dataset.accent){S.profile.accent=t.dataset.accent;save();renderSettings()}
  if(t.dataset.rmshow){const L=curL();L.showings=L.showings.filter(s=>s.id!==t.dataset.rmshow);save();renderListings()}
  if(t.dataset.rmoffer){const L=curL();L.offers=L.offers.filter(o=>o.id!==t.dataset.rmoffer);save();renderListings()}
  if(t.dataset.accept){const L=curL(),o=L.offers.find(x=>x.id===t.dataset.accept);if(!o)return;
    if(L.offers.some(x=>x.accepted_at)||S.deals.some(d=>d.listing_id===L.id&&!isClosed(d))){toast('This listing already has an accepted offer and an open deal.','err');return}
    o.accepted_at=new Date().toISOString();
    const D=newDeal({state:detectState(', '+(L.city||''))||(S.deals[0]&&S.deals[0].state)||'TX',listing_id:L.id,source:'offer',address:L.address,city:L.city,price:+o.price,buyer:o.buyer_name,seller:'',option_days:o.option_days===''||o.option_days==null?null:+o.option_days,option_fee:+o.option_fee||0,earnest_money:+o.earnest_money||0,financing_days:o.financing==='cash'?0:null,closing_date:isDate(o.closing_date)?o.closing_date:null,
      extraction:{src:Object.assign({},o.option_days!=null&&o.option_days!==''?{option_days:'offer'}:{},isDate(o.closing_date)?{closing_date:'offer'}:{},o.financing==='cash'?{financing_days:'offer'}:{})}});
    S.deals.unshift(D);S.ui.deal=D.id;S.ui.dealTab='timeline';L.status='under_contract';saveUI();save();logAct('Offer accepted · '+L.address+' · '+money(o.price));toast('Offer accepted. Enter the effective date and confirm the terms to see the deadlines.');go('deals')}
  if(t.dataset.rmtask){const D=curD();D.tasks=D.tasks.filter(x=>x.id!==t.dataset.rmtask);save();renderDeals()}
  if(t.dataset.getdoc){const D=curD(),d=D.documents.find(x=>x.id===t.dataset.getdoc);const {data,error}=await sb.storage.from('documents').download(d.storage_path);if(error||!data){toast('Download failed','err');return}dl(data,d.file_name)}
  if(t.dataset.rmdoc){const D=curD(),d=D.documents.find(x=>x.id===t.dataset.rmdoc);sb.storage.from('documents').remove([d.storage_path]).then(()=>{},()=>{});D.documents=D.documents.filter(x=>x.id!==d.id);save();renderDeals()}
});
document.addEventListener('input',e=>{if(!S)return;const t=e.target;
  if(t.dataset.pf){const p=curPres();if(!p)return;const k=t.dataset.pf;if(k==='fulladdr')Object.assign(p,splitAddress(t.value));else if(['beds','baths','sqft','year_built','list_price','payoff'].includes(k))p[k]=t.value===''?(k==='payoff'?0:null):num(t.value);else p[k]=t.value;
    p.updated_at=new Date().toISOString();save();clearTimeout(renderDeck.h);renderDeck.h=setTimeout(()=>{renderDeck();freeBadges()},250)}
  else if(t.dataset.nd){S.profile.net_defaults=Object.assign({},S.profile.net_defaults,{[t.dataset.nd]:num(t.value)??0});save();clearTimeout(renderDeck.h);renderDeck.h=setTimeout(renderDeck,250)}
  else if(t.dataset.ci){const c=curPres().comps[+t.dataset.ci];c[t.dataset.cf]=t.dataset.cf==='address'?t.value:num(t.value);save();clearTimeout(renderDeck.h);renderDeck.h=setTimeout(renderDeck,300)}
  else if(t.dataset.df){const D=curD(),k=t.dataset.df;const v=t.type==='number'||t.type==='date'?(t.value===''?null:t.type==='number'?num(t.value):t.value):t.value;
    if(t.type==='date'&&t.value===''&&t.validity&&t.validity.badInput)return; // still typing
    const err=checkTerm(D,k,v);t.setCustomValidity(err||'');if(err){t.reportValidity();return}
    if(['option_fee','earnest_money','price'].includes(k)&&v===null)D[k]=0;else D[k]=v;
    if(['effective_date','closing_date','option_days','financing_days','survey_days'].includes(k))D.extraction=Object.assign({},D.extraction,{src:Object.assign({},D.extraction&&D.extraction.src,{[k]:'typed'})});
    save();clearTimeout(renderDeals.h);renderDeals.h=setTimeout(renderDeals,400)}
  else if(t.dataset.pa){const D=curD(),k=t.dataset.pa;const err=checkTerm(D,k,t.value.trim());t.setCustomValidity(err||'');if(err){t.reportValidity();return}D.parties=Object.assign({},D.parties,{[k]:t.value.trim()});save();clearTimeout(fillEmail.h);fillEmail.h=setTimeout(fillEmail,300);if(['title_received','commitment_received','objection_days'].includes(k)){clearTimeout(renderDeals.h);renderDeals.h=setTimeout(renderDeals,400)}}
  else if(['emTo','emSub','emBody'].includes(t.id))mailLink();
  else if(t.dataset.sp){S.profile[t.dataset.sp]=t.value;save();renderShell()}
  else if(t.id==='sOptIn'){S.profile.marketing_opt_out=!t.checked;save()}
  else if(t.dataset.ss){S.profile.stats=Object.assign({},S.profile.stats,{[t.dataset.ss]:num(t.value)});save()}
});
document.addEventListener('change',async e=>{if(!S)return;const t=e.target;
  if(t.dataset.step){const D=curD(),id=t.dataset.step;D.steps_done=t.checked?[...new Set([...D.steps_done,id])]:D.steps_done.filter(x=>x!==id);
    if(id==='cls'){D.closed_at=t.checked?new Date().toISOString():null;const L=S.listings.find(l=>l.id===D.listing_id);if(L){if(t.checked)L.status='sold';else if(L.status==='sold')L.status='under_contract'}}
    save();renderDeals();renderShell();if(t.checked){const it=items(D).find(i=>i.id===id);logAct((it?it.name:'Step')+' · '+D.address);toast(id==='cls'?'Closed! Congratulations.':'Done')}}
  if(t.dataset.tk){const D=curD(),k=D.tasks.find(x=>x.id===t.dataset.tk);k.done=t.checked;save();renderDeals()}
  if(t.dataset.prep){const L=curL(),x=L.tasks.find(y=>y.id===t.dataset.prep);x.done=t.checked;if(x.title==='Go live on the MLS'&&t.checked&&L.status==='preparing'){L.status='active';toast(L.address+' is now Active');logAct(L.address+' went live')}save();renderListings();renderShell()}
  if(t.id==='lsStatus'){const L=curL();L.status=t.value;save();logAct(L.address+' · '+lstatLabel(t.value));renderListings();renderShell()}
  if(t.id==='emSel')fillEmail();
  if(t.id==='mkPres'){S.ui.pres=t.value;saveUI();$('#mkDesc').value='';await loadPhotoURLs(curPres());renderMarket()}
});
window.addEventListener('beforeunload',e=>{if(syncing||($('#syncState')&&$('#syncState').dataset.k==='busy')){e.preventDefault();e.returnValue=''}});
boot();
