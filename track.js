/* ShahiTop first-party analytics. No cookies, no third parties. Honors Global Privacy Control and Do Not Track. */
(function(){
  var U='https://ceeyuczymxitcafunvhj.supabase.co',K='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNlZXl1Y3p5bXhpdGNhZnVudmhqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNDEzNTcsImV4cCI6MjExMTkxNzM1N30.OLxzIG_0sb23OW_63gajuRoyb6y3WM_6TaYvZ1-N-7w';
  var off=navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1';
  var ls=function(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}};
  var ss=function(k,v){try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v)}catch(e){return null}};
  var rid=function(){var a=new Uint8Array(12);(window.crypto||{}).getRandomValues?crypto.getRandomValues(a):a.forEach(function(_,i){a[i]=Math.random()*256});return Array.prototype.map.call(a,function(b){return('0'+b.toString(16)).slice(-2)}).join('')};
  // with Do Not Track or Global Privacy Control on, no visitor identifier is created or stored
  var vid=off?null:ls('st_vid')||(function(){var v=rid();ls('st_vid',v);return v})(),sid=off?null:ss('st_sid')||(function(){var v=rid().slice(0,16);ss('st_sid',v);return v})();
  var q=new URLSearchParams(location.search),utm={};['source','medium','campaign','term','content'].forEach(function(k){var v=q.get('utm_'+k)||(k==='source'&&(q.get('ref')||q.get('via')))||null;if(v)utm['utm_'+k]=v.slice(0,120)});
  var refDomain=null;try{if(document.referrer){var r=new URL(document.referrer);if(r.hostname!==location.hostname)refDomain=r.hostname.replace(/^www\./,'')}}catch(e){}
  var path=(location.pathname.replace(/^\/ListToClose/,'')||'/')+(location.hash&&location.pathname.indexOf('/app')>-1?location.hash.split('?')[0]:'');
  var device=/Mobi|Android|iPhone/i.test(navigator.userAgent)?'mobile':/iPad|Tablet/i.test(navigator.userAgent)?'tablet':'desktop';
  if(!off&&!ls('st_ft')){ls('st_ft',JSON.stringify(Object.assign({ref_domain:refDomain,landing:path,at:new Date().toISOString()},utm)))}
  var auth=null;
  function send(kind,label,p){if(off)return;var row=Object.assign({kind:kind,visitor_id:vid,session_id:sid,path:(p||path).slice(0,300),title:document.title.slice(0,200),referrer:(document.referrer||'').slice(0,500)||null,ref_domain:refDomain,device:device,lang:(navigator.language||'').slice(0,20),label:label?String(label).slice(0,120):null},utm);
    if(auth)row.user_id=auth.uid;
    try{fetch(U+'/rest/v1/page_views',{method:'POST',keepalive:true,headers:{apikey:K,Authorization:'Bearer '+(auth?auth.token:K),'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(row)}).catch(function(){})}catch(e){}}
  window.stTrack={
    view:function(p){path=p||path;send('view',null,p)},
    event:function(kind,label){send(kind,label)},
    identify:function(token,uid){auth=token&&uid?{token:token,uid:uid}:null},
    firstTouch:function(){try{return JSON.parse(ls('st_ft')||'null')}catch(e){return null}},
    off:off
  };
  if(!/\/app\//.test(location.pathname))send('view');
  document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a.btn,[data-track]');if(a&&!/\/app\//.test(location.pathname))send('cta',a.getAttribute('data-track')||a.textContent.trim())},true);
})();
