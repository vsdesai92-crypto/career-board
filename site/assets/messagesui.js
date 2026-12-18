(function(){
'use strict';
var M=window.Messages,$=function(i){return document.getElementById(i)};
var BK='careerBaselines.v1',AK='careerClaude.v1',PK='careerPeople.v1',JK='careerManualJobs.v1',SK='careerMsgSearch.v1';
var SLOTS={consulting:'Consulting',inhouse:'In-house strategy'};
var DEFAULT_SEARCH='Associate Director or Principal roles in strategy consulting and corporate strategy, in energy, climate and industrials, based in Delhi NCR or Bengaluru, or in the Gulf, Singapore or London';
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function jget(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
function jset(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function plusDays(n){var d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
var base=jget(BK,{}),people=jget(PK,[]),api=jget(AK,{key:'',model:'claude-sonnet-5-5',on:false});
var qs=new URLSearchParams(location.search);
var type=qs.get('type')||'cover',active=base.consulting?'consulting':(base.inhouse?'inhouse':'consulting'),job=null,feed={jobs:null,jds:{}},edited=false;

// ---- message type
function paintTypes(){var h=$('tseg');h.innerHTML='';M.TYPES.forEach(function(t){var b=el('button',t.k===type?'on':'',t.label);b.type='button';b.setAttribute('aria-pressed',t.k===type);b.onclick=function(){type=t.k;paintTypes();auto()};h.appendChild(b)});
  var t=M.TYPES.filter(function(x){return x.k===type})[0];$('tdesc').textContent=t?t.desc+' Aim for '+t.words+' words or fewer.':''}

// ---- baseline
function paintBase(){document.querySelectorAll('#bseg button').forEach(function(b){var k=b.dataset.b;b.classList.toggle('on',k===active);b.setAttribute('aria-pressed',k===active);b.textContent=SLOTS[k]+(base[k]?'':' (not loaded)')});
  var s=$('bstat');s.innerHTML='';if(base[active])s.textContent='Using your '+SLOTS[active]+' baseline.';else{s.appendChild(document.createTextNode('No baseline in this browser yet. Import it once on the '));var a=el('a','','Resume page');a.href='resume.html';s.appendChild(a);s.appendChild(document.createTextNode('.'))}}
document.querySelectorAll('#bseg button').forEach(function(b){b.onclick=function(){active=b.dataset.b;paintBase();auto()}});

// ---- person
function paintPeople(){var s=$('per');people.forEach(function(p){var o=el('option','',p.name+(p.firm?' ('+p.firm+')':''));o.value=p.id;s.appendChild(o)})}
(function(){var s=$('prel');var o=el('option','','Not stated');o.value='';s.appendChild(o);Object.keys(M.CONNECT).concat(['Headhunter','Cold contact','Other']).forEach(function(r){var x=el('option','',r);x.value=r;s.appendChild(x)})})();
function person(){var id=$('per').value;for(var i=0;i<people.length;i++)if(people[i].id===id)return people[i];return null}
$('per').onchange=function(){var p=person();if(p){$('pfn').value=(p.name||'').split(/\s+/)[0];$('prel').value=M.CONNECT[p.rel]||p.rel==='Headhunter'||p.rel==='Cold contact'||p.rel==='Other'?p.rel:'';
    if(p.rel==='Headhunter'&&type==='cover'){type='headhunter';paintTypes()}
    if(p.job&&(!job||job.id!==p.job))loadFeed().then(function(){var j=byId(p.job);if(j)pick(j)})}
  $('logit').disabled=!p||!$('out').value.trim();auto()};
['pfn','prel'].forEach(function(i){$(i).oninput=auto;$(i).onchange=auto});

// ---- role picker
function loadFeed(){
  if(feed.jobs)return Promise.resolve();
  return Promise.all([fetch('data/jobs.json').then(function(r){return r.json()}).catch(function(){return {jobs:[]}}),fetch('data/jds.json').then(function(r){return r.ok?r.json():{jds:{}}}).catch(function(){return {jds:{}}})])
   .then(function(a){var m=jget(JK,[]);feed.jds=a[1].jds||{};m.forEach(function(x){if(x.desc)feed.jds[x.id]=x.desc});feed.jobs=m.concat(a[0].jobs||[])});
}
function byId(id){var a=feed.jobs||[];for(var i=0;i<a.length;i++)if(a[i].id===id)return a[i];return null}
function results(){
  var q=$('jq').value.trim().toLowerCase(),L=$('jlist');L.innerHTML='';if(!feed.jobs)return;
  var list=feed.jobs.filter(function(j){return !j.closed_on&&(!q||(j.company+' '+j.title+' '+(j.location||'')).toLowerCase().indexOf(q)>-1)}).sort(function(a,b){return (b.score||0)-(a.score||0)});
  var total=list.length;list.slice(0,8).forEach(function(j){var li=el('li'),b=el('button','',j.company+' · '+j.title);b.type='button';b.setAttribute('role','option');
    b.appendChild(el('small',' mute',' '+(j.location||'')+(feed.jds[j.id]?' · description saved':'')));b.onclick=function(){pick(j)};li.appendChild(b);L.appendChild(li)});
  if(!total)L.appendChild(el('li','mute st',feed.jobs.length?'No role matches. Type the company and role below instead.':'No roles in the tracker yet. Type the company and role below, and paste the posting.'));
  else if(total>8)L.appendChild(el('li','mute st',(total-8)+' more. Type to narrow down.'))}
function pick(j){job=j;$('jlist').innerHTML='';$('jq').value='';$('jco').value=j.company||'';$('jti').value=j.title||'';if(feed.jds[j.id])$('jd').value=feed.jds[j.id];
  var k=j.category==='inhouse'?'inhouse':'consulting';if(base[k])active=k;paintBase();auto()}
$('jq').onfocus=function(){loadFeed().then(results)};$('jq').oninput=function(){loadFeed().then(results)};
['jco','jti'].forEach(function(i){$(i).oninput=function(){if(job&&($('jco').value!==job.company||$('jti').value!==job.title))job=null;auto()}});
$('jd').oninput=auto;$('why').oninput=auto;$('extra').oninput=auto;
$('search').value=jget(SK,DEFAULT_SEARCH);$('search').oninput=function(){jset(SK,$('search').value);auto()};

// ---- write
function ctx(){var p=person();return {type:type,baseline:base[active]&&base[active].data,jd:$('jd').value,
  job:{company:$('jco').value.trim(),title:$('jti').value.trim(),url:job&&/^https?:\/\//i.test(job.url||'')?job.url:''},
  person:{first:$('pfn').value.trim(),rel:$('prel').value||(p&&p.rel)||''},why:$('why').value,extra:$('extra').value,search:$('search').value}}
function useClaude(){api=jget(AK,api);return !!(api.msgs&&api.key)}
function ready(){return !!(base[active])}
function notes(text,c,mode){
  var n=$('onotes');n.innerHTML='';var t=M.TYPES.filter(function(x){return x.k===type})[0],w=M.words(text);
  $('ostat').textContent=(mode?'Written '+mode+'. ':'')+w+' words'+(t&&w>t.words?' (over the '+t.words+'-word aim; trim it)':'')+'.';
  var ph=M.placeholders(text);if(ph.length)n.appendChild(el('li','err','Fill in before sending: '+ph.join(' ')));
  M.checkNumbers(text,c).forEach(function(x){n.appendChild(el('li','err','Check: the number "'+x+'" is not in your baseline or the posting.'))});
  if(!c.job.company&&type!=='headhunter')n.appendChild(el('li','mute','No role picked: the draft has [firm] and [role] placeholders.'));
  if(!c.jd.trim()&&type!=='followup')n.appendChild(el('li','mute','No job description: the examples are your strongest results overall, not the ones closest to this posting.'))}
function write(){
  if(!ready()){paintBase();$('ostat').textContent='Import a baseline on the Resume page first.';return}
  var c=ctx();
  if(useClaude()){$('ostat').textContent='Asking Claude…';$('gen').disabled=true;
    M.callClaude(api,c).then(function(t){$('out').value=t;edited=false;notes(t,c,'with Claude')})
     .catch(function(e){var t=M.compose(c);$('out').value=t;edited=false;notes(t,c,'offline');$('onotes').insertBefore(el('li','err','Claude failed ('+e.message+'); this is the offline draft.'),$('onotes').firstChild)})
     .then(function(){$('gen').disabled=false;$('copy').disabled=false;$('logit').disabled=!person()})}
  else{var t=M.compose(c);$('out').value=t;edited=false;notes(t,c,'offline');$('copy').disabled=false;$('logit').disabled=!person()}}
// Offline drafts follow your edits to the fields, until you edit the draft itself.
function auto(){$('gen').disabled=!ready();if(!ready())return;if(useClaude()){$('gen').textContent='Write with Claude';return}$('gen').textContent='Rewrite';if(!edited)write()}
$('gen').onclick=write;
$('out').oninput=function(){edited=true;var t=$('out').value;$('copy').disabled=!t.trim();$('logit').disabled=!person()||!t.trim();notes(t,ctx(),'')};
$('copy').onclick=function(){var t=$('out').value;function ok(){$('copy').textContent='Copied';setTimeout(function(){$('copy').textContent='Copy'},1500)}
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok,function(){$('out').select();document.execCommand('copy');ok()});else{$('out').select();document.execCommand('copy');ok()}};
$('logit').onclick=function(){var p=person();if(!p)return;people=jget(PK,[]);var q=people.filter(function(x){return x.id===p.id})[0];if(!q)return;
  q.last=today();if(type!=='thanks')q.next=plusDays(type==='followup'?10:7);
  if(type==='referral')q.stage='Referral asked';else if(!q.stage||q.stage==='To contact')q.stage='Messaged';
  if(job&&!q.job)q.job=job.id;q.notes=((q.notes?q.notes+'\n':'')+today()+': sent '+(M.TYPES.filter(function(x){return x.k===type})[0]||{}).label+(job?' about '+job.company+' · '+job.title:'')).slice(-1500);
  jset(PK,people);$('logit').textContent='Logged';$('logit').disabled=true;setTimeout(function(){$('logit').textContent='Log as sent to this person'},2000)};

// ---- Claude toggle (key and model are set on the Resume page)
function paintApi(){api=jget(AK,api);$('aon').checked=!!api.msgs;$('akeyst').textContent=api.key?'An API key is saved in this browser (set on the Resume page).':'No API key yet. Add one on the Resume page under "Optional: rewrite with Claude".';$('aon').disabled=!api.key}
$('aon').onchange=function(){api=jget(AK,api);api.msgs=$('aon').checked;jset(AK,api);auto()};

paintTypes();paintBase();paintPeople();paintApi();
if(qs.get('person')){$('per').value=qs.get('person');$('per').onchange()}
if(qs.get('job'))loadFeed().then(function(){var j=byId(qs.get('job'));if(j)pick(j)});
auto();
if(window.Theme)Theme.mount(document.querySelector('.bar'));
})();
