(function(){
'use strict';
var KEY='careerJobStatus.v1',MKEY='careerManualJobs.v1',PKEY='careerPeople.v1';
var CATS=[['','All types'],['consult','Consulting'],['energy','Energy / climate'],['inhouse','In-house']];
var REGIONS=[['mine','My locations'],['core','NCR + Bengaluru'],['india','All India'],['abroad','Abroad'],['','Everywhere']];
var STATUSES=['','Saved','Referral asked','Applied','Interview','Offer','Skip','Stale'];
var REGION_NAME={ncr:'Delhi NCR',blr:'Bengaluru',india:'India',hub:'Gulf / Singapore / London',remote:'Remote',abroad:'Abroad',unknown:''};
var CAT_BADGE={consult:'Consulting',energy:'Energy',inhouse:'In-house',other:'Other'};
var LEVEL_NAME={target:'AD / Principal level',near:'Manager level',above:'Partner level'};
var st={};try{st=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
var manual=[];try{manual=JSON.parse(localStorage.getItem(MKEY))||[]}catch(e){}
function saveManual(){try{localStorage.setItem(MKEY,JSON.stringify(manual))}catch(e){}}
var f={cat:'',region:'mine',q:'',fresh:false,hideNear:false,hideSkip:true,hideStale:true,closed:false,mine:false,wide:false,li:false,sort:'score',dir:-1};
var firms=[],tierOf={},ff='';
var PAGE=50,page=1,data={jobs:[],sources:[]};
var $=function(id){return document.getElementById(id)};
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function safeUrl(u){return /^https?:\/\//i.test(u||'')?u:null}
function ext(a){a.target='_blank';a.rel='noopener noreferrer';return a}
function save(){try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}if(window.Sync)Sync.changed('jobs')}
if(window.Sync)Sync.register('jobs',function(){var by={};data.jobs.forEach(function(j){by[j.id]=j});
  return {jobs:Object.keys(st).map(function(id){var j=by[id]||{};return {id:id,status:st[id],company:j.company||'',title:j.title||'',category:j.category||'',location:j.location||'',url:safeUrl(j.url)||''}})}});
function ageOf(j){return daysAgo(j.posted||j.first_seen)}
function daysAgo(s){if(!s)return 9999;var d=new Date(s);return isNaN(d)?9999:(Date.now()-d.getTime())/864e5}

// ---- same rules as scripts/fetch_jobs.py, for roles you add by hand
var R={ncr:/gurgaon|gurugram|noida|new delhi|delhi|\bncr\b|faridabad/i,blr:/bengaluru|bangalore/i,india:/india|mumbai|pune|hyderabad|chennai|kolkata|ahmedabad|kochi|jaipur|chandigarh|vadodara|lucknow|ludhiana|guntur|vellore|bihar|patna|indore|bhopal|nagpur|surat|coimbatore|visakhapatnam|vizag|bhubaneswar|goa|thiruvananthapuram|trivandrum|mysuru|mysore|kerala|karnataka|maharashtra|tamil nadu|gujarat|punjab|uttar pradesh|rajasthan|telangana|haryana|andhra|odisha|madhya pradesh|west bengal|dehradun|kanpur|raipur|ranchi|guwahati/i,
  hub:/dubai|abu dhabi|\buae\b|united arab emirates|riyadh|jeddah|dammam|saudi|\bksa\b|doha|qatar|singapore|london|united kingdom|\buk\b/i,remote:/remote|anywhere|distributed|global|worldwide|work from home|wfh/i};
function regionOf(l){l=l||'';if(R.ncr.test(l))return 'ncr';if(R.blr.test(l))return 'blr';if(R.india.test(l))return 'india';if(R.hub.test(l))return 'hub';if(R.remote.test(l))return 'remote';return l.trim()?'abroad':'unknown'}
function levelOf(t){t=(t||'').replace(/cfo advisory|ceo office/ig,' ');if(/associate partner|expert partner|chief of staff/i.test(t))return 'target';
  if(/(assistant|asst\.?) (program |project |product )?manager|associate manager|deputy manager|\bapm\b/i.test(t))return 'junior';
  if(/\bpartner\b|managing director|\bsvp\b|\bevp\b|senior vice president|executive vice president|chief (?!of staff)\w+ officer|\bceo\b|\bcfo\b|\bcoo\b/i.test(t))return 'above';
  if(/associate director|\bprincipal\b|\bdirector\b|vice president|\bvp\b|\bavp\b|head of|\bhead\b|general manager/i.test(t))return 'target';
  if(/senior manager|engagement manager|project leader|case team leader|\bmanager\b|\blead\b/i.test(t))return 'near';
  if(/\bintern(ship)?\b|\bgraduate\b|\btrainee\b|\bjunior\b|\banalyst\b|\bassociate\b|\bconsultant\b|\bexecutive\b|\bspecialist\b/i.test(t))return 'junior';return 'unknown'}
var SECTOR=/energy|power|utilit|oil|gas\b|lng|renewable|solar|wind|hydrogen|climate|sustainab|decarboni|net[ -]zero|carbon|esg|metal|mining|steel|alumin|chemical|industrial|manufactur|infrastructure|cleantech|transition|battery|storage|mobility|\bev\b|natural resources/i;
function scoreOf(j){var s=35+(({target:25,near:8,above:-5})[j.level]||0)+(({ncr:25,blr:25,india:10,hub:18,remote:6,abroad:-5})[j.region]||0);
  if(SECTOR.test(j.title))s+=12;else if(j.category==='inhouse')s+=8;if(tierOf[(j.company||'').toLowerCase()]==='dream')s+=10;return Math.max(0,Math.min(100,s))}

// ---- target firms panel
function peopleAt(name,short){var p=[];try{p=JSON.parse(localStorage.getItem(PKEY))||[]}catch(e){}
  var a=(name||'').toLowerCase(),b=(short||'').toLowerCase();return p.filter(function(x){var fm=(x.firm||'').toLowerCase();return fm&&(fm===a||(b&&fm===b)||fm.indexOf(a)>-1||a.indexOf(fm)>-1)}).length}
function firmPanel(){
  var fh=$('firmFilters');fh.innerHTML='';var w=el('span','seg');w.setAttribute('role','group');w.setAttribute('aria-label','Firm type');
  CATS.forEach(function(c){var b=el('button',ff===c[0]?'on':'',c[0]?c[1]:'All firms');b.type='button';b.setAttribute('aria-pressed',ff===c[0]);b.onclick=function(){ff=c[0];firmPanel()};w.appendChild(b)});fh.appendChild(w);
  var box=$('firms');box.innerHTML='';
  var list=firms.filter(function(x){return !ff||x.type===ff}).slice().sort(function(a,b){return (a.tier==='dream'?0:1)-(b.tier==='dream'?0:1)||a.name.localeCompare(b.name)});
  if(!list.length){box.appendChild(el('p','mute st','No firms in site/data/firms.json yet.'));return}
  var g=el('div','firmgrid');
  list.forEach(function(x){
    var c=el('div','firm'+(x.tier==='dream'?' dream':''));var h=el('div','firm-h');h.appendChild(el('b','',x.name));
    if(x.tier==='dream'){var s=el('span','badge b-dream','Dream');h.appendChild(s)}h.appendChild(el('span','badge b-'+x.type,CAT_BADGE[x.type]||''));c.appendChild(h);
    if(x.note)c.appendChild(el('div','mute st',x.note));
    var l=el('div','links sm'),nm=x.short||x.name,loc=x.abroad?'':'&location=India';
    if(safeUrl(x.careers)){var a=ext(el('a','','Careers page'));a.href=x.careers;l.appendChild(a)}
    var q=encodeURIComponent(x.name+' careers '+(x.type==='inhouse'?'strategy director':'principal associate director')+(x.abroad?'':' India'));
    var gl=ext(el('a','',x.careers?'Google':'Find careers page'));gl.href='https://www.google.com/search?q='+q;l.appendChild(gl);
    var li=ext(el('a','','LinkedIn roles'));li.href='https://www.linkedin.com/jobs/search/?keywords='+encodeURIComponent(nm+(x.type==='inhouse'?' strategy':''))+loc+'&sortBy=DD';l.appendChild(li);
    var n=peopleAt(x.name,x.short),pp=el('a','',n?n+' contact'+(n>1?'s':''):'Add a contact');pp.href='people.html?firm='+encodeURIComponent(x.name);l.appendChild(pp);
    c.appendChild(l);g.appendChild(c)});
  box.appendChild(g)}

// ---- filters
function chips(host,list,key,label){var w=el('span','seg');w.setAttribute('role','group');w.setAttribute('aria-label',label);list.forEach(function(x){var b=el('button',f[key]===x[0]?'on':'',x[1]);b.type='button';b.setAttribute('aria-pressed',f[key]===x[0]);b.onclick=function(){f[key]=x[0];draw()};w.appendChild(b)});host.appendChild(w)}
function toggle(host,key,label){var b=el('button','chip'+(f[key]?' on':''),label);b.type='button';b.setAttribute('aria-pressed',!!f[key]);b.onclick=function(){f[key]=!f[key];draw()};host.appendChild(b)}
function filters(){var h=$('filters');h.innerHTML='';chips(h,CATS,'cat','Role type');chips(h,REGIONS,'region','Location');
  toggle(h,'fresh','New in 7 days');toggle(h,'wide','Broader roles');toggle(h,'hideNear','Hide manager-level');toggle(h,'hideSkip','Hide skipped');toggle(h,'hideStale','Hide stale');toggle(h,'closed','Show closed');toggle(h,'li','LinkedIn only');toggle(h,'mine','Added by me only');
  var q=el('input');q.type='search';q.placeholder='Search company or role';q.setAttribute('aria-label','Search company or role');q.value=f.q;q.oninput=function(){f.q=q.value;page=1;rows()};h.appendChild(q)}
function inRegion(r){switch(f.region){case 'mine':return r==='ncr'||r==='blr'||r==='hub'||r==='remote';case 'core':return r==='ncr'||r==='blr';case 'india':return r==='ncr'||r==='blr'||r==='india';case 'abroad':return r==='hub'||r==='abroad';default:return true}}
function pass(j){
  if(f.mine&&!j.manual)return false;
  if(f.li&&j.source!=='linkedin'&&!/linkedin\.com/.test(j.url||''))return false;
  if(!f.closed&&j.closed_on)return false;
  if(!j.manual){
    if(f.cat&&j.category!==f.cat)return false;
    if(!inRegion(j.region))return false;
    if(j.wide&&!f.wide)return false;
    if(f.hideNear&&j.level==='near')return false;
    if(f.fresh&&ageOf(j)>7)return false}
  if(f.hideSkip&&st[j.id]==='Skip')return false;
  if(f.hideStale&&st[j.id]==='Stale')return false;
  if(f.q){var s=(j.company+' '+j.title+' '+j.location).toLowerCase();if(s.indexOf(f.q.toLowerCase())<0)return false}return true}
function rows(){
  var body=$('rows');body.innerHTML='';sortHdr();
  var list=data.jobs.filter(pass).sort(function(a,b){var x=a[f.sort],y=b[f.sort];
    if(f.sort==='score'&&!!a.manual!==!!b.manual)return a.manual?-1:1;
    if(f.sort==='first_seen'){x=ageOf(a);y=ageOf(b);return (x-y)*-f.dir}
    if(typeof x==='string')return x.localeCompare(y)*f.dir;return ((x||0)-(y||0))*f.dir});
  var pages=Math.max(1,Math.ceil(list.length/PAGE));if(page>pages)page=pages;var start=(page-1)*PAGE;
  list.slice(start,start+PAGE).forEach(function(j,ix){
    var s0=st[j.id]||'';var tr=el('tr',(s0==='Skip'||s0==='Stale'?'skip ':'')+(s0==='Applied'||s0==='Interview'||s0==='Offer'?'applied':''));
    tr.appendChild(el('td','no',start+ix+1));
    var sc=el('td','score'),pl=el('span','pill'+(j.score>=75?' hi':j.score>=60?' mid':''),j.score!=null?j.score:'–');pl.title='Fit score';sc.appendChild(pl);tr.appendChild(sc);
    var c=el('td','co');c.appendChild(el('div','',j.company));
    if(tierOf[(j.company||'').toLowerCase()]==='dream')c.appendChild(el('span','badge b-dream','Dream'));
    if(j.manual){var eb=el('button','link st','Added by me · Edit');eb.type='button';eb.onclick=function(){openDlg(j)};c.appendChild(eb)}
    else if(j.curated)c.appendChild(el('div','mute st','from curated list'));
    else if(j.live)c.appendChild(el('div','mute st','followed board, live'));
    else if(j.source==='linkedin')c.appendChild(el('span','badge b-li','LinkedIn'));
    tr.appendChild(c);
    var r=el('td'),u=safeUrl(j.url),t;if(u){t=ext(el('a','',j.title));t.href=u}else t=el('span','',j.title);
    r.appendChild(t);if(CAT_BADGE[j.category]){r.appendChild(document.createTextNode(' '));r.appendChild(el('span','badge b-'+j.category,CAT_BADGE[j.category]))}
    var sub=[];if(LEVEL_NAME[j.level])sub.push(LEVEL_NAME[j.level]);if(j.wide)sub.push('Broader match');if(j.note)sub.push(j.note);if(sub.length)r.appendChild(el('div','mute st',sub.join(' · ')));
    var mg=el('a','st','Draft a message');mg.href='messages.html?job='+encodeURIComponent(j.id);r.appendChild(el('div','')).appendChild(mg);tr.appendChild(r);
    var lo=el('td','where',j.location||'–');if(REGION_NAME[j.region]&&j.region!=='abroad')lo.title=REGION_NAME[j.region];tr.appendChild(lo);
    var d=ageOf(j),ag=el('td','st mute',(j.closed_on?'closed ':'')+(d>9000?'–':(j.posted?(j.source==='greenhouse'?'updated ':''):'seen ')+(d<1?'today':Math.floor(d)+'d ago')));
    ag.title=j.posted?'Date on the posting ('+String(j.posted).slice(0,10)+')':'First seen by this tracker; the posting date is unknown';tr.appendChild(ag);
    var m=el('td','status'),s=el('select','stsel');s.setAttribute('aria-label','Status for '+j.company+', '+j.title);STATUSES.forEach(function(x){var o=el('option','',x||'–');o.value=x;s.appendChild(o)});s.value=s0;s.dataset.v=s.value;
    s.onchange=function(){if(s.value)st[j.id]=s.value;else delete st[j.id];save();rows()};m.appendChild(s);tr.appendChild(m);
    body.appendChild(tr)});
  if(!list.length){var tr=el('tr','empty-row'),td=el('td','',data.jobs.length?'No roles match these filters. Try "Everywhere", or untick Hide skipped / Hide stale.':'No roles yet. The feed fills in after the first refresh; meanwhile check the Target firms panel below and add roles with + Add a role.');td.colSpan=7;tr.appendChild(td);body.appendChild(tr)}
  $('count').textContent=list.length?('Showing '+(start+1)+'-'+Math.min(start+PAGE,list.length)+' of '+list.length+' matching roles ('+data.jobs.length+' in total)'):'0 roles match';
  pager($('pagerTop'),pages,false);pager($('pagerBot'),pages,true);
  var all=data.jobs,open=all.filter(function(j){return !j.closed_on}),by=function(x){return all.filter(function(j){return st[j.id]===x}).length},h=$('stats');h.innerHTML='';
  [['Open roles',open.length,''],['In my locations',open.filter(function(j){return j.region==='ncr'||j.region==='blr'||j.region==='hub'}).length,''],['Applied',by('Applied'),by('Applied')?'ok':''],['Interviews',by('Interview'),by('Interview')?'ok':'']].forEach(function(x){var d=el('div','stat '+x[2]);d.appendChild(el('b','',x[1]));d.appendChild(el('span','',x[0]));h.appendChild(d)})}
function go(n,scroll){page=n;rows();if(scroll)window.scrollTo({top:0,behavior:'smooth'});else $('tbl').scrollTop=0}
function pager(h,pages,bottom){h.innerHTML='';h.hidden=pages<2;if(pages<2)return;
  function b(label,n,dis,on,aria){var x=el('button',on?'on':'',label);x.type='button';x.disabled=!!dis;if(aria)x.setAttribute('aria-label',aria);if(on)x.setAttribute('aria-current','page');x.onclick=function(){go(n,bottom)};return x}
  h.appendChild(el('span','mute st','Page '+page+' of '+pages));
  var w=el('span','pn');w.appendChild(b('‹ Prev',page-1,page===1,false,'Previous page'));
  var last=0;for(var n=1;n<=pages;n++){if(n===1||n===pages||Math.abs(n-page)<=1){if(last&&n-last>1)w.appendChild(el('span','gap','…'));w.appendChild(b(String(n),n,false,n===page,'Page '+n));last=n}}
  w.appendChild(b('Next ›',page+1,page===pages,false,'Next page'));h.appendChild(w)}
function sortHdr(){document.querySelectorAll('th[data-k]').forEach(function(th){var on=th.dataset.k===f.sort;if(on)th.setAttribute('aria-sort',f.dir>0?'ascending':'descending');else th.removeAttribute('aria-sort');th.querySelector('.arr').textContent=on?(f.dir>0?'▲':'▼'):''})}
function sources(){var h=$('src');h.innerHTML='';
  if(!data.sources||!data.sources.length){h.textContent='No live sources have run yet. They run twice a day in GitHub Actions.';return}
  data.sources.forEach(function(s){h.appendChild(el('div',s.status==='ok'?'':(s.status==='error'?'err':'mute'),s.name+' ('+s.ats+'): '+s.status+(s.status==='ok'?', '+s.count+' roles kept':'')+(s.error?' - '+s.error:'')))})}
function draw(){page=1;filters();rows()}
document.querySelectorAll('th[data-k]').forEach(function(th){th.querySelector('button').onclick=function(){var k=th.dataset.k;if(f.sort===k)f.dir=-f.dir;else{f.sort=k;f.dir=(k==='company'||k==='title'||k==='location')?1:-1}page=1;rows()}});
var exp=el('button','ghost','Export statuses');exp.type='button';exp.title='Download your statuses and added roles as a backup';document.querySelector('.bar').appendChild(exp);
exp.onclick=function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({statuses:st,added:manual},null,2)],{type:'application/json'}));a.download='job-statuses.json';a.click();setTimeout(function(){URL.revokeObjectURL(a.href)},500)};

