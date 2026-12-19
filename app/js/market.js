/* ShahiTop marketing kit */
/* ================= MARKETING KIT ================= */
const IMGEL=new Map();
const imgEl=src=>{if(!src)return Promise.resolve(null);if(IMGEL.has(src))return IMGEL.get(src);const p=new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src});IMGEL.set(src,p);return p};
const fontsReady=async()=>{try{await Promise.all([document.fonts.load('800 80px Archivo'),document.fonts.load('600 40px Inter'),document.fonts.load('400 40px Inter')])}catch(_){}};
function cover(ctx,img,x,y,w,h,zoom=1,px=.5,py=.5){if(!img){return}const r=Math.max(w/img.width,h/img.height)*zoom,iw=img.width*r,ih=img.height*r;ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(img,x+(w-iw)*px,y+(h-ih)*py,iw,ih);ctx.restore()}
function wrap(ctx,text,maxW){const words=String(text||'').split(/\s+/),lines=[];let line='';words.forEach(w=>{const t=line?line+' '+w:w;if(ctx.measureText(t).width>maxW&&line){lines.push(line);line=w}else line=t});if(line)lines.push(line);return lines}
function rrect(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
const facts=p=>`${p.beds} bd · ${p.baths} ba · ${Number(p.sqft||0).toLocaleString('en-US')} sq ft`;
const cityShort=p=>String(p.city||'').split(',')[0];
const hlList=p=>String(p.hl||'').split('\n').map(x=>x.trim()).filter(Boolean);
function genDesc(v){
  const p=PV(),u=UV(),h=hlList(p).map(x=>x.charAt(0).toLowerCase()+x.slice(1));
  const hs=h.length>1?h.slice(0,-1).join(', ')+' and '+h[h.length-1]:h[0]||'';
  const call=`Call ${u.name}${p.phone?' at '+p.phone:''} to schedule a private showing.`;
  const T=[
    `Welcome to ${p.addr}, a ${p.beds}-bedroom, ${p.baths}-bath home with ${Number(p.sqft||0).toLocaleString('en-US')} square feet in ${cityShort(p)}. ${hs?'Highlights include '+hs+'. ':''}Built in ${p.year}${p.lot?' on a '+p.lot+' lot':''}, it is ready for its next owners. ${call}`,
    `Light, space and an easy layout define ${p.addr}. With ${p.beds} bedrooms, ${p.baths} baths and ${Number(p.sqft||0).toLocaleString('en-US')} square feet, this ${p.year} home in ${cityShort(p)} has room to live and grow. ${hs?'You will love the '+hs+'. ':''}${call}`,
    `${p.addr} is now available. This ${p.beds} bed, ${p.baths} bath home offers ${Number(p.sqft||0).toLocaleString('en-US')} square feet${p.lot?' on a '+p.lot+' lot':''} in ${cityShort(p)}. ${hs?'Standout features: '+hs+'. ':''}Homes like this move quickly. ${call}`];
  return T[v%T.length];
}
async function claudeDesc(){return null}
const POSTS=[{k:'just',l:'Just listed',w:1080,h:1080},{k:'story',l:'Just listed · story',w:1080,h:1920},{k:'open',l:'Open house',w:1080,h:1080},{k:'sold',l:'Sold',w:1080,h:1080}];
async function drawPost(cv,kind){
  const p=PV(),u=UV(),G=gal(),ctx=cv.getContext('2d'),W=cv.width,H=cv.height,ac=p.accent||'#cf3519';
  const img=await imgEl(G[kind==='open'?(G[1]?1:0):kind==='sold'?(G[2]?2:0):0]);
  ctx.fillStyle='#141416';ctx.fillRect(0,0,W,H);
  if(img)cover(ctx,img,0,0,W,H);else{const g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,ac);g.addColorStop(1,'#141416');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)}
  const sh=ctx.createLinearGradient(0,H*.35,0,H);sh.addColorStop(0,'rgba(10,10,12,0)');sh.addColorStop(1,'rgba(10,10,12,.92)');ctx.fillStyle=sh;ctx.fillRect(0,0,W,H);
  const M=72,label=kind==='open'?'Open house':kind==='sold'?'Sold':'Just listed';
  ctx.font='800 46px Archivo, sans-serif';const lw=ctx.measureText(label).width+56;rrect(ctx,M,M,lw,84,42);ctx.fillStyle=ac;ctx.fill();ctx.fillStyle='#fff';ctx.textBaseline='middle';ctx.fillText(label,M+28,M+44);
  const logo=await imgEl(p.logo);if(logo){const lh=90,lw2=Math.min(260,logo.width*lh/logo.height);rrect(ctx,W-M-lw2-24,M-3,lw2+24,lh+18,16);ctx.fillStyle='rgba(255,255,255,.92)';ctx.fill();ctx.drawImage(logo,W-M-lw2-12,M+6,lw2,lh)}
  ctx.textBaseline='alphabetic';let y=H-M-120;
  ctx.fillStyle='rgba(255,255,255,.85)';ctx.font='600 34px Inter, sans-serif';ctx.fillText(`${u.name}${p.phone?'  ·  '+p.phone:''}`,M,H-M);
  ctx.font='400 28px Inter, sans-serif';ctx.fillStyle='rgba(255,255,255,.65)';ctx.fillText(u.brok||'',M,H-M+0-44);
  y=H-M-110;
  if(kind==='open'){const d=$('#mkOhDate').value?new Date($('#mkOhDate').value+'T12:00'):addD(today,7);ctx.font='800 50px Archivo, sans-serif';ctx.fillStyle=ac;ctx.fillText(d.toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'})+'  ·  '+($('#mkOhTime').value||''),M,y);y-=70}
  else if(kind!=='sold'){ctx.font='800 64px Archivo, sans-serif';ctx.fillStyle='#fff';ctx.fillText($('#mkPrice').value||money(calc().sug),M,y);y-=80}
  ctx.font='600 36px Inter, sans-serif';ctx.fillStyle='rgba(255,255,255,.9)';ctx.fillText(facts(p)+'  ·  '+cityShort(p),M,y);y-=40;
  ctx.font=`800 ${kind==='story'?108:96}px Archivo, sans-serif`;ctx.fillStyle='#fff';const lines=wrap(ctx,p.addr,W-M*2).slice(0,2);
  for(let i=lines.length-1;i>=0;i--){y-=kind==='story'?100:90;ctx.fillText(lines[i],M,y+60)}
}
function buildPosts(){if($('#mkPosts').children.length)return;$('#mkPosts').innerHTML=POSTS.map(x=>`<div class="post"><canvas width="${x.w}" height="${x.h}" data-post="${x.k}" aria-label="${x.l} preview"></canvas><button type="button" data-postdl="${x.k}">${x.l} PNG</button></div>`).join('')}
async function drawFlyer(cv){
  const p=PV(),u=UV(),G=gal(),ctx=cv.getContext('2d'),s=cv.width/1275,ac=p.accent||'#cf3519';ctx.setTransform(s,0,0,s,0,0);
  ctx.fillStyle='#fff';ctx.fillRect(0,0,1275,1650);
  const hero=await imgEl(G[0]);if(hero)cover(ctx,hero,0,0,1275,640);else{ctx.fillStyle=ac;ctx.fillRect(0,0,1275,640)}
  rrect(ctx,60,60,250,64,32);ctx.fillStyle=ac;ctx.fill();ctx.fillStyle='#fff';ctx.font='800 32px Archivo, sans-serif';ctx.textBaseline='middle';ctx.fillText('For sale',92,93);ctx.textBaseline='alphabetic';
  {const ims=(await Promise.all(G.slice(1,4).map(imgEl))).filter(Boolean);const n=ims.length,gw=n?(1155-(n-1)*20)/n:0;ims.forEach((im,i)=>cover(ctx,im,60+i*(gw+20),665,gw,210))}
  ctx.fillStyle=ac;ctx.font='800 76px Archivo, sans-serif';ctx.fillText($('#mkPrice').value||money(calc().sug),60,975);
  ctx.fillStyle='#17171a';ctx.font='800 50px Archivo, sans-serif';ctx.fillText(p.addr,60,1040);
  ctx.fillStyle='#5f5c57';ctx.font='400 28px Inter, sans-serif';ctx.fillText(p.city+'   ·   '+facts(p)+(p.year?'   ·   Built '+p.year:''),60,1088);
  ctx.fillStyle='#17171a';ctx.font='400 25px Inter, sans-serif';const desc=wrap(ctx,$('#mkDesc').value||genDesc(0),620).slice(0,9);desc.forEach((l,i)=>ctx.fillText(l,60,1150+i*36));
  const hl=hlList(p).slice(0,6);ctx.font='800 30px Archivo, sans-serif';ctx.fillText('Highlights',720,1150-4);ctx.font='400 25px Inter, sans-serif';
  hl.forEach((h,i)=>{ctx.fillStyle=ac;ctx.beginPath();ctx.arc(732,1188+i*46-8,7,0,7);ctx.fill();ctx.fillStyle='#17171a';ctx.fillText(wrap(ctx,h,470)[0],752,1188+i*46)});
  ctx.fillStyle='#17171a';ctx.fillRect(0,1480,1275,170);
  const hs=await imgEl(p.headshot);if(hs){ctx.save();ctx.beginPath();ctx.arc(130,1565,58,0,7);ctx.clip();cover(ctx,hs,72,1507,116,116);ctx.restore()}else{ctx.fillStyle=ac;ctx.beginPath();ctx.arc(130,1565,58,0,7);ctx.fill();ctx.fillStyle='#fff';ctx.font='800 40px Archivo, sans-serif';ctx.textAlign='center';ctx.fillText(initials(u.name),130,1580);ctx.textAlign='left'}
  ctx.fillStyle='#fff';ctx.font='800 36px Archivo, sans-serif';ctx.fillText(u.name,215,1553);ctx.font='400 26px Inter, sans-serif';ctx.fillStyle='rgba(255,255,255,.75)';ctx.fillText([u.brok,p.phone,u.email].filter(Boolean).join('   ·   '),215,1598);
  const lg=await imgEl(p.logo);if(lg){const lh=90,lw=Math.min(260,lg.width*lh/lg.height);ctx.fillStyle='#fff';rrect(ctx,1275-60-lw-24,1520,lw+24,lh+16,12);ctx.fill();ctx.drawImage(lg,1275-60-lw-12,1528,lw,lh)}
  ctx.setTransform(1,0,0,1,0,0);
}
/* The downloaded website carries its photos inside the file, so they show on any computer */
const asDataURL=u=>fetch(u).then(r=>r.blob()).then(b=>new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(fr.result);fr.onerror=no;fr.readAsDataURL(b)}));
function siteHTML(G0){
  const p=PV(),u=UV(),G=G0||gal(),ac=p.accent||'#cf3519',price=$('#mkPrice').value||money(calc().sug),desc=$('#mkDesc').value||genDesc(0);
  const ph=G.map((g,i)=>`<img src="${esc(g)}" alt="${esc(p.addr)} photo ${i+1}" loading="lazy">`).join('');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(p.addr)}</title>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@800&family=Inter:wght@400;600&display=swap" rel="stylesheet">
