(function(){
'use strict';
// Optional Google Sheet sync. Off until you paste your own Apps Script URL and token (kept in this browser only).
// Sends a snapshot of the board / job statuses a moment after each change. Never runs on page load.
var KEY='careerSync.v1',DELAY=1500;
var URL_RE=/^https:\/\/script\.google\.com\/(a\/[A-Za-z0-9._-]+\/)?macros\/s\/[A-Za-z0-9_-]+\/exec$/;
var makers={},timers={},dirty={},stateEl=null,busy=0;
function cfg(){try{var c=JSON.parse(localStorage.getItem(KEY));return c&&URL_RE.test(c.url||'')&&c.token?c:null}catch(e){return null}}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function hhmm(){var d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
function show(text,cls){if(stateEl){stateEl.textContent=text;stateEl.className='sync-state';stateEl.dataset.s=cls||'';stateEl.setAttribute('role','status')}}
function idle(){show(cfg()?'Sheet sync on':'Sheet sync off',cfg()?'ok':'')}
function post(c,body){
  var o={method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'text/plain;charset=utf-8'},redirect:'follow'};
  return fetch(c.url,o).then(function(r){return r.json()}).then(function(j){if(!j||!j.ok)throw new Error((j&&j.error)||'rejected');return 'confirmed'})
   .catch(function(e){
     if(!(e instanceof TypeError))throw e;
     // The browser blocked reading the reply. The send itself may still have worked, so resend without reading it.
     return fetch(c.url,{method:'POST',body:o.body,headers:o.headers,mode:'no-cors'}).then(function(){return 'unconfirmed'})})}
function send(type){
  var c=cfg();if(!c||!makers[type])return Promise.resolve();
  busy++;show('Sheet: syncing…','busy');
  return post(c,{token:c.token,type:type,payload:makers[type]()}).then(function(how){delete dirty[type];
    show('Sheet: '+(how==='confirmed'?'synced ':'sent (not confirmed) ')+hhmm(),'ok')})
   .catch(function(e){dirty[type]=1;show('Sheet: failed ('+e.message+'). Click Sync now.','err')})
   .then(function(){busy--});}
function changed(type){
  if(!cfg())return;dirty[type]=1;clearTimeout(timers[type]);show('Sheet: change pending…','busy');
  timers[type]=setTimeout(function(){timers[type]=0;send(type)},DELAY)}
function syncNow(){Object.keys(makers).forEach(function(t){clearTimeout(timers[t]);timers[t]=0;send(t)})}
function dialog(){
  var d=el('dialog','sync-dlg'),f=el('form');d.setAttribute('aria-label','Sheet sync');f.method='dialog';
  f.appendChild(el('h3','','Sheet sync'));
  var p=el('p','mute st','Sends a copy of this page\'s data to your own Google Sheet through your own Apps Script (the script and setup steps are in sheet-sync/ in your private repo). The URL and token stay in this browser only and are never sent anywhere except that script.');f.appendChild(p);
  var cur=cfg()||{};
  var l1=el('label','','Web app URL (ends in /exec)');var u=el('input');u.type='text';u.value=cur.url||'';u.autocomplete='off';u.spellcheck=false;
  var l2=el('label','','Token');var t=el('input');t.type='password';t.value=cur.token||'';t.autocomplete='off';
  var msg=el('p','st','');
  [l1,u,l2,t,msg].forEach(function(x){f.appendChild(x)});
  var row=el('div','row');
  var off=el('button','del link danger','Turn off');off.type='button';
  var test=el('button','','Test');test.type='button';
  var cancel=el('button','','Close');cancel.type='button';
  var ok=el('button','primary','Save');ok.type='button';
  [off,test,cancel,ok].forEach(function(x){row.appendChild(x)});f.appendChild(row);d.appendChild(f);document.body.appendChild(d);
  function read(){var uv=u.value.trim(),tv=t.value.trim();
    if(!URL_RE.test(uv)){msg.textContent='That is not a Google Apps Script web app URL (https://script.google.com/macros/s/…/exec).';msg.className='st err';return null}
    if(!tv){msg.textContent='Paste the token from the sheet\'s Career sync menu.';msg.className='st err';return null}return {url:uv,token:tv}}
  ok.onclick=function(){var c=read();if(!c)return;localStorage.setItem(KEY,JSON.stringify(c));idle();d.close();syncNow()};
  off.onclick=function(){localStorage.removeItem(KEY);u.value='';t.value='';idle();msg.textContent='Sync is off.';msg.className='st'};
  cancel.onclick=function(){d.close()};d.addEventListener('close',function(){d.remove()});
  test.onclick=function(){var c=read();if(!c)return;msg.textContent='Testing…';msg.className='st mute';
    fetch(c.url+'?action=ping&token='+encodeURIComponent(c.token),{redirect:'follow'}).then(function(r){return r.json()})
     .then(function(j){if(j&&j.ok){msg.textContent='Connected.';msg.className='st'}else{msg.textContent='The script answered, but the token was rejected.';msg.className='st err'}})
     .catch(function(){msg.textContent='Could not confirm. Check the URL and that the web app is deployed to "Anyone".';msg.className='st err'})};
  return d}
function mount(bar){
  stateEl=el('span','sync-state');var b=el('button','ghost','Sheet sync');b.type='button';var d=null;
  b.onclick=function(){if(d)d.remove();d=dialog();d.showModal()};
  var s=el('button','ghost','Sync now');s.type='button';s.onclick=syncNow;
  bar.insertBefore(stateEl,bar.firstChild);bar.appendChild(b);bar.appendChild(s);idle();
  window.addEventListener('beforeunload',function(){Object.keys(makers).forEach(function(t){if(timers[t]){clearTimeout(timers[t]);timers[t]=0;var c=cfg();
    if(c&&navigator.sendBeacon)try{navigator.sendBeacon(c.url,new Blob([JSON.stringify({token:c.token,type:t,payload:makers[t]()})],{type:'text/plain'}))}catch(e){}}})})}
window.Sync={register:function(type,fn){makers[type]=fn},changed:changed,mount:mount,syncNow:syncNow};
})();
