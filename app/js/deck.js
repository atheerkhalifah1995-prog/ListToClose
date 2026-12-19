/* ShahiTop listing presentation: slides and PDF export */
const house=`<svg viewBox="0 0 300 240" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
<circle cx="250" cy="70" r="26" fill="#ffd9cf" opacity=".5"/>
<rect x="0" y="206" width="300" height="34" fill="#a92a12"/>
<circle cx="56" cy="150" r="34" fill="#a92a12"/><circle cx="40" cy="170" r="26" fill="#b8301a"/><rect x="52" y="168" width="7" height="40" fill="#7d1f0d"/>
<rect x="104" y="120" width="140" height="88" fill="#fff"/><rect x="104" y="120" width="140" height="10" fill="#f1ece4"/>
<path d="M92 124 L174 64 L256 124 Z" fill="#17171a"/><path d="M174 64 L256 124 L238 124 L174 78 Z" fill="#33302c"/>
<rect x="160" y="158" width="28" height="50" rx="2" fill="#cf3519"/><circle cx="182" cy="184" r="2" fill="#fff"/>
<rect x="118" y="142" width="28" height="24" rx="2" fill="#ffe8c7"/><rect x="202" y="142" width="28" height="24" rx="2" fill="#ffe8c7"/>
<rect x="131" y="142" width="2" height="24" fill="#f1ece4"/><rect x="215" y="142" width="2" height="24" fill="#f1ece4"/>
<rect x="262" y="150" width="5" height="58" fill="#fff"/><rect x="262" y="154" width="30" height="4" fill="#fff"/><rect x="266" y="162" width="28" height="18" rx="2" fill="#fff"/>
<text x="280" y="175" text-anchor="middle" font-family="Archivo,sans-serif" font-weight="800" font-size="9" fill="#cf3519">SOLD</text></svg>`;
let SL=['Cover','About','Home','Market','Price','Marketing','Timeline','Net sheet','Next'];
const tourSets=()=>{const t=gal().slice(1);return t.length?[t.slice(0,5)].concat(t.length>5?[t.slice(5,11)]:[]):[]};
const slideLabels=()=>{const n=tourSets().length;return ['Cover','About','Home'].concat(n>1?['Photos','Photos 2']:n?['Photos']:[],['Market','Price','Marketing','Timeline','Net sheet','Next'])};
const ICON={cam:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',meg:'<path d="M4 10v4h3l7 4V6L7 10z"/><path d="M17 9a4 4 0 0 1 0 6"/>',web:'<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16"/>',door:'<path d="M6 20V4h12v16M3 20h18"/><circle cx="14.5" cy="12" r="1"/>',tgt:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',rep:'<path d="M5 20V10M10 20V5M15 20v-7M20 20V8"/>'};
const ic=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
const bg=u=>u?` style="background-image:url('${esc(u)}')"`:'';
function slidesHTML(){
  const p=PV(),u=UV(),k=calc(),N=slideLabels().length,G=gal(),cov=G[0]||null,homeImg=G[1]||G[0]||null;let idx=1;const date=new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
  const foot=()=>{idx++;return `<div class="sf"><span>${esc(p.addr)}</span><span>${esc(u.name)}${u.brok?' · '+esc(u.brok):''}</span><span>${idx} / ${N}</span></div>`};
  const galSlide=(list,j)=>`<div class="sl"><div class="pad"><p class="lb">Photo tour</p><h3>${j?'More of '+esc(p.addr):'Inside '+esc(p.addr)}</h3></div><div class="gal g${list.length}">${list.map(s=>`<div${bg(s)}></div>`).join('')}</div>${foot()}</div>`;
  const hs=(cls='hs')=>`<span class="${cls}"${bg(p.headshot)}>${p.headshot?'':esc(initials(u.name))}</span>`;
  const logo=p.logo?`<img class="lg" src="${esc(p.logo)}" alt="">`:'';
  const hl=String(p.hl||'').split('\n').map(x=>x.trim()).filter(Boolean).slice(0,6);
  const net=k.sug,comm=net*(+p.comm||0)/100,cc=net*(+p.cc||0)/100,po=+p.payoff||0,proceeds=net-comm-cc-po;
  const fact=(v,l)=>`<div><b>${esc(v)}</b><span>${l}</span></div>`;
  return `
<div class="sl cv dk"><div class="ph"${cov?bg(cov):' style="background:linear-gradient(135deg,var(--ac),#141416 70%)"'}></div>${cov?'':`<div class="ill">${house}</div>`}<div class="sh"></div>
 <div class="ct"><p style="font-size:calc(var(--u)*1.3);opacity:.8">Listing presentation · ${esc(date)}</p>${logo?`<div style="margin-top:calc(var(--u)*1.6)">${logo}</div>`:''}
 <p class="ttl">${esc(p.addr)}</p><div class="rl"></div><p style="font-size:calc(var(--u)*1.8)">${esc(p.city)}</p><p style="font-size:calc(var(--u)*1.35);opacity:.8;margin-top:calc(var(--u)*.6)">Prepared for ${esc(p.client)}</p>
 <div class="ag">${hs()}<div><b style="font:800 calc(var(--u)*1.8)/1.2 Archivo,system-ui;display:block">${esc(u.name)}</b><span style="font-size:calc(var(--u)*1.3);opacity:.8">${esc(u.brok)}${p.phone?' · '+esc(p.phone):''}</span></div></div></div></div>

<div class="sl"><div class="two"><div class="lf"${bg(p.headshot)}>${p.headshot?'':`<span class="bigini">${esc(initials(u.name))}</span>`}</div><div class="rt2">
 <p class="lb">Your agent</p><h3>Meet ${esc(u.name)}</h3><p style="font-size:calc(var(--u)*1.6);max-width:36em;color:#3d3a35">${esc(p.bio)}</p>
 <div class="stt"><div><b>${esc(p.sold)}</b><span>homes sold, last 12 months</span></div><div><b>${esc(p.dom)}</b><span>average days on market</span></div><div><b>${esc(p.ratio)}%</b><span>of list price, on average</span></div></div></div></div>${foot()}</div>

<div class="sl">${homeImg?`<div class="two"><div class="lf"${bg(homeImg)}></div><div class="rt2">`:'<div class="pad">'}
 <p class="lb">The home</p><h3>${esc(p.addr)}</h3>
 <div class="facts">${fact(p.beds,'bedrooms')}${fact(p.baths,'bathrooms')}${fact(Number(p.sqft||0).toLocaleString('en-US'),'square feet')}${fact(p.year,'year built')}${fact(p.lot||'—','lot size')}${fact(k.pp?money(k.pp):'—','area $ / sq ft')}</div>
 ${hl.length?`<ul class="hl">${hl.map(h=>`<li>${esc(h)}</li>`).join('')}</ul>`:''}${homeImg?'</div></div>':'</div>'}${foot()}</div>
${tourSets().map((s,j)=>galSlide(s,j)).join('')}
<div class="sl"><div class="pad"><p class="lb">Market snapshot</p><h3>What homes like yours sold for</h3>
 <table class="tb"><thead><tr><th>Recently sold</th><th class="n">Sq ft</th><th class="n">Sold price</th><th class="n">$ / sq ft</th><th class="n">Days on market</th></tr></thead><tbody>
 ${k.c.map(x=>`<tr><td>${esc(x.address)}</td><td class="n">${Number(x.sqft||0).toLocaleString('en-US')}</td><td class="n">${money(x.sold_price)}</td><td class="n">${money(num(x.sold_price)/num(x.sqft))}</td><td class="n">${x.days_on_market!=null&&x.days_on_market!==''?esc(x.days_on_market):'—'}</td></tr>`).join('')}
 <tr class="avg"><td>Average of ${k.c.length} sales</td><td class="n"></td><td class="n">${k.c.length?money(k.c.reduce((s,x)=>s+num(x.sold_price),0)/k.c.length):'—'}</td><td class="n">${money(k.pp)}</td><td class="n">${k.avgDom??'—'}</td></tr></tbody></table></div>${foot()}</div>

<div class="sl"><div class="pad"><p class="lb">Pricing strategy</p><h3>Where we list ${esc(p.addr)}</h3>
 <div class="prc"><div><p class="mu">Suggested list price</p><p class="p">${money(k.sug)}</p><p style="font-size:calc(var(--u)*1.45)">${k.ranged?`${money(k.pp)} per sq ft, the average of ${k.c.length} sales you entered, applied to ${Number(p.sqft||0).toLocaleString('en-US')} sq ft. The range allows for condition and timing.`:k.own?'The list price your agent recommends.':'Add at least three comparable sales to see a suggested range.'}</p></div>
 <div>${k.ranged?`<div class="rg"><i style="left:8%"></i><i style="left:50%;border-color:var(--ac)"></i><i style="left:92%"></i>
  <span class="tp" style="left:8%"><b>${money(k.lo)}</b><br>low</span><span class="tp" style="left:50%"><b style="color:var(--ac)">${money(k.sug)}</b><br>list</span><span class="tp" style="left:92%"><b>${money(k.hi)}</b><br>high</span></div>`:''}
  <div class="bars">${k.c.map(x=>`<div class="r2"><span>${esc(x.address)}</span><span class="tk"><i style="width:${(num(x.sold_price)/num(x.sqft)/k.mx*100).toFixed(1)}%"></i></span><em>${money(num(x.sold_price)/num(x.sqft))}</em></div>`).join('')}
  <div class="r2 me"><span><b>${esc(p.addr)}</b></span><span class="tk"><i style="width:${(k.pp/k.mx*100).toFixed(1)}%"></i></span><em style="color:var(--ac)">${money(k.pp)}</em></div></div></div></div></div>${foot()}</div>

<div class="sl"><div class="pad"><p class="lb">Marketing plan</p><h3>How we'll bring buyers to ${esc(p.addr)}</h3><div class="mk2">
 <div>${ic('cam')}<b>Professional photos & 3D tour</b><span>Shot in week one, with twilight exteriors and a floor plan.</span></div>
 <div>${ic('meg')}<b>Coming soon campaign</b><span>A week of social and email buzz before the MLS goes live.</span></div>
 <div>${ic('web')}<b>MLS & syndication</b><span>Live on Zillow, Realtor.com, Redfin and every brokerage site.</span></div>
 <div>${ic('door')}<b>Open house weekend</b><span>Saturday and Sunday of the first week, with follow-up on every visitor.</span></div>
 <div>${ic('tgt')}<b>Targeted buyer ads</b><span>Paid social aimed at buyers searching ${esc(String(p.city).split(',')[0])}.</span></div>
 <div>${ic('rep')}<b>Weekly seller report</b><span>Showings, feedback and online views, every Monday.</span></div></div></div>${foot()}</div>

<div class="sl"><div class="pad"><p class="lb">Timeline</p><h3>From signing to sold</h3><div class="tln">
 <div><small>Week 1</small><b>Prepare</b><span>Staging advice, repairs, photography</span></div>
 <div><small>Week 2</small><b>Coming soon</b><span>Social preview and agent network</span></div>
 <div class="k"><small>Week 2</small><b>Go live</b><span>MLS, open house, buyer ads</span></div>
 <div><small>Weeks 2–4</small><b>Offers</b><span>Showings, negotiation, best terms</span></div>
 <div class="k"><small>Day 0</small><b>Under contract</b><span>Every deadline tracked for you</span></div>
 <div><small>30–45 days</small><b>Closing</b><span>Keys handed over, funds wired</span></div></div></div>${foot()}</div>

<div class="sl"><div class="pad"><p class="lb">Seller net sheet</p><h3>What you could walk away with</h3><div class="net">
 <table class="tb"><tbody><tr><td>Sale price (suggested list)</td><td class="n">${money(net)}</td></tr><tr><td>Commission (${esc(p.comm)}%)</td><td class="n">− ${money(comm)}</td></tr>
 <tr><td>Title and closing costs (est. ${esc(p.cc)}%)</td><td class="n">− ${money(cc)}</td></tr><tr><td>Mortgage payoff</td><td class="n">− ${money(po)}</td></tr></tbody></table>
 <div class="tot"><p style="opacity:.75">Estimated net proceeds</p><b>${money(proceeds)}</b><p style="font-size:calc(var(--u)*1.15);opacity:.7">An estimate for discussion. Final figures come from the title company's settlement statement.</p></div></div></div>${foot()}</div>

<div class="sl"><div class="pad" style="display:flex;flex-direction:column"><p class="lb">Next steps</p><h3>Let's get ${esc(p.addr)} sold</h3><div class="nx">
 <div><span>Today</span><b>Sign the listing agreement</b><span>We agree on price, terms and launch date.</span></div>
 <div><span>This week</span><b>Prepare and photograph</b><span>I coordinate staging, repairs and the photo shoot.</span></div>
 <div><span>Next week</span><b>Go live</b><span>Coming soon, then MLS, open house and ads.</span></div></div>
 <div class="ctc">${hs()}<div style="flex:1"><b>${esc(u.name)}</b><span class="mu">${esc(u.brok)}</span><p style="margin-top:calc(var(--u)*.4)">${p.phone?esc(p.phone)+' · ':''}${esc(u.email)}</p></div>${logo}</div></div>${foot()}</div>`;
}

async function waitImgs(root){await Promise.all([...root.querySelectorAll('img')].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r})));if(document.fonts&&document.fonts.ready)await document.fonts.ready}
async function exportPDF(){
  const b=$('#pdfBtn'),note=$('#pdfNote');if(b.disabled)return;const p=PV();
  if(!S.profile.full_name){openProfileQuick(exportPDF);return}
  b.disabled=true;const old=b.textContent;let stage=null,R=null;
  try{
    b.textContent='Checking…';R=await allowExport(p._p,'presentation_pdf');if(!R)return;
    b.textContent='Preparing…';
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    stage=document.createElement('div');stage.id='xstage';stage.style.setProperty('--ac',p.accent);stage.innerHTML=slidesHTML();document.body.appendChild(stage);
    await waitImgs(stage);
    const {jsPDF}=window.jspdf;const pdf=new jsPDF({orientation:'landscape',unit:'px',format:[1600,900],hotfixes:['px_scaling'],compress:true});
    const sl=[...stage.children];
    for(let i=0;i<sl.length;i++){b.textContent='Slide '+(i+1)+' of '+sl.length+'…';
      const c=await window.html2canvas(sl[i],{scale:1.5,backgroundColor:'#ffffff',width:1600,height:900,useCORS:true,logging:false});
      if(i)pdf.addPage([1600,900],'landscape');pdf.addImage(c.toDataURL('image/jpeg',.9),'JPEG',0,0,1600,900)}
    const name='Listing Presentation - '+safeName(p.addr)+'.pdf';
    pdf.save(name);await confirmExport(R);R=null;note.textContent='Downloaded “'+name+'”.';logAct('Presentation PDF · '+p.addr);
  }catch(err){if(R)releaseExport(R);note.textContent=(err&&err.message)||'The PDF could not be made. Try again.'}
  finally{if(stage)stage.remove();b.disabled=false;b.textContent=old}
}
async function printDeck(){const p=PV();if(!S.profile.full_name){openProfileQuick(printDeck);return}const R=await allowExport(p._p,'print');if(!R)return;
  let ps=$('#printStage');if(!ps){ps=document.createElement('div');ps.id='printStage';document.body.appendChild(ps)}ps.style.setProperty('--ac',p.accent);ps.innerHTML=slidesHTML();await waitImgs(ps);window.print();confirmExport(R)}