<style>*{box-sizing:border-box}body{margin:0;font:17px/1.6 Inter,system-ui,sans-serif;color:#17171a;background:#fff}
.hero{position:relative;min-height:78vh;background:#141416 center/cover;display:flex;align-items:flex-end;color:#fff}
.hero:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 30%,rgba(0,0,0,.8))}
.in{position:relative;z-index:1;width:min(1100px,100%);margin:0 auto;padding:40px 20px}
.tag{display:inline-block;background:${ac};padding:6px 16px;border-radius:999px;font-weight:600}
h1{font:800 clamp(40px,7vw,84px)/1 Archivo,sans-serif;margin:16px 0 8px;letter-spacing:-.02em}
.price{font:800 clamp(28px,4vw,44px) Archivo,sans-serif}
.wrap{width:min(1100px,100%);margin:0 auto;padding:48px 20px}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:0 0 32px}
.facts div{background:#f5f2ed;border-radius:14px;padding:16px}.facts b{display:block;font:800 30px Archivo,sans-serif}
.gal{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;margin-top:32px}.gal img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:12px}
ul{padding-left:20px}.cta{background:#17171a;color:#fff}.cta a{display:inline-block;margin:8px 10px 0 0;background:${ac};color:#fff;text-decoration:none;font-weight:600;padding:14px 22px;border-radius:999px}
</style></head><body>
<section class="hero" style="background-image:url('${esc(G[0]||'')}')"><div class="in"><span class="tag">For sale</span><h1>${esc(p.addr)}</h1><p style="margin:0;font-size:20px">${esc(p.city)}</p><p class="price">${esc(price)}</p></div></section>
<section class="wrap"><div class="facts"><div><b>${esc(p.beds)}</b>Bedrooms</div><div><b>${esc(p.baths)}</b>Bathrooms</div><div><b>${esc(Number(p.sqft||0).toLocaleString('en-US'))}</b>Square feet</div><div><b>${esc(p.year)}</b>Year built</div><div><b>${esc(p.lot||'—')}</b>Lot</div></div>
<p style="font-size:19px;max-width:46em">${esc(desc)}</p>${hlList(p).length?`<h2 style="font:800 28px Archivo,sans-serif">Highlights</h2><ul>${hlList(p).map(h=>`<li>${esc(h)}</li>`).join('')}</ul>`:''}<div class="gal">${ph}</div></section>
<section class="cta"><div class="wrap"><h2 style="font:800 36px Archivo,sans-serif;margin:0">Schedule a private showing</h2><p style="margin:6px 0 0">${esc(u.name)}${u.brok?' · '+esc(u.brok):''}</p>
${p.phone?`<a href="tel:${esc(String(p.phone).replace(/[^\d+]/g,''))}">Call ${esc(p.phone)}</a>`:''}<a href="mailto:${esc(u.email)}?subject=${encodeURIComponent('Showing request: '+p.addr)}">Email ${esc(u.email)}</a></div></section>
</body></html>`;
}
async function renderMarket(){
  if(!S)return;PLAN=null;buildPosts();await fontsReady();
  // the price and open-house fields belong to one property: reset them when the selected property changes
  const pid=String(curPres()&&curPres().id);if($('#mkPrice').dataset.pres!==pid){$('#mkPrice').value='';$('#mkOhDate').value='';$('#mkPrice').dataset.pres=pid}
  if(!$('#mkPrice').value&&calc().sug)$('#mkPrice').value=money(calc().sug);
  if(!$('#mkDesc').value||$('#mkDesc').dataset.pres!==String(curPres()&&curPres().id)){$('#mkDesc').value=(curPres()&&curPres().description)||genDesc(0);$('#mkDesc').dataset.pres=String(curPres()&&curPres().id)}
  if(!$('#mkOhDate').value)$('#mkOhDate').value=iso(addD(today,(6-today.getDay()+7)%7||7));
  $('#mkMissing').textContent=gal().length?gal().length+' photos · '+PV().addr:'No house photos yet. Add them to the presentation for the best results.';
  for(const cv of document.querySelectorAll('[data-post]'))await drawPost(cv,cv.dataset.post);
  await drawFlyer($('#mkFlyerPrev'));
  const rc=$('#mkReelPrev'),rx=rc.getContext('2d');await reelFrame(rx,270,480,0);
}
/* reel */
async function reelPlan(){const p=PV(),G=gal();const imgs=(await Promise.all(G.slice(0,10).map(imgEl))).filter(Boolean);const hl=hlList(p);
  const segs=[];if(!imgs.length)return segs;segs.push({t:'intro',img:imgs[0],d:3});imgs.forEach((im,i)=>segs.push({t:'photo',img:im,d:3,cap:i===0?facts(p):hl[(i-1)%Math.max(1,hl.length)]||''}));segs.push({t:'outro',img:imgs[imgs.length-1],d:3.5});return segs}
let PLAN=null;
async function reelFrame(ctx,W,H,t){
  const p=PV(),u=UV(),ac=p.accent||'#cf3519';if(!PLAN||!PLAN.length)PLAN=await reelPlan();ctx.fillStyle='#141416';ctx.fillRect(0,0,W,H);
  if(!PLAN.length){ctx.fillStyle='#fff';ctx.font=`600 ${W*.05}px Inter, sans-serif`;ctx.fillText('Add photos first',W*.08,H/2);return}
  let acc=0,i=0;while(i<PLAN.length-1&&t>=acc+PLAN[i].d){acc+=PLAN[i].d;i++}const sg=PLAN[i],lt=Math.min(1,(t-acc)/sg.d),k=W/1080;
  cover(ctx,sg.img,0,0,W,H,1.04+lt*.1,.5+(i%2?-.04:.04)*lt,.5);
  const fade=Math.min(1,(t-acc)/.4);if(fade<1&&i>0){ctx.fillStyle=`rgba(20,20,22,${1-fade})`;ctx.fillRect(0,0,W,H)}
  const g=ctx.createLinearGradient(0,H*.45,0,H);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.85)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#fff';ctx.textBaseline='alphabetic';
  if(sg.t==='intro'){ctx.font=`800 ${44*k}px Archivo, sans-serif`;const lw=ctx.measureText('Just listed').width+50*k;rrect(ctx,70*k,H-600*k,lw,76*k,38*k);ctx.fillStyle=ac;ctx.fill();ctx.fillStyle='#fff';ctx.fillText('Just listed',95*k,H-548*k);
    ctx.font=`800 ${100*k}px Archivo, sans-serif`;wrap(ctx,p.addr,W-140*k).slice(0,2).forEach((l,j)=>ctx.fillText(l,70*k,H-400*k+j*105*k));ctx.font=`800 ${70*k}px Archivo, sans-serif`;ctx.fillText($('#mkPrice').value||money(calc().sug),70*k,H-150*k)}
  else if(sg.t==='photo'){if(sg.cap){ctx.font=`800 ${64*k}px Archivo, sans-serif`;wrap(ctx,sg.cap,W-140*k).slice(0,3).forEach((l,j,a)=>ctx.fillText(l,70*k,H-170*k-(a.length-1-j)*74*k))}}
  else{ctx.fillStyle='rgba(20,20,22,.6)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#fff';ctx.font=`800 ${86*k}px Archivo, sans-serif`;ctx.fillText('Book a showing',70*k,H/2-40*k);ctx.font=`600 ${48*k}px Inter, sans-serif`;ctx.fillText(u.name,70*k,H/2+50*k);ctx.font=`400 ${42*k}px Inter, sans-serif`;ctx.fillText([p.phone,u.brok].filter(Boolean).join(' · '),70*k,H/2+120*k)}
}
async function makeReel(){
  const note=$('#mkReelNote'),b=$('#mkReel');if(b.disabled)return;PLAN=await reelPlan();if(!PLAN.length){note.textContent='Add house photos first.';return}
  if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream){note.textContent='This browser cannot record video. Try Chrome.';return}
  const R=await allowExport(curPres(),'reel');if(!R)return;b.disabled=true;await fontsReady();
  const cv=document.createElement('canvas');cv.width=1080;cv.height=1920;const ctx=cv.getContext('2d'),pv=$('#mkReelPrev').getContext('2d');
  const type=['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'video/webm';
  const rec=new MediaRecorder(cv.captureStream(30),{mimeType:type,videoBitsPerSecond:8e6}),chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  const total=PLAN.reduce((s,x)=>s+x.d,0);await reelFrame(ctx,1080,1920,0);rec.start(250);const t0=performance.now();
  await new Promise(done=>{const tick=async()=>{const t=(performance.now()-t0)/1000;if(t>=total){done();return}await reelFrame(ctx,1080,1920,t);pv.drawImage(cv,0,0,270,480);note.textContent='Recording '+Math.ceil(total-t)+' s… keep this tab open';requestAnimationFrame(tick)};tick()});
  await new Promise(r=>{rec.onstop=r;rec.stop()});const ext=type.includes('mp4')?'mp4':'webm';
  dl(new Blob(chunks,{type:type.split(';')[0]}),'Reel - '+safeName(PV().addr)+'.'+ext);confirmExport(R);logAct('Reel video · '+PV().addr);note.textContent='Downloaded ('+ext.toUpperCase()+').'+(ext==='webm'?' Convert to MP4 for Instagram if needed.':'');b.disabled=false;
}
/* events */
document.addEventListener('click',async e=>{if(!S)return;const b=e.target.closest('[data-postdl]');if(!b)return;const R=await allowExport(curPres(),'post');if(!R)return;
  const k=b.dataset.postdl,x=POSTS.find(p=>p.k===k),cv=document.createElement('canvas');cv.width=x.w;cv.height=x.h;await fontsReady();await drawPost(cv,k);cv.toBlob(bl=>{if(!bl){releaseExport(R);toast('The image could not be made.','err');return}confirmExport(R);dl(bl,x.l.replace(/\W+/g,'-')+' - '+safeName(PV().addr)+'.png');logAct('Social post · '+PV().addr)},'image/png')});
$('#mkRegen').addEventListener('click',async()=>{const b=$('#mkRegen');b.disabled=true;b.textContent='Writing…';const c=await claudeDesc();MK.v=(MK.v||0)+1;$('#mkDesc').value=c||genDesc(MK.v);{const p=curPres();if(p){p.description=$('#mkDesc').value;save()}}b.disabled=false;b.textContent='Write another version';drawFlyer($('#mkFlyerPrev'))});
const MK={v:0};
$('#mkDesc').addEventListener('input',()=>{const p=curPres();if(p){p.description=$('#mkDesc').value;save()}});
$('#mkCopyDesc').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#mkDesc').value);toast('Description copied')}catch(_){$('#mkDesc').select();toast('Select all and copy')}});
['mkOhDate','mkOhTime','mkPrice'].forEach(id=>$('#'+id).addEventListener('input',()=>{clearTimeout(MK.h);MK.h=setTimeout(renderMarket,300)}));
$('#mkFlyer').addEventListener('click',async()=>{const R=await allowExport(curPres(),'flyer');if(!R)return;const b=$('#mkFlyer'),old=b.textContent;b.disabled=true;b.textContent='Preparing…';
  try{await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');await fontsReady();const cv=document.createElement('canvas');cv.width=2550;cv.height=3300;await drawFlyer(cv);
    const {jsPDF}=window.jspdf,pdf=new jsPDF({unit:'pt',format:'letter',compress:true});pdf.addImage(cv.toDataURL('image/jpeg',.9),'JPEG',0,0,612,792);pdf.save('Flyer - '+safeName(PV().addr)+'.pdf');confirmExport(R);logAct('Flyer · '+PV().addr)}
  catch(err){toast((err&&err.message)||'The flyer could not be made')}finally{b.disabled=false;b.textContent=old}});
$('#mkSite').addEventListener('click',async()=>{const r=await allowExport(curPres(),'website');if(!r)return;let G;try{G=await Promise.all(gal().map(asDataURL))}catch(_){await releaseExport(r);toast('The photos could not be added to the website file. Nothing was downloaded.','err');return}
  dl(new Blob([siteHTML(G)],{type:'text/html'}),safeName(PV().addr)+' - website.html');await confirmExport(r);logAct('Property website · '+PV().addr);toast('Website downloaded')});
$('#mkReel').addEventListener('click',()=>{makeReel().catch(()=>{$('#mkReelNote').textContent='The video could not be recorded.';$('#mkReel').disabled=false})});

