/* ShahiTop contract reader: PDF text + filled form fields, OCR for scans, AI reading on the server, TREC fallback in the browser.
   Every page is read, or the file is refused with a message. Nothing is cut off silently. */
const MAX_PDF_PAGES=60,MAX_SCAN_PAGES=20,MAX_TEXT=150000;
async function readPdf(buf){
  const lib=window.pdfjsLib;if(!lib)throw{message:'The PDF reader did not load. Check your connection and try again.'};
  const doc=await lib.getDocument({data:buf,isEvalSupported:false}).promise;let text='';
  if(doc.numPages>MAX_PDF_PAGES)throw{message:'This PDF has '+doc.numPages+' pages. ShahiTop reads up to '+MAX_PDF_PAGES+' pages, so nothing was read. Upload the contract and its addenda without unrelated pages.'};
  for(let i=1;i<=doc.numPages;i++){
    const p=await doc.getPage(i);const tc=await p.getTextContent();
    const it=tc.items.filter(t=>t.str&&t.str.trim()).map(t=>({x:t.transform[4],y:t.transform[5],s:t.str}));
    let anns=[];try{anns=await p.getAnnotations()}catch(_){}
    anns.forEach(a=>{if(!a.rect)return;const v=a.fieldValue,y=(a.rect[1]+a.rect[3])/2-3;
      // checkbox and radio answers are kept as [X] / [ ] so the readers can see which box was ticked
      if(a.checkBox){const on=v!=null&&v!=='Off'&&v!==false&&(a.exportValue==null||v===a.exportValue||v===true||v==='Yes'||v==='On');it.push({x:a.rect[0],y,s:on?' [X] ':' [ ] '});return}
      if(a.radioButton){const on=v!=null&&v!=='Off'&&a.buttonValue!=null&&v===a.buttonValue;it.push({x:a.rect[0],y,s:on?' [X] ':' [ ] '});return}
      if(typeof v==='string'&&v.trim()&&v!=='Off')it.push({x:a.rect[0],y,s:' '+v.trim()+' '})});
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
  let y=parseInt(yr,10);if(isNaN(y))return null;if(y<100)y+=2000; // a date with no year is left empty, never guessed
  const dt=new Date(y,m,d);return dt.getMonth()===m?iso(dt):null;
}
const numOf=v=>{if(v==null)return null;const n=parseFloat(String(v).replace(/[^\d.]/g,''));return isFinite(n)?n:null};
const clean=v=>v==null?null:String(v).replace(/\s+/g,' ').replace(/^[\s_:.,-]+|[\s_:.,-]+$/g,'').trim()||null;
function trecExtract(raw){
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
  x.optionDays=numOf(g(/within\s*(\d{1,2})\s*days after the Effective Date(?:\s*of this contract)?\s*\(?\s*Option Period/i)); // forms 20-17, 20-18 and 20-19 wording; a blank stays unknown
  x.surveyDays=numOf(g(/Within\s*(\d{1,2})\s*days after the Effective Date of this contract,?\s*Seller shall furnish/i)||g(/Within\s*(\d{1,2})\s*days after the Effective Date of this contract,?\s*(?:Seller|Buyer) shall (?:furnish|obtain)[^.]{0,80}survey/i));
  x.financingDays=numOf(g(/Buyer Approval[\s\S]{0,600}?within\s*(\d{1,3})\s*days after the Effective Date/i));
  const cl=t.match(new RegExp('closing of the sale will be on or before\\s*'+M+'\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s*,?\\s*(?:20\\s*)?(\\d{2,4})?','i'));
  x.closingDate=cl?mkDate(cl[1],cl[2],cl[3]):null;
  const ef=t.match(new RegExp('EXECUTED the\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s*day of\\s*'+M+'\\s*,?\\s*(?:20\\s*)?(\\d{2,4})?\\s*\\(?\\s*Effective Date','i'));
  x.effectiveDate=ef?mkDate(ef[2],ef[1],ef[3]):null;
  if(!x.form)x.notes.push('This does not look like a TREC 20-17 resale contract, so some terms may be missed.');
    if(!x.financingDays)x.notes.push('No financing approval period found. If there is a Third Party Financing Addendum, include it in the same PDF.');
  if(/special provisions[^.]{0,20}\w{20,}/i.test(t))x.notes.push('Paragraph 11 special provisions has text. Read it for extra deadlines.');
  return x;
}
async function pageImages(doc,max){
  const out=[];for(let i=1;i<=Math.min(doc.numPages,max);i++){const p=await doc.getPage(i),v=p.getViewport({scale:1.5}),c=document.createElement('canvas');
  c.width=v.width;c.height=v.height;await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;out.push(await new Promise(r=>c.toBlob(r,'image/jpeg',.85)))}return out;
}
const isDate=v=>typeof v==='string'&&!!parse(v); // round trip: 2027-02-31 is refused
const isNum=v=>typeof v==='number'&&isFinite(v)&&v>=0;

async function blobToB64(b){return new Promise(ok=>{const fr=new FileReader();fr.onload=()=>ok(String(fr.result).split(',')[1]);fr.readAsDataURL(b)})}
async function readContract(file,onStatus){
  const isImg=/^image\//.test(file.type);let doc=null,text='';
  if(!isImg){onStatus('Opening '+file.name+'…');({doc,text}=await readPdf(await file.arrayBuffer()))}
  const hasText=text.replace(/\s|---\s*page\s*\d+\s*---/g,'').length>400;
  if(hasText&&text.length>MAX_TEXT)throw{message:'This contract has more text than ShahiTop can read at once, so nothing was read. Upload the contract and its addenda without unrelated pages.'};
  if(!hasText&&doc&&doc.numPages>MAX_SCAN_PAGES)throw{message:'This scan has '+doc.numPages+' pages. ShahiTop reads scans of up to '+MAX_SCAN_PAGES+' pages, so nothing was read. Upload the contract and its addenda without unrelated pages.'};
  // 1. AI reader on the server (any US state)
  try{
    onStatus('Reading the contract…');
    let body;if(hasText)body={text};else{const imgs=isImg?[await readImg(file,2000,false)]:await pageImages(doc,MAX_SCAN_PAGES);body={images:await Promise.all(imgs.map(blobToB64))}}
    const {data,error}=await sb.functions.invoke('read-contract',{body});
    if(!error&&data&&data.terms)return Object.assign(data.terms,{by:'AI reader'});
    if(error&&error.context&&error.context.status===429)throw{message:'Daily reading limit reached. Try again tomorrow.'};
  }catch(e){if(e&&e.message&&/limit/.test(e.message))throw e}
  // 2. in-browser fallback (standard forms of the 10 largest states)
  if(isImg||!hasText){const imgs=isImg?[file]:await pageImages(doc,MAX_SCAN_PAGES);text=await ocr(imgs,(i,n)=>onStatus('Scanning page '+i+' of '+n+'…'))}
  onStatus('Finding the contract terms…');return Object.assign(localExtract(text),{by:'Built-in reader'});
}
