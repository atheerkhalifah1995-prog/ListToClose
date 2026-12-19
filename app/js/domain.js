/* ShahiTop domain logic: deadlines, tasks, presentations view model */
/* Holidays are worked out by rule, never from a typed list. FEDERAL is the US federal list with the usual
   observed days (Saturday -> Friday, Sunday -> Monday). Each state profile names the list its form uses.
   Which list a form means by "legal holiday" still needs a licensed person to confirm. */
const nthDow=(y,m,dow,n)=>{const f=new Date(y,m,1);return new Date(y,m,1+((dow-f.getDay()+7)%7)+7*(n-1))};
const lastDow=(y,m,dow)=>{const l=new Date(y,m+1,0);return new Date(y,m,l.getDate()-((l.getDay()-dow+7)%7))};
const observed=d=>d.getDay()===6?addD(d,-1):d.getDay()===0?addD(d,1):d;
const HOLCACHE={};
function federalHolidays(y){
  if(HOLCACHE[y])return HOLCACHE[y];
  const L=[observed(new Date(y,0,1)),nthDow(y,0,1,3),nthDow(y,1,1,3),lastDow(y,4,1),observed(new Date(y,5,19)),observed(new Date(y,6,4)),
    nthDow(y,8,1,1),nthDow(y,9,1,2),observed(new Date(y,10,11)),nthDow(y,10,4,4),observed(new Date(y,11,25))];
  if(new Date(y+1,0,1).getDay()===6)L.push(new Date(y,11,31)); // next New Year's Day falls on a Saturday: observed on Dec 31
  return HOLCACHE[y]=new Set(L.map(iso));
}
const isHoliday=d=>federalHolidays(d.getFullYear()).has(iso(d));
const isBiz=d=>d.getDay()!==0&&d.getDay()!==6&&!isHoliday(d);
const nextBiz=d=>{let x=new Date(d);while(!isBiz(x))x=addD(x,1);return x};
const after=(base,n)=>base&&n!==null&&n!==undefined&&isFinite(+n)?addD(base,+n):null;
const bizAfter=(base,n)=>base&&n!==null&&n!==undefined&&isFinite(+n)?addBiz(base,+n):null;
const termOf=v=>v===null||v===undefined||v===''||!isFinite(+v)?null:+v;

/* The deal timeline. A date is shown only when it comes from the contract's own terms or a date the agent typed.
   A missing input gives a row with no date and a note saying what is needed. Dates move for weekends and holidays
   only where the state profile's roll rule says so for that kind of deadline (off by default).
   The closing date is never moved. */
