/* ShahiTop contract reader: PDF text + filled form fields, OCR for scans, AI reading on the server, TREC fallback in the browser */
async function readPdf(buf){
  const lib=window.pdfjsLib;if(!lib)throw{message:'The PDF reader did not load. Check your connection and try again.'};
  const doc=await lib.getDocument({data:buf,isEvalSupported:false}).promise;let text='';
  for(let i=1;i<=Math.min(doc.numPages,24);i++){
    const p=await doc.getPage(i);const tc=await p.getTextContent();
    const it=tc.items.filter(t=>t.str&&t.str.trim()).map(t=>({x:t.transform[4],y:t.transform[5],s:t.str}));
    let anns=[];try{anns=await p.getAnnotations()}catch(_){}
    anns.forEach(a=>{const v=a.fieldValue;if(a.rect&&typeof v==='string'&&v.trim()&&v!=='Off'&&!a.checkBox&&!a.radioButton)it.push({x:a.rect[0],y:(a.rect[1]+a.rect[3])/2-3,s:' '+v.trim()+' '})});
    it.sort((a,b)=>Math.abs(b.y-a.y)>3?b.y-a.y:a.x-b.x);
    let line='',ly=null;text+='\n--- page '+i+' ---\n';
    it.forEach(t=>{if(ly!==null&&Math.abs(t.y-ly)>3){text+=line+'\n';line=''}line+=(line?' ':'')+t.s;ly=t.y});text+=line;
  }
  return{doc,text};
}
let tessP=null;
const loadTess=()=>tessP||(tessP=new Promise((ok,no)=>{if(window.Tesseract)return ok(window.Tesseract);const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';sc.onload=()=>ok(window.Tesseract);sc.onerror=()=>{tessP=null;no({message:'The text scanner could not load. Check your connection.'})};document.head.appendChild(sc)}));
async function ocr(images,onp){
  const T=await loadTess();const w=await T.createWorker('eng');let out='';
  try{for(let i=0;i<images.length;i++){onp&&onp(i+1,images.length);const r=await w.recognize(images[i]);out+='\n--- page '+(i+1)+' ---\n'+r.data.text}}finally{await w.terminate()}
  return out;
}
/* Rule-based reader for the Texas TREC 20-17 resale contract and Third Party Financing Addendum */
const MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
function mkDate(mon,day,yr){
  const m=MONTHS.indexOf(String(mon||'').slice(0,3).toLowerCase());const d=parseInt(day,10);if(m<0||!(d>=1&&d<=31))return null;
  let y=parseInt(yr,10);if(isNaN(y)){y=today.getFullYear();if(new Date(y,m,d)<addD(today,-60))y++}else if(y<100)y+=2000;
  const dt=new Date(y,m,d);return dt.getMonth()===m?iso(dt):null;
}
const numOf=v=>{if(v==null)return null;const n=parseFloat(String(v).replace(/[^\d.]/g,''));return isFinite(n)?n:null};
const clean=v=>v==null?null:String(v).replace(/\s+/g,' ').replace(/^[\s_:.,-]+|[\s_:.,-]+$/g,'').trim()||null;
function localExtract(raw){
  const t=String(raw).replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/\s+/g,' ');
  const g=(re,i=1)=>{const m=t.match(re);return m?m[i]:null};
  const M='(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?';
  const x={notes:[]};
  x.form=/20-1[5-9]|ONE TO FOUR FAMILY RESIDENTIAL CONTRACT/i.test(t)?'TREC One to Four Family Residential Contract (Resale)':null;
  const pm=t.match(/parties to this contract are\s*(.+?)\s*\(\s*Seller\s*\)\s*and\s*(.+?)\s*\(\s*Buyer\s*\)/i);
  if(pm){x.seller=clean(pm[1]);x.buyer=clean(pm[2])}
  const ad=clean(g(/known as\s*(.{4,140}?)\s*\(\s*address\s*\/?\s*zip code\s*\)/i));
  if(ad){const m=ad.match(/^(.*?\d.*?),\s*(.+)$/);if(m){x.address=clean(m[1]);x.city=clean(m[2])}else x.address=ad}
  x.price=numOf(g(/Sales Price\s*\(\s*Sum of A and B\s*\)[^$\d]{0,40}\$?\s*([\d,]{4,}(?:\.\d{2})?)/i)||g(/Sales Price[^$]{0,60}\$\s*([\d,]{4,}(?:\.\d{2})?)/i));
  x.earnestMoney=numOf(g(/\$\s*([\d,]+(?:\.\d{2})?)\s*as earnest money/i)||g(/earnest money of\s*\$\s*([\d,]+(?:\.\d{2})?)/i));
  x.optionFee=numOf(g(/\$\s*([\d,]+(?:\.\d{2})?)\s*as the Option Fee/i)||g(/Option Fee[^$]{0,40}\$\s*([\d,]+(?:\.\d{2})?)/i));
  x.optionDays=numOf(g(/within\s*(\d{1,2})\s*days after the Effective Date\s*\(?\s*Option Period/i)||g(/Option Period[^.]{0,60}?(\d{1,2})\s*days/i));
  x.surveyDays=numOf(g(/Within\s*(\d{1,2})\s*days after the Effective Date of this contract,?\s*Seller shall furnish/i)||g(/Within\s*(\d{1,2})\s*days after the Effective Date of this contract,?\s*(?:Seller|Buyer) shall (?:furnish|obtain)[^.]{0,80}survey/i));
  x.financingDays=numOf(g(/Buyer Approval[\s\S]{0,600}?within\s*(\d{1,3})\s*days after the Effective Date/i));
  const cl=t.match(new RegExp('closing of the sale will be on or before\\s*'+M+'\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s*,?\\s*(?:20\\s*)?(\\d{2,4})?','i'));
  x.closingDate=cl?mkDate(cl[1],cl[2],cl[3]):null;
  const ef=t.match(new RegExp('EXECUTED the\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s*day of\\s*'+M+'\\s*,?\\s*(?:20\\s*)?(\\d{2,4})?\\s*\\(?\\s*Effective Date','i'));
  x.effectiveDate=ef?mkDate(ef[2],ef[1],ef[3]):null;
  if(!x.form)x.notes.push('This does not look like a TREC 20-17 resale contract, so some terms may be missed.');
  if(!x.effectiveDate)x.notes.push('Effective date looks blank. It is usually filled in by the broker on the last page.');
  if(!x.financingDays)x.notes.push('No financing approval period found. If there is a Third Party Financing Addendum, include it in the same PDF.');
  if(/special provisions[^.]{0,20}\w{20,}/i.test(t))x.notes.push('Paragraph 11 special provisions has text. Read it for extra deadlines.');
  return x;
}
async function pageImages(doc,max){
  const out=[];for(let i=1;i<=Math.min(doc.numPages,max);i++){const p=await doc.getPage(i),v=p.getViewport({scale:1.5}),c=document.createElement('canvas');
  c.width=v.width;c.height=v.height;await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;out.push(await new Promise(r=>c.toBlob(r,'image/jpeg',.85)))}return out;
}
const isDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v);
const isNum=v=>typeof v==='number'&&isFinite(v)&&v>=0;

async function blobToB64(b){return new Promise(ok=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(',')[1]);fr.readAsDataURL(b)})}
async function readContract(file,onStatus){
  const isImg=/^image\//.test(file.type);let doc=null,text='';
  if(!isImg){onStatus('Opening '+file.name+'…');({doc,text}=await readPdf(await file.arrayBuffer()))}
  const hasText=text.replace(/\s|---\s*page\s*\d+\s*---/g,'').length>400;
  // 1. AI reader on the server (any US state)
  try{
    onStatus('Reading the contract…');
    let body;if(hasText)body={text:text.slice(0,150000)};else{const imgs=isImg?[await readImg(file,2000,false)]:await pageImages(doc,8);body={images:await Promise.all(imgs.map(blobToB64))}}
    const {data,error}=await sb.functions.invoke('read-contract',{body});
    if(!error&&data&&data.terms)return Object.assign(data.terms,{by:'AI reader'});
    if(error&&error.context&&error.context.status===429)throw{message:'Daily reading limit reached. Try again tomorrow.'};
  }catch(e){if(e&&e.message&&/limit/.test(e.message))throw e}
  // 2. in-browser fallback (Texas TREC wording)
  if(isImg||!hasText){const imgs=isImg?[file]:await pageImages(doc,10);text=await ocr(imgs,(i,n)=>onStatus('Scanning page '+i+' of '+n+'…'))}
  onStatus('Finding the contract terms…');return Object.assign(localExtract(text),{by:'Built-in reader'});
}
