/* ShahiTop domain logic: deadlines, tasks, presentations view model */
const HOL=['2026-11-26','2026-12-25','2027-01-01','2027-01-18','2027-02-15','2027-05-31','2027-06-18','2027-07-05','2027-09-06','2027-10-11','2027-11-11','2027-11-25','2027-12-24','2028-01-01','2028-01-17','2028-02-21','2028-05-29','2028-06-19','2028-07-04','2028-09-04','2028-11-23','2028-12-25'];
const roll=d=>{let x=new Date(d),moved=false;while(x.getDay()===0||x.getDay()===6||HOL.includes(iso(x))){x=addD(x,1);moved=true}return{d:x,moved}};
function items(D){
  const P=stateOf(D),d0=parse(D.effective_date),L=[];
  const add=(id,name,ref,who,raw,noRoll)=>{const r=noRoll?{d:raw,moved:false}:roll(raw);L.push({id,name,ref,who,d:r.d,moved:r.moved})};
  const cl=roll(parse(D.closing_date)).d,em=+D.earnest_money?' ('+money(D.earnest_money)+')':'',fee=+D.option_fee?' ('+money(D.option_fee)+')':'';
  add('eff','Contract effective','Effective date','All parties',d0,1);
  if(P.fee&&P.feeOnEffective)add('fee',P.fee+fee+' paid to seller','Due on the effective date','Buyer',d0,1);
  const emName=(P.noteEm?'Down payment':'Earnest money')+em+(P.fee&&!P.feeOnEffective?' & '+P.fee.toLowerCase()+fee:'')+' delivered';
  if(P.emDays)add('em',emName,'Within '+P.emDays+(P.emBiz?' business':'')+' days','Buyer',P.emBiz?addBiz(d0,P.emDays):addD(d0,P.emDays));
  else add('em',emName,P.noteEm||'With the signed contract','Buyer',d0,1);
  (P.extra||[]).forEach(e=>{if(e[5]==='addl'&&!(D.extraction&&D.extraction.additionalDeposit))return;add(e[0],e[1],e[2],e[3],e[4](d0))});
  if(+D.option_days>0)add('opt',P.inspEnd,D.option_days+(P.inspBiz?' business':'')+' days','Buyer’s agent',P.inspBiz?addBiz(d0,+D.option_days):addD(d0,+D.option_days));
  if(P.survey)add('srv','Survey delivered to buyer',D.survey_days+' days','Seller',addD(d0,D.survey_days));
  if(P.title){const tc=roll(addD(d0,20)).d;add('tc','Title commitment delivered','20 days','Title company',addD(d0,20));add('obj','Title objections due','5 days after commitment','Buyer’s agent',addD(tc,5))}
  if(P.titleBeforeClose)add('tc','Title evidence delivered',P.titleBeforeClose+' days before closing','Seller',addD(cl,-P.titleBeforeClose));
  if(P.finBeforeClose)add('fin',P.finLabel,P.finBeforeClose+' days before closing','Lender',addD(cl,-P.finBeforeClose),1);
  else if(+D.financing_days>0){if(D.state!=='CA')add('apr','Appraisal back (target)','4 days before loan deadline','Lender',addD(d0,Math.max(1,D.financing_days-4)));add('fin',P.finLabel,'Financing · '+D.financing_days+' days','Lender',addD(d0,D.financing_days))}
  if(!P.title&&!P.titleBeforeClose)add('tc','Title report reviewed','10 days before closing','Title / escrow',addD(cl,-10));
  add('walk',P.walkLabel||'Final walkthrough',P.walkDays?P.walkDays+' days before closing':'Day before closing','Buyer’s agent',addD(cl,-(P.walkDays||1)),1);
  add('cls',D.state==='CA'||D.state==='AZ'?'Close of escrow':D.state==='NC'||D.state==='PA'?'Settlement':'Closing & funding','Closing date','Title / escrow',cl,1);
  return L.sort((a,b)=>a.d-b.d);
}
const st=(D,i)=>D.steps_done.includes(i.id)?'done':days(i.d)<0?'late':days(i.d)<=3?'soon':'up';
const LAB={done:'Done',late:'Overdue',soon:'Due soon',up:'Upcoming'};
const isClosed=D=>D.steps_done.includes('cls');
const TASKS=[['Under contract',['Send the executed contract to all parties','Confirm earnest money (and any option or due diligence fee) receipts','Schedule the home inspection','Send HOA and any state addenda','Buyer contacts an insurance agent']],['Inspection / due diligence',['Review the inspection report with the buyer','Negotiate the repair amendment','Decide before the inspection or due diligence period ends']],['Financing',['Loan application submitted','Appraisal ordered','Appraisal received','Final loan approval']],['Title & survey',['Review the title commitment','Review the survey','Send title objections if any']],['Closing',['Schedule the closing appointment','Confirm wiring instructions by phone','Final walkthrough','Transfer utilities','Hand over keys and remotes']],['After closing',['Ask for a review','Add to past-client follow-up']]];
const PREP=['Sign the listing agreement','Seller completes the disclosure notice','Pre-listing repairs and touch-ups','Staging consultation','Professional photos and 3D tour','Write the listing description','Coming soon post on social','Go live on the MLS','Sign and lockbox installed','Schedule the first open house'];
const LSTAT=[['preparing','Preparing'],['active','Active'],['under_contract','Under contract'],['sold','Sold'],['withdrawn','Withdrawn']];
const lstatLabel=s=>(LSTAT.find(x=>x[0]===s)||[0,s])[1];
const FIN=[['conventional','Conventional'],['cash','Cash'],['fha','FHA'],['va','VA'],['other','Other']];