function items(D){
  const P=stateOf(D),R=P.roll||{},d0=parse(D.effective_date),cl=parse(D.closing_date),T=D.parties||{},L=[];
  const add=(id,name,ref,who,raw,need)=>{const c=raw||null;let d=c,moved=false;
    if(c&&R[id]&&!isBiz(c)){d=nextBiz(c);moved=true}
    L.push({id,name,ref,who,d,contract:c,moved,rule:moved?R[id]:null,need:c?null:(need||'Missing term. Enter it in Terms.')})};
  const em=+D.earnest_money?' ('+money(D.earnest_money)+')':'',fee=+D.option_fee?' ('+money(D.option_fee)+')':'';
  const effNeed='Starts from the effective date, which is missing.';
  add('eff','Contract effective','Effective date','All parties',d0,'Missing term: the effective date.');
  if(P.fee&&P.feeOnEffective)add('fee',P.fee+fee+' paid to seller','Due on the effective date','Buyer',d0,effNeed);
  const emName=(P.noteEm?'Down payment':'Earnest money')+em+(P.fee&&!P.feeOnEffective?' & '+P.fee.toLowerCase()+fee:'')+' delivered';
  if(P.emDays)add('em',emName,'Within '+P.emDays+(P.emBiz?' business':'')+' days','Buyer',P.emBiz?bizAfter(d0,P.emDays):after(d0,P.emDays),effNeed);
  else add('em',emName,P.noteEm||'With the signed contract','Buyer',d0,effNeed);
  (P.extra||[]).forEach(e=>{if(e[5]==='addl'&&!(D.extraction&&D.extraction.additionalDeposit))return;add(e[0],e[1],e[2],e[3],d0?e[4](d0):null,effNeed)});
  const od=termOf(D.option_days);
  if(od===null)add('opt',P.inspEnd,P.insp+': length missing','Buyer’s agent',null,'Missing term: the '+P.insp.toLowerCase()+' length.');
  else if(od>0)add('opt',P.inspEnd,od+(P.inspBiz?' business':'')+' days','Buyer’s agent',P.inspBiz?bizAfter(d0,od):after(d0,od),effNeed);
  if(P.survey){const sd=termOf(D.survey_days);add('srv','Survey delivered to buyer',sd===null?'Survey days missing':sd+' days','Seller',after(d0,sd),sd===null?'Missing term: the number of survey days.':effNeed)}
  if(P.title){const rc=parse(T.title_received),cr=parse(T.commitment_received),ob=termOf(T.objection_days);
    add('tc','Title commitment delivered','20 days after the title company receives the contract','Title company',after(rc,20),'Starts when the title company receives the contract. Enter that date in Terms.');
    add('obj','Title objections due',ob===null?'Days after the buyer receives the commitment and survey, as agreed in the contract':ob+' days after the buyer receives the commitment and survey','Buyer’s agent',after(cr,ob),'Starts when the buyer receives the commitment, copies and survey. Enter that date and the agreed days in Terms.')}
  const clNeed='Counted back from the closing date, which is missing.';
  if(P.titleBeforeClose)add('tc','Title evidence delivered',P.titleBeforeClose+' days before closing','Seller',after(cl,-P.titleBeforeClose),clNeed);
  const fd=termOf(D.financing_days);
  if(P.finBeforeClose)add('fin',P.finLabel,P.finBeforeClose+' days before closing','Lender',after(cl,-P.finBeforeClose),clNeed);
  else if(fd===null){if(P.finDays)add('fin',P.finLabel,'Financing days missing','Lender',null,'Missing term: the financing period. Enter 0 for a cash deal.')}
  else if(fd>0){if(D.state!=='CA')add('apr','Appraisal back (suggested target)','4 days before the loan deadline','Lender',after(d0,Math.max(1,fd-4)),effNeed);add('fin',P.finLabel,'Financing · '+fd+' days','Lender',after(d0,fd),effNeed)}
  if(!P.title&&!P.titleBeforeClose)add('tc','Title report reviewed (suggested target)','10 days before closing','Title / escrow',after(cl,-10),clNeed);
  add('walk',P.walkLabel||'Final walkthrough',P.walkDays?P.walkDays+' days before closing':'Day before closing','Buyer’s agent',after(cl,-(P.walkDays||1)),clNeed);
  add('cls',D.state==='CA'||D.state==='AZ'?'Close of escrow':D.state==='NC'||D.state==='PA'?'Settlement':'Closing & funding','Closing date in the contract','Title / escrow',cl,'Missing term: the closing date.');
  return L.map((x,i)=>[x,i]).sort((a,b)=>a[0].d&&b[0].d?a[0].d-b[0].d||a[1]-b[1]:a[0].d?-1:b[0].d?1:a[1]-b[1]).map(a=>a[0]);
}
const byId=(L,id)=>L.find(i=>i.id===id)||null;

/* The terms an agent must confirm before any date is shown, exported or shared */
const REQUIRED_TERMS=[['effective_date',()=>'Effective date'],['closing_date',()=>'Closing date'],['option_days',P=>P.insp+' (days)']];
const termMissing=(D,k)=>/_date$/.test(k)?!parse(D[k]):termOf(D[k])===null;
const missingTerms=D=>{const P=stateOf(D);return REQUIRED_TERMS.filter(([k])=>termMissing(D,k)).map(([k,l])=>({k,label:l(P)}))};
const isConfirmed=D=>!!(D&&D.extraction&&D.extraction.confirmed_at)&&!missingTerms(D).length;
/* Where each term came from: read (by the contract reader), typed (by the agent), offer (from an accepted offer) */
const termSrc=(D,k)=>(D.extraction&&D.extraction.src&&D.extraction.src[k])||null;

/* The same limits as the database (supabase/migrations). A value outside them is refused with a message. */
const TERM_LIMITS={option_days:[0,60],financing_days:[0,120],survey_days:[0,60],option_fee:[0,99999999],earnest_money:[0,9999999999],price:[0,9999999999],objection_days:[0,60]};
function checkTerm(D,k,v){
  if(/_date$/.test(k)||k==='title_received'||k==='commitment_received'){if(v===null||v==='')return null;const d=parse(v);if(!d)return 'That is not a real date.';
    if(k==='closing_date'&&parse(D.effective_date)&&d<parse(D.effective_date))return 'The closing date cannot be before the effective date.';
    if(k==='effective_date'&&parse(D.closing_date)&&d>parse(D.closing_date))return 'The effective date cannot be after the closing date.';return null}
  const lim=TERM_LIMITS[k];if(!lim||v===null||v==='')return null;const n=+v;
  if(!isFinite(n))return 'Enter a number.';if(n<lim[0]||n>lim[1])return 'Enter a number from '+lim[0]+' to '+lim[1].toLocaleString('en-US')+'.';
  if(/_days$/.test(k)&&n!==Math.round(n))return 'Enter whole days.';return null;
}

