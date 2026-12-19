/* ShahiTop state profiles: contract wording, default periods and the deadline timeline for the 10 largest US markets.
   Days are calendar days unless biz:true. inspDays and finDays are reference numbers only: they are never filled into a deal.
   roll: the deadline ids that move past a weekend or holiday, each with the reason shown to the agent. Off unless listed.
   optTime: the time of day the option or due diligence period ends, for the calendar file. */
const STATES={
  TX:{name:'Texas',form:'TREC One to Four Family Residential Contract (Resale)',insp:'Option period',inspEnd:'Option period ends, 5:00 pm',optTime:'17:00',fee:'Option fee',roll:{em:'the form extends delivery to the next day that is not a Saturday, Sunday or legal holiday'},emDays:3,inspDays:7,finDays:21,finLabel:'Buyer approval deadline (financing addendum)',title:true,survey:true},
  CA:{name:'California',form:'C.A.R. Residential Purchase Agreement (RPA)',insp:'Investigation contingency',inspEnd:'Investigation contingency removal',fee:null,emDays:3,emBiz:true,inspDays:17,finDays:17,finLabel:'Loan contingency removal',extra:[['apl','Appraisal contingency removal','17 days after acceptance','Buyer’s agent',(d0)=>addD(d0,17)],['dsc','Seller disclosures signed and returned','Within the contingency period','Buyer',(d0)=>addD(d0,17)]],walkDays:5,walkLabel:'Final verification of condition'},
  FL:{name:'Florida',form:'Florida Realtors / Florida Bar (FR/BAR) contract',insp:'Inspection period',inspEnd:'Inspection period ends',fee:null,emDays:3,inspDays:15,finDays:30,finLabel:'Loan approval period ends',extra:[['ad','Additional deposit due','10 days after effective date','Buyer',(d0)=>addD(d0,10),'addl'],['app','Loan application submitted','5 days after effective date','Buyer',(d0)=>addD(d0,5)]],titleBeforeClose:5},
  NY:{name:'New York',form:'New York residential contract of sale',insp:'Inspection period',inspEnd:'Inspection results due',fee:null,emDays:0,inspDays:10,finDays:45,finLabel:'Mortgage commitment deadline',extra:[['atty','Attorney review and contract signing','Usually within 10 days','Attorneys',(d0)=>addD(d0,10)]],noteEm:'Down payment held in escrow by the seller’s attorney'},
  GA:{name:'Georgia',form:'Georgia Realtors Purchase and Sale Agreement (F201)',insp:'Due diligence period',inspEnd:'Due diligence period ends',fee:null,emDays:3,emBiz:true,inspDays:10,finDays:0,finLabel:'Financing contingency ends'},
  NC:{name:'North Carolina',form:'NC Offer to Purchase and Contract (Form 2-T)',insp:'Due diligence period',inspEnd:'Due diligence period ends, 5:00 pm',optTime:'17:00',fee:'Due diligence fee',feeOnEffective:true,emDays:5,inspDays:21,finDays:0,finLabel:'Loan approval'},
  AZ:{name:'Arizona',form:'Arizona Realtors Residential Resale Purchase Contract',insp:'Inspection period',inspEnd:'Inspection period ends (BINSR due)',fee:null,emDays:0,inspDays:10,finDays:0,finBeforeClose:3,finLabel:'Loan approval without PTD conditions',extra:[['lsu','Loan Status Update (LSU) to seller','10 days after acceptance','Buyer’s lender',(d0)=>addD(d0,10)]]},
  IL:{name:'Illinois',form:'Multi-Board Residential Real Estate Contract 7.0',insp:'Inspection period',inspEnd:'Inspection notice due',inspBiz:true,fee:null,emDays:3,emBiz:true,inspDays:5,finDays:30,finLabel:'Mortgage contingency date',extra:[['atty','Attorney review period ends','5 business days after acceptance','Attorneys',(d0)=>addBiz(d0,5)]]},
  PA:{name:'Pennsylvania',form:'PAR Standard Agreement for the Sale of Real Estate (ASR)',insp:'Inspection contingency period',inspEnd:'Inspection contingency period ends',fee:null,emDays:5,inspDays:10,finDays:45,finLabel:'Mortgage commitment date'},
  WA:{name:'Washington',form:'NWMLS Residential Purchase and Sale Agreement (Form 21)',insp:'Inspection contingency',inspEnd:'Inspection response due (Form 35)',fee:null,emDays:2,inspDays:10,finDays:21,finLabel:'Financing contingency ends (Form 22A)'},
  OT:{name:'Other state',form:'Residential purchase contract',insp:'Inspection period',inspEnd:'Inspection period ends',fee:null,emDays:3,inspDays:10,finDays:21,finLabel:'Financing contingency ends'}
};
const STATE_CODES=['TX','CA','FL','NY','GA','NC','AZ','IL','PA','WA'];
const stateOf=D=>STATES[(D&&D.state)||'TX']||STATES.OT;
function addBiz(d,n){let x=new Date(d),k=0;while(k<n){x=addD(x,1);if(isBiz(x))k++}return x}