function newDeal(f){
  const D=Object.assign({id:uid(),state:'TX',listing_id:null,source:'upload',address:'New deal',city:'',price:0,buyer:'',seller:'',effective_date:iso(today),option_days:7,option_fee:0,earnest_money:0,financing_days:21,survey_days:5,closing_date:iso(addD(today,30)),steps_done:['eff'],parties:{},extraction:null,source_file:null,closed_at:null,tasks:[],documents:[]},f||{});
  if(parse(D.closing_date)<parse(D.effective_date))D.closing_date=iso(addD(parse(D.effective_date),30));
  D.tasks=[];TASKS.forEach(([ph,ts])=>ts.forEach(t=>D.tasks.push({id:uid(),phase:ph,title:t,done:false})));
  return D;
}
function newListing(p){return{id:uid(),presentation_id:p?p.id:null,address:p?p.address:'New listing',city:p?p.city:'',list_price:p?Math.round(pricing(p).sug)||null:null,status:'preparing',created_at:new Date().toISOString(),tasks:PREP.map(t=>({id:uid(),title:t,done:false})),showings:[],offers:[]}}
function newPresentation(){return{id:uid(),address:'',city:'',client_name:'',beds:null,baths:null,sqft:null,year_built:null,lot:'',list_price:null,highlights:'',description:'',payoff:0,photo_order:[],comps:[],photos:[],updated_at:new Date().toISOString()}}

/* address: "2418 Cedar Elm Ln, Austin, TX 78745" → street + city line */
function splitAddress(v){const s=String(v||'').trim();const i=s.indexOf(',');return i<0?{address:s,city:''}:{address:s.slice(0,i).trim(),city:s.slice(i+1).trim()}}
const fullAddr=p=>[p.address,p.city].filter(Boolean).join(', ');

/* pricing from comps, or the agent's own list price */
function pricing(p){const c=(p.comps||[]).filter(x=>num(x.sqft)>0&&num(x.sold_price)>0);const pp=c.length?c.reduce((s,x)=>s+num(x.sold_price)/num(x.sqft),0)/c.length:0;
  const fromComps=pp&&num(p.sqft)?Math.round(pp*num(p.sqft)/1000)*1000:0;const sug=num(p.list_price)||fromComps;
  const dom=c.filter(x=>num(x.days_on_market)>=0&&x.days_on_market!==null&&x.days_on_market!=='');
  return{c,pp,sug,lo:Math.round(sug*.97/5000)*5000,hi:Math.round(sug*1.03/5000)*5000,mx:Math.max(1,...c.map(x=>num(x.sold_price)/num(x.sqft))),avgDom:dom.length?Math.round(dom.reduce((s,x)=>s+num(x.days_on_market),0)/dom.length):null,fromComps}}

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