const st=(D,i)=>D.steps_done.includes(i.id)?'done':!i.d?'missing':days(i.d)<0?'late':days(i.d)<=3?'soon':'up';
const LAB={done:'Done',late:'Overdue',soon:'Due soon',up:'Upcoming',missing:'Missing'};
const isClosed=D=>D.steps_done.includes('cls');
const TASKS=[['Under contract',['Send the executed contract to all parties','Confirm earnest money (and any option or due diligence fee) receipts','Schedule the home inspection','Send HOA and any state addenda','Buyer contacts an insurance agent']],['Inspection / due diligence',['Review the inspection report with the buyer','Negotiate the repair amendment','Decide before the inspection or due diligence period ends']],['Financing',['Loan application submitted','Appraisal ordered','Appraisal received','Final loan approval']],['Title & survey',['Review the title commitment','Review the survey','Send title objections if any']],['Closing',['Schedule the closing appointment','Confirm wiring instructions by phone','Final walkthrough','Transfer utilities','Hand over keys and remotes']],['After closing',['Ask for a review','Add to past-client follow-up']]];
const PREP=['Sign the listing agreement','Seller completes the disclosure notice','Pre-listing repairs and touch-ups','Staging consultation','Professional photos and 3D tour','Write the listing description','Coming soon post on social','Go live on the MLS','Sign and lockbox installed','Schedule the first open house'];
const LSTAT=[['preparing','Preparing'],['active','Active'],['under_contract','Under contract'],['sold','Sold'],['withdrawn','Withdrawn']];
const lstatLabel=s=>(LSTAT.find(x=>x[0]===s)||[0,s])[1];
const FIN=[['conventional','Conventional'],['cash','Cash'],['fha','FHA'],['va','VA'],['other','Other']];

function newDeal(f){
  // Every contract term starts unknown. Nothing is filled with today's date or a typical number.
  const D=Object.assign({id:uid(),state:'TX',listing_id:null,source:'upload',address:'New deal',city:'',price:0,buyer:'',seller:'',effective_date:null,option_days:null,option_fee:0,earnest_money:0,financing_days:null,survey_days:null,closing_date:null,steps_done:['eff'],parties:{},extraction:null,source_file:null,closed_at:null,tasks:[],documents:[]},f||{});
  D.tasks=[];TASKS.forEach(([ph,ts])=>ts.forEach(t=>D.tasks.push({id:uid(),phase:ph,title:t,done:false})));
  return D;
}
/* Turn a reader result into deal terms. Anything not read, or not valid, stays empty. */
function termsFromRead(x){
  const okDate=v=>isDate(v)?v:null,okNum=(v,k)=>isNum(v)&&!checkTerm({},k,v)?v:null,okDays=(v,k)=>isNum(v)&&!checkTerm({},k,Math.round(v))?Math.round(v):null;
  const t={effective_date:okDate(x.effectiveDate),closing_date:okDate(x.closingDate),option_days:okDays(x.optionDays,'option_days'),financing_days:okDays(x.financingDays,'financing_days'),survey_days:okDays(x.surveyDays,'survey_days'),
    option_fee:okNum(x.optionFee,'option_fee')??0,earnest_money:okNum(x.earnestMoney,'earnest_money')??0,price:okNum(x.price,'price')??0};
  if(t.effective_date&&t.closing_date&&parse(t.closing_date)<parse(t.effective_date)){t.closing_date=null;(x.notes=x.notes||[]).push('The closing date read was before the effective date, so it was left empty.')}
  const src={};['effective_date','closing_date','option_days','financing_days','survey_days'].forEach(k=>{if(t[k]!==null)src[k]='read'});
  return{t,src};
}
function newListing(p){return{id:uid(),presentation_id:p?p.id:null,address:p?p.address:'New listing',city:p?p.city:'',list_price:p?Math.round(pricing(p).sug)||null:null,status:'preparing',created_at:new Date().toISOString(),tasks:PREP.map(t=>({id:uid(),title:t,done:false})),showings:[],offers:[]}}
function newPresentation(){return{id:uid(),address:'',city:'',client_name:'',beds:null,baths:null,sqft:null,year_built:null,lot:'',list_price:null,highlights:'',description:'',payoff:0,photo_order:[],comps:[],photos:[],updated_at:new Date().toISOString()}}