// ---- add / edit a role you found elsewhere (kept in this browser only)
var dlg=$('mdlg'),mEdit=null;
function openDlg(job,pre){mEdit=job||null;var v=job||pre||{};$('mt').textContent=job?'Edit role':'Add a role';
  $('mco').value=v.company||'';$('mti').value=v.title||'';$('mlo').value=v.location||'';$('mur').value=v.url||'';$('mfmsg').dataset.msg||($('mfmsg').dataset.msg=$('mfmsg').textContent);$('mfmsg').textContent=$('mfmsg').dataset.msg;
  $('mcat').value=v.category||'consult';$('mde').value=v.desc||'';$('mno').value=v.note||'';
  $('mdel').style.display=job?'':'none';$('merr').textContent='';dlg.showModal();(v.company?$('mti'):$('mur')).focus()}
function uid(){return (window.crypto&&crypto.randomUUID)?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)}
$('addJob').onclick=function(){openDlg(null)};
document.querySelectorAll('[data-add]').forEach(function(b){b.onclick=function(){openDlg(null)}});
$('mcancel').onclick=function(){dlg.close()};
$('mco').onchange=function(){var v=$('mco').value.trim().toLowerCase(),fm=firms.find(function(x){return x.name.toLowerCase()===v||(x.short||'').toLowerCase()===v});if(fm&&!mEdit)$('mcat').value=fm.type};
$('mdel').onclick=function(){if(mEdit&&confirm('Delete this role you added?')){manual=manual.filter(function(x){return x.id!==mEdit.id});data.jobs=data.jobs.filter(function(x){return x.id!==mEdit.id});delete st[mEdit.id];saveManual();save();dlg.close();draw()}};
$('mform').onsubmit=function(e){e.preventDefault();
  var co=$('mco').value.trim(),ti=$('mti').value.trim(),url=$('mur').value.trim();
  if(!co||!ti){$('merr').textContent='Company and role are required.';return}
  if(url&&!safeUrl(url)){$('merr').textContent='The link must start with http:// or https://';return}
  var lo=$('mlo').value.trim();
  var rec={id:mEdit?mEdit.id:'manual:'+uid(),manual:true,company:co,title:ti,location:lo,url:url,category:$('mcat').value,region:regionOf(lo),level:levelOf(ti),
    first_seen:mEdit?mEdit.first_seen:new Date().toISOString(),posted:'',source:'manual',curated:false,desc:$('mde').value.trim().slice(0,12000),note:$('mno').value.trim().slice(0,300)};
  rec.score=scoreOf(rec);if(mEdit&&mEdit.fromLive)rec.fromLive=mEdit.fromLive;
  if(mEdit){manual=manual.map(function(x){return x.id===rec.id?rec:x});data.jobs=data.jobs.map(function(x){return x.id===rec.id?rec:x})}
  else{manual.unshift(rec);data.jobs.unshift(rec)}
  saveManual();dlg.close();f.mine=false;draw();if(window.Sync)Sync.changed('jobs')};