/* ---------- detection ---------- */
const SIGS=[
  ['TX',/TEXAS REAL ESTATE COMMISSION|\bTREC\b|ONE TO FOUR FAMILY RESIDENTIAL CONTRACT/i],
  ['CA',/CALIFORNIA RESIDENTIAL PURCHASE AGREEMENT|C\.A\.R\.\s*FORM\s*RPA|JOINT ESCROW INSTRUCTIONS/i],
  ['FL',/FLORIDA REALTORS|FR\/BAR|FLORIDA BAR|RESIDENTIAL CONTRACT FOR SALE AND PURCHASE/i],
  ['NC',/STANDARD FORM 2-T|OFFER TO PURCHASE AND CONTRACT|NORTH CAROLINA BAR/i],
  ['GA',/GEORGIA REALTORS|GEORGIA ASSOCIATION OF REALTORS|Binding Agreement Date|\bF201\b/i],
  ['AZ',/ARIZONA (?:ASSOCIATION OF )?REALTORS|RESIDENTIAL RESALE REAL ESTATE PURCHASE CONTRACT|\bBINSR\b/i],
  ['IL',/MULTI-BOARD RESIDENTIAL REAL ESTATE CONTRACT|ILLINOIS REALTORS/i],
  ['NY',/STATE OF NEW YORK|NEW YORK STATE BAR|CONTRACT OF SALE\s*[-–]\s*RESIDENTIAL/i],
  ['PA',/PENNSYLVANIA ASSOCIATION OF REALTORS|STANDARD AGREEMENT FOR THE SALE OF REAL ESTATE|\(ASR\)/i],
  ['WA',/NORTHWEST MULTIPLE LISTING SERVICE|\bNWMLS\b|Form 21\b/i]
];
const ZIPST=/,\s*(?:[A-Za-z .'-]{2,40},\s*)?(AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\.?\s+(\d{5})(?:-\d{4})?\b/;
function detectState(t){for(const [c,re] of SIGS)if(re.test(t))return c;const z=t.match(ZIPST);return z?z[1]:null}

/* ---------- shared patterns ---------- */
const MON='(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\.?';
const DATE_RE='(?:'+MON+'\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s*,?\\s*(?:20\\s*)?(\\d{2,4})?|(\\d{1,2})\\s*[\\/\\-.]\\s*(\\d{1,2})\\s*[\\/\\-.]\\s*(\\d{2,4}))';
function dateFrom(m,o){if(!m)return null;if(m[o])return mkDate(m[o],m[o+1],m[o+2]);if(m[o+3]){const y=+m[o+5]<100?2000+ +m[o+5]:+m[o+5];const d=new Date(y,+m[o+3]-1,+m[o+4]);return d.getMonth()===+m[o+3]-1?iso(d):null}return null}
const dateAfter=(t,label,gap=80)=>{const m=t.match(new RegExp('(?:'+label+')[^$]{0,'+gap+'}?'+DATE_RE,'i'));return dateFrom(m,1)};
const money$=(t,label,gap=60)=>{const m=t.match(new RegExp('(?:'+label+')[^$\\d]{0,'+gap+'}\\$\\s*([\\d,]{3,}(?:\\.\\d{2})?)','i'))||t.match(new RegExp('\\$\\s*([\\d,]{3,}(?:\\.\\d{2})?)\\s*(?:'+label+')','i'));return m?numOf(m[1]):null};
/* "17 (or 10) Days" → 10; "17 (or ) Days" → 17; "ten (10) days" → 10; "within 12 days" → 12 */
const daysAfter=(t,label,gap=120)=>{
  const m=t.match(new RegExp('(?:'+label+')[^.;]{0,'+gap+'}?(?:(\\d{1,3})\\s*\\(\\s*or\\s*(\\d{1,3})?\\s*_*\\s*\\)|\\(\\s*(\\d{1,3})\\s*\\)|(\\d{1,3})(?:\\s*\\(\\s*if (?:left )?blank,?\\s*then\\s*\\d{1,3}\\s*\\))?)\\s*(?:calendar\\s*|business\\s*|banking\\s*)?days','i'));
  if(!m)return null;return numOf(m[2]||m[1]||m[3]||m[4])};
function splitAddr(s){s=clean(s);if(!s)return{};const m=s.match(/^(.*?\d.*?),\s*(.+)$/);return m?{address:clean(m[1]),city:clean(m[2])}:{address:s}}
function genericAddress(t){const m=t.match(/(\d{1,6}\s+[A-Za-z0-9 .'#-]{3,60}?),\s*([A-Za-z .'-]{2,40}),\s*([A-Z]{2})\.?\s+(\d{5})/);return m?{address:clean(m[1]),city:clean(m[2]+', '+m[3]+' '+m[4])}:{}}
const party=(t,re)=>{const m=t.match(re);return m?clean(m[1]).replace(/\s*\((?:"|')?(?:Buyer|Seller)s?(?:"|')?\)\s*$/i,''):null};

/* ---------- per-state extractors (each returns only what it finds) ---------- */
const EXTRACT={
  TX(t){return trecExtract(t)},
  CA(t){const x={};
    const pm=t.match(/(?:THIS IS AN OFFER FROM|OFFER FROM)\s*(.+?)\s*\(\s*["“]?Buyer/i);if(pm)x.buyer=clean(pm[1]);
    x.seller=party(t,/Seller(?:'s)?\s*(?:Name|\(s\))?\s*:?\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:Seller|Date|Address|Signature)/);
    const ad=t.match(/(?:THE REAL PROPERTY (?:AND ANY PERSONAL PROPERTY )?TO BE ACQUIRED|Property)\s*(?:is|:)?[^,]{0,30}?(?:situated in|located at)?\s*(\d{1,6}\s+[^,]{3,60}),\s*([A-Za-z .'-]{2,40})/i);if(ad)Object.assign(x,{address:clean(ad[1]),city:clean(ad[2])+', CA'});
    x.price=money$(t,'Purchase Price',40);x.earnestMoney=money$(t,'Initial Deposit Amount|Initial Deposit|Deposit',60);
    x.closingDays=daysAfter(t,'Close Of Escrow\\s*\\(COE\\)',30);const cd=dateAfter(t,'Close Of Escrow\\s*\\(COE\\)[^$]{0,40}?OR on',30);if(cd)x.closingDate=cd;
    x.optionDays=daysAfter(t,'Investigation of Property',40);x.financingDays=daysAfter(t,'8A\\s*Loan\\(?s?\\)?|Loan\\(s\\)',40);
    if(/No loan contingency\s*(?:\[?x\]?|☒|■|✔|✓)/i.test(t)||/All Cash\s*(?:☒|■|✔|✓|\[x\])/i.test(t))x.financingDays=0;
    x.effectiveDate=dateAfter(t,'Date of Acceptance|Acceptance Date|Confirmation of Acceptance[^$]{0,40}?on',60);return x},
  FL(t){const x={};
    const pm=t.match(/PARTIES:\s*(.+?)\s*\(\s*["“]?Seller["”]?\s*\),?\s*and\s*(.+?)\s*\(\s*["“]?Buyer/i);if(pm){x.seller=clean(pm[1]);x.buyer=clean(pm[2])}
    const ad=t.match(/Street address,?\s*city,?\s*zip:?\s*(.{6,120}?)\s*(?:\(b\)|Property Tax ID|Legal Description)/i);if(ad)Object.assign(x,splitAddr(ad[1]));
    x.price=money$(t,'PURCHASE PRICE',80);x.earnestMoney=money$(t,'Initial deposit|Initial escrow deposit',80);const adm=t.match(/Additional deposit[^$]{0,140}\$\s*([\d,]{3,}(?:\.\d{2})?)/i);x.additionalDeposit=adm?numOf(adm[1]):null;
    x.optionDays=daysAfter(t,'INSPECTION PERIOD|Inspection Period',60);x.financingDays=daysAfter(t,'obtaining approval of[^.]{0,40}?loan|Loan Approval Period|loan approval',80);
    if(/CASH:?\s*(?:☒|■|✔|✓|\[x\]|X\b)/i.test(t))x.financingDays=0;
    x.closingDate=dateAfter(t,'CLOSING DATE:?|shall be closed[^$]{0,60}?on|Closing Date',80);x.effectiveDate=dateAfter(t,'Effective Date[^$]{0,20}?(?:is|:)',40);return x},
  NY(t){const x={};
    const s=party(t,/(?:SELLER|Seller)\s*:\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:residing|Address|PURCHASER|Purchaser)/);if(s)x.seller=s;
    const b=party(t,/(?:PURCHASER|Purchaser)\s*:\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:residing|Address|PREMISES|Premises)/);if(b)x.buyer=b;
    x.price=money$(t,'Purchase Price|purchase price is',60);x.earnestMoney=money$(t,'Downpayment|down payment|Contract Deposit',80);
    x.financingDays=daysAfter(t,'Commitment Date|Mortgage Commitment|loan commitment',100);x.closingDate=dateAfter(t,'Closing (?:Date|shall take place)|on or about',80);
    x.effectiveDate=dateAfter(t,'Dated:?|Contract Date|made as of',40);return x},
  GA(t){const x={};
    x.buyer=party(t,/Buyer\(s\)?\s*:?\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:and|Seller)/);x.seller=party(t,/Seller\(s\)?\s*:?\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:agree|hereby|Buyer)/);
    const ad=t.match(/(?:Address|located at)\s*:?\s*(\d{1,6}\s+[^,]{3,60}),\s*(?:City\s*)?([A-Za-z .'-]{2,40}),?\s*(?:Georgia|GA)/i);if(ad)Object.assign(x,{address:clean(ad[1]),city:clean(ad[2])+', GA'});
    x.price=money$(t,'Purchase Price',60);x.earnestMoney=money$(t,'Earnest Money',80);
    x.optionDays=daysAfter(t,'Due Diligence Period',80);x.financingDays=daysAfter(t,'Financing Contingency|obtain(?:ing)? (?:a )?loan',100);
    x.closingDate=dateAfter(t,'Closing Date|closed on|Closing (?:shall|will) (?:take place|occur) on',80);x.effectiveDate=dateAfter(t,'Binding Agreement Date',80);return x},
  NC(t){const x={};
    const b=party(t,/Buyer:\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:\(b\)|Seller)/);if(b)x.buyer=b;const s=party(t,/Seller:\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:\(c\)|Property)/);if(s)x.seller=s;
    const ad=t.match(/Street Address:?\s*(.{4,80}?)\s*City:?\s*([A-Za-z .'-]{2,40}?)\s*Zip/i);if(ad)Object.assign(x,{address:clean(ad[1]),city:clean(ad[2])+', NC'});
    x.price=money$(t,'Purchase Price',60);x.optionFee=money$(t,'Due Diligence Fee',40);x.earnestMoney=money$(t,'Initial Earnest Money Deposit',60);
    x.ddEnd=dateAfter(t,'Due Diligence Period[^$]{0,120}?(?:through|on)',120);x.optionDays=daysAfter(t,'Due Diligence Period[^$]{0,120}?extending for',40);
    x.closingDate=dateAfter(t,'Settlement Date[^$]{0,60}?(?:place on|occur on|no later than)',80)||dateAfter(t,'Settlement Date',60);x.effectiveDate=dateAfter(t,'Effective Date\\s*:',30);x.financingDays=0;return x},
  AZ(t){const x={};
    x.buyer=party(t,/BUYER(?:'S)?\s*(?:NAME)?\s*:?\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:SELLER|Seller)/);x.seller=party(t,/SELLER(?:'S)?\s*(?:NAME)?\s*:?\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:or as identified|Premises|PREMISES)/);
    const ad=t.match(/Premises Address:?\s*(.{4,80}?)\s*Assessor/i),cy=t.match(/City:?\s*([A-Za-z .'-]{2,40}?)\s*County/i);if(ad)x.address=clean(ad[1]);if(cy)x.city=clean(cy[1])+', AZ';
    const pb=t.match(/\$\s*([\d,]{4,}(?:\.\d{2})?)\s*Full Purchase Price/i),eb=t.match(/\$\s*([\d,]{3,}(?:\.\d{2})?)\s*Earnest Money/i);x.price=pb?numOf(pb[1]):money$(t,'Full Purchase Price',30);x.earnestMoney=eb?numOf(eb[1]):money$(t,'Earnest Money',30);const ip=t.match(/Inspection Period shall be ten \(10\) days or\s*(\d{1,2})?\s*days/i);x.optionDays=ip?(ip[1]?+ip[1]:10):daysAfter(t,'Inspection Period',60);
    x.closingDate=dateAfter(t,'COE Date|Close of Escrow[^$]{0,60}?on',80);x.effectiveDate=dateAfter(t,'Contract acceptance|Date of Acceptance|accepted on',60);
    if(/Cash Sale/i.test(t)&&!/Loan Contingency/i.test(t))x.financingDays=0;return x},
  IL(t){const x={};
    x.buyer=party(t,/Buyer(?:'s)?\s*Name\(s\)\s*\(?[^)]*\)?\s*:?\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:Seller|Address)/);x.seller=party(t,/Seller(?:'s)?\s*Name\(s\)\s*\(?[^)]*\)?\s*:?\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:If|Address|Property)/);
    const ad=t.match(/Property Address:?\s*(.{4,80}?)\s*(?:City|Unit)/i),cy=t.match(/City:?\s*([A-Za-z .'-]{2,40}?)\s*State/i);if(ad)x.address=clean(ad[1]);if(cy)x.city=clean(cy[1])+', IL';
    x.price=money$(t,'Purchase Price',40);x.earnestMoney=money$(t,'Initial earnest money|earnest money',80);
    x.optionDays=daysAfter(t,'Inspection(?:s)?',80);x.financingDays=null;x.mortgageDate=dateAfter(t,'Mortgage Contingency Date|on or before',60);
    x.closingDate=dateAfter(t,'Closing Date|Closing shall (?:take place|occur) on',60);x.effectiveDate=dateAfter(t,'Date of Acceptance',40);return x},
  PA(t){const x={};
    x.buyer=party(t,/BUYER\(?S?\)?\s*:?\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:SELLER|Seller)/);x.seller=party(t,/SELLER\(?S?\)?\s*:?\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:PROPERTY|Property|BUYER)/);
    const ad=t.match(/PROPERTY\s*(?:\(\d+\-\d+\))?\s*:?\s*Address\s*(?:\(including postal city\))?\s*:?\s*(.{4,100}?)\s*(?:ZIP|in the municipality)/i);if(ad)Object.assign(x,splitAddr(ad[1]));
    x.price=money$(t,'Purchase Price',60);x.earnestMoney=money$(t,'Deposit',60);x.optionDays=daysAfter(t,'Contingency Period|Inspection Contingency',80);
    x.mortgageDate=dateAfter(t,'Mortgage Commitment Date',60);x.closingDate=dateAfter(t,'Settlement Date',60)||dateAfter(t,'Settlement[^$]{0,30}?(?:be|on)',60);x.effectiveDate=dateAfter(t,'Execution Date',40);return x},
  WA(t){const x={};
    x.buyer=party(t,/Buyer\s*:?\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:Seller|\d\.)/);x.seller=party(t,/Seller\s*:?\s*([A-Z][A-Za-z ,.&'-]{3,80}?)\s+(?:Property|\d\.)/);
    const ad=t.match(/Property:?\s*(?:Tax Parcel[^A-Za-z]{0,30})?(\d{1,6}\s+[^,]{3,60}),\s*([A-Za-z .'-]{2,40}),?\s*(?:WA|Washington)/i);if(ad)Object.assign(x,{address:clean(ad[1]),city:clean(ad[2])+', WA'});
    x.price=money$(t,'Purchase Price',40);x.earnestMoney=money$(t,'Earnest Money',40);x.optionDays=daysAfter(t,'Inspection',60);x.financingDays=daysAfter(t,'Financing Contingency|Financing',80);
    x.closingDate=dateAfter(t,'Closing Date',40);x.effectiveDate=dateAfter(t,'Mutual Acceptance',60);return x},
  OT(t){return{}}
};
/* Generic patterns fill anything a state extractor missed (any US form) */
function genericExtract(t){const x={};
  Object.assign(x,genericAddress(t));
  x.price=money$(t,'Purchase Price|Sales Price|Full Purchase Price|Contract Price',60);
  x.earnestMoney=money$(t,'Earnest Money(?: Deposit)?|Initial (?:Escrow )?Deposit|Escrow Deposit|Downpayment',80);
  x.optionDays=daysAfter(t,'Inspection Period|Due Diligence Period|Inspection Contingency|Option Period|Investigation',100);
  x.financingDays=daysAfter(t,'Loan Approval|Loan Contingency|Financing Contingency|Mortgage Commitment|Buyer Approval',120);
  x.closingDate=dateAfter(t,'Closing Date|Close of Escrow|Settlement Date|COE Date|closing (?:shall|will) (?:take place|occur)[^$]{0,20}?on|on or before',80);
  x.effectiveDate=dateAfter(t,'Effective Date|Binding Agreement Date|Date of Acceptance|Acceptance Date|Mutual Acceptance|Execution Date',60);
  return x}
function localExtract(raw){
  const t=String(raw).replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/\s+/g,' ');
  const st=detectState(t)||'OT',P=STATES[st]||STATES.OT;
  const sx=(EXTRACT[st]||EXTRACT.OT)(t),gx=genericExtract(t),x={notes:[]};
  // Texas: the form's own reader decides; general wording never fills a Texas term the form reader looked for and did not find
  for(const k of new Set([...Object.keys(gx),...Object.keys(sx)])){const v=st==='TX'&&k in sx?sx[k]:sx[k]!=null&&sx[k]!==''?sx[k]:gx[k];if(v!=null&&v!=='')x[k]=v}
  x.notes=(sx.notes||[]).slice();x.state=STATES[st]?st:'OT';x.form=sx.form||P.form;
  if(!x.effectiveDate)x.notes.push('Effective (acceptance) date looks blank. Enter it in Terms so every deadline is right.');
  if(x.ddEnd&&x.effectiveDate)x.optionDays=Math.max(0,Math.round((parse(x.ddEnd)-parse(x.effectiveDate))/864e5));
  if(x.mortgageDate&&x.effectiveDate)x.financingDays=Math.max(0,Math.round((parse(x.mortgageDate)-parse(x.effectiveDate))/864e5));
  if(!x.closingDate&&x.closingDays&&x.effectiveDate)x.closingDate=iso(addD(parse(x.effectiveDate),x.closingDays));
  x.defaulted=[];
  if(x.optionDays==null)x.notes.push(P.insp+' not found. Enter it in Terms; no number is assumed.');
  if(x.financingDays==null&&P.finDays)x.notes.push(P.finLabel+' not found. Enter the financing days in Terms, or 0 for a cash deal.');
  if(st==='OT')x.notes.push('This form is not one of the 10 state forms ShahiTop knows by heart, so terms were found by general wording. Check each value.');
  return x;
}