/* Comps pasted from an MLS export or a sheet: tab- or comma-separated, quotes respected, "$655,000" and "2,300" read whole */
function splitRow(l){const tab=l.includes('\t'),out=[];let cur='',q=false;for(let i=0;i<l.length;i++){const ch=l[i];if(ch==='"'){if(q&&l[i+1]==='"'){cur+='"';i++}else q=!q}else if(!q&&(tab?ch==='\t':ch===',')){out.push(cur.trim());cur=''}else cur+=ch}out.push(cur.trim());return out}
const fieldNum=v=>{const c=String(v??'').replace(/[$\s,]/g,'');return /^\d+(\.\d+)?$/.test(c)?+c:null};
function parseComps(txt){const rows=[],bad=[];String(txt).split(/\r?\n+/).map(l=>l.trim()).filter(Boolean).forEach(l=>{const c=splitRow(l);if(c.length<3)return;
  const r={id:uid(),address:c[0],sqft:fieldNum(c[1]),sold_price:fieldNum(c[2]),days_on_market:c[3]!=null&&c[3]!==''?fieldNum(c[3]):null};
  if(!r.address||r.sqft===null||r.sold_price===null)return; // a header row or text
  if(r.sqft<200||r.sold_price<10000)bad.push(r.address);else rows.push(r)});
  rows.bad=bad;return rows}

/* address: "2418 Cedar Elm Ln, Austin, TX 78745" → street + city line */
function splitAddress(v){const s=String(v||'').trim();const i=s.indexOf(',');return i<0?{address:s,city:''}:{address:s.slice(0,i).trim(),city:s.slice(i+1).trim()}}
const fullAddr=p=>[p.address,p.city].filter(Boolean).join(', ');

/* pricing from comps, or the agent's own list price */
function pricing(p){const c=(p.comps||[]).filter(x=>num(x.sqft)>0&&num(x.sold_price)>0);const pp=c.length?c.reduce((s,x)=>s+num(x.sold_price)/num(x.sqft),0)/c.length:0;
  const fromComps=pp&&num(p.sqft)?Math.round(pp*num(p.sqft)/1000)*1000:0;const sug=num(p.list_price)||fromComps;
  const dom=c.filter(x=>num(x.days_on_market)>=0&&x.days_on_market!==null&&x.days_on_market!=='');
  const own=!!num(p.list_price),ranged=!own&&c.length>=3&&!!fromComps; // a range and comp wording only with three or more comps
  return{c,pp,sug,own,ranged,lo:ranged?Math.round(sug*.97/5000)*5000:null,hi:ranged?Math.round(sug*1.03/5000)*5000:null,mx:Math.max(1,...c.map(x=>num(x.sold_price)/num(x.sqft))),avgDom:dom.length?Math.round(dom.reduce((s,x)=>s+num(x.days_on_market),0)/dom.length):null,fromComps}}

/* view model consumed by the deck and marketing renderers */
const curPres=()=>S.presentations.find(p=>p.id===S.ui.pres)||S.presentations[0]||null;
const PHOTOURL={};
const gal=()=>{const p=curPres();if(!p)return[];const order=(p.photo_order||[]).filter(id=>p.photos.some(f=>f.id===id));p.photos.forEach(f=>{if(!order.includes(f.id))order.push(f.id)});return order.map(id=>PHOTOURL[id]).filter(Boolean)};
async function loadPhotoURLs(p){if(!p)return;await Promise.all(p.photos.map(async f=>{if(!PHOTOURL[f.id])PHOTOURL[f.id]=await fileURL('media',f.storage_path)}))}
const BRAND={headshot:null,logo:null};
async function loadBrand(){BRAND.headshot=await fileURL('media',S.profile.headshot_path);BRAND.logo=await fileURL('media',S.profile.logo_path)}
function PV(){const p=curPres()||newPresentation(),pr=S.profile,st=pr.stats||{},nd=pr.net_defaults||{};
  return{addr:p.address||'Your listing address',city:p.city,client:p.client_name||'the homeowners',beds:p.beds??'—',baths:p.baths??'—',sqft:p.sqft||0,year:p.year_built||'—',lot:p.lot,
    hl:p.highlights,desc:p.description,comps:p.comps,payoff:+p.payoff||0,comm:nd.comm??5.5,cc:nd.cc??1.5,accent:pr.accent||'#e8492c',phone:pr.phone,bio:pr.bio,
    sold:st.sold??'—',dom:st.dom??'—',ratio:st.ratio??'—',headshot:BRAND.headshot,logo:BRAND.logo,_p:p}}
function UV(){const pr=S.profile;return{name:pr.full_name||'Your name',brok:pr.brokerage||'',email:S.user.email}}
const calc=()=>pricing(curPres()||newPresentation());