// ---- a role sent by the "Send to tracker" bookmark: jobs.html#add=<json>
function fromHash(){var m=location.hash.match(/^#add=(.+)$/);if(!m)return;var pre;try{pre=JSON.parse(decodeURIComponent(m[1]))}catch(e){return}
  history.replaceState(null,'',location.pathname+location.search);if(!pre||typeof pre!=='object')return;
  var S=function(v,n){return String(v==null?'':v).replace(/\s+/g,' ').trim().slice(0,n)},url=safeUrl(pre.url)?String(pre.url).slice(0,500):'',host='';try{host=new URL(url).hostname.replace(/^www\./,'')}catch(e){}
  var o={company:S(pre.company,120),title:S(pre.title,200),location:S(pre.location,120),url:url,desc:String(pre.desc||'').slice(0,12000),note:host?'Sent from '+(/linkedin/.test(host)?'LinkedIn':host):''};
  var n=o.company.toLowerCase(),fm=firms.find(function(x){return x.name.toLowerCase()===n||(x.short||'').toLowerCase()===n});
  o.category=fm?fm.type:(/consult|advisory|advisors|partners\b/i.test(o.company)?'consult':'inhouse');
  var dup=url&&data.jobs.find(function(j){return j.url===url});openDlg(null,o);if(dup)$('merr').textContent='Already in your tracker: '+dup.company+', '+dup.title+'. Cancel to keep just that one.'}
window.addEventListener('hashchange',fromHash);

// ---- used by jobsearch.js: add-form prefill and rows from boards you follow
var live=[];
window.Jobs={regionOf:regionOf,levelOf:levelOf,scoreOf:scoreOf,firms:function(){return firms},
  add:function(pre){openDlg(null,pre)},
  have:function(url){return data.jobs.some(function(j){return j.url&&j.url===url})},
  setLive:function(list){var urls={};data.jobs.forEach(function(j){if(!j.live&&j.url)urls[j.url]=1});
    data.jobs=data.jobs.filter(function(j){return !j.live});live=list.filter(function(j){return !urls[j.url]});
    live.forEach(function(j){j.score=scoreOf(j)-(j.wide?15:0)});data.jobs=data.jobs.concat(live);rows()}};
if(window.Sync)Sync.mount(document.querySelector('.bar'));if(window.Theme)Theme.mount(document.querySelector('.bar'));
fetch('data/firms.json',{cache:'no-cache'}).then(function(r){return r.json()}).then(function(d){firms=d.firms||[];
  firms.forEach(function(x){tierOf[x.name.toLowerCase()]=x.tier;if(x.short)tierOf[x.short.toLowerCase()]=x.tier});
  var dl=$('firmNames');firms.forEach(function(x){var o=el('option');o.value=x.name;dl.appendChild(o)});
  manual.forEach(function(j){j.score=scoreOf(j)});firmPanel();rows();fromHash()}).catch(function(){$('firms').textContent='Could not load data/firms.json.';fromHash()});
fetch('data/jobs.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(j){data=j;data.jobs=manual.concat(data.jobs||[]).concat(live);
  var nli=(j.jobs||[]).filter(function(x){return x.source==='linkedin'}).length;$('gen').textContent=j.generated_at?'Feed updated '+j.generated_at.slice(0,16).replace('T',' ')+' UTC'+(j.linkedin_ran_at?'; LinkedIn searches '+j.linkedin_ran_at.slice(0,16).replace('T',' ')+' UTC ('+nli+' roles, tick LinkedIn only to see them)':'')+'. Fit score is a sorting aid, not a verdict.':'';draw();sources()})
 .catch(function(e){data={jobs:manual.slice(),sources:[]};$('gen').textContent='Could not load data/jobs.json ('+e.message+'). If you opened the file directly, serve the folder (python3 -m http.server).';draw()});
})();
