/* Jobs page: the search builder, live search of a company's own job board (Greenhouse, Lever, Ashby),
   boards you follow, and "Fill in from link" in the Add a role form. Everything runs in the browser;
   these three job-board APIs allow it. Settings are kept in this browser only. */
(function(){
'use strict';
var SKEY='careerSearch.v2',FKEY='careerBoards.v1';
var $=function(id){return document.getElementById(id)};
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function ext(a){a.target='_blank';a.rel='noopener noreferrer';return a}
function load(k,d){try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}}
function store(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
var J=function(){return window.Jobs||{}};

// ---------------------------------------------------------------- search builder
var PRESETS=[
  ['Consulting: Associate Director / Principal','associate director consulting'],
  ['Principal, energy consulting','principal energy consulting'],
  ['Energy transition strategy','energy transition strategy'],
  ['Head of strategy','head of strategy'],
  ['Director, corporate strategy','director corporate strategy'],
  ['Corporate development / M&A','corporate development'],
  ['Business development director, energy','business development director energy'],
  ['Strategic partnerships','head of strategic partnerships'],
  ['Chief of Staff','chief of staff'],
  ['Strategy and transformation','strategy transformation director'],
  ['Sustainability / ESG strategy','sustainability strategy director'],
  ['Decarbonisation and net zero','decarbonisation director'],
  ['Renewables and power','renewable energy strategy director'],
  ['Oil, gas and LNG strategy','oil gas strategy director'],
  ['Hydrogen and new energies','hydrogen business development'],
  ['Industrials and manufacturing strategy','industrial strategy director'],
  ['Own keywords only','']];
// [label, LinkedIn location, Naukri slug, plain name for other sites, group]
var PLACES=[
  ['Delhi NCR','Delhi, India','delhi-ncr','Delhi NCR','in'],['Gurugram','Gurugram, Haryana, India','gurugram','Gurugram','in'],['Noida','Noida, Uttar Pradesh, India','noida','Noida','in'],
  ['Bengaluru','Bengaluru, Karnataka, India','bengaluru','Bengaluru','in'],['Mumbai','Mumbai, Maharashtra, India','mumbai','Mumbai','in'],['Pune','Pune, Maharashtra, India','pune','Pune','in'],
  ['Hyderabad','Hyderabad, Telangana, India','hyderabad','Hyderabad','in'],['Anywhere in India','India','india','India','in'],
  ['Dubai','Dubai, United Arab Emirates','dubai','Dubai','gulf'],['Abu Dhabi','Abu Dhabi, United Arab Emirates','abu-dhabi','Abu Dhabi','gulf'],['Riyadh','Riyadh, Saudi Arabia','riyadh','Riyadh','gulf'],
  ['Doha','Doha, Qatar','doha','Doha','gulf'],['Singapore','Singapore','singapore','Singapore','intl'],['London','London, England, United Kingdom','london','London','intl'],['Remote','Worldwide','','remote','intl']];
// [key, label, url(q, place, opts), which place groups it suits]
function g(q){return 'https://www.google.com/search?q='+encodeURIComponent(q)}
function slug(s){return s.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
var SITES=[
  ['linkedin','LinkedIn',function(q,p,o){return 'https://www.linkedin.com/jobs/search/?keywords='+encodeURIComponent(q)+'&location='+encodeURIComponent(p[1])+(o.week?'&f_TPR=r604800':'')+(o.senior?'&f_E=4%2C5%2C6':'')+(p[0]==='Remote'?'&f_WT=2':'')+'&sortBy=DD'},'in gulf intl'],
  ['naukri','Naukri',function(q,p,o){return 'https://www.naukri.com/'+slug(q)+'-jobs'+(p[2]?'-in-'+p[2]:'')+'?experience='+(o.senior?'12':'10')+(o.week?'&jobAge=7':'')},'in'],
  ['iimjobs','iimjobs',function(q,p,o){return g('site:iimjobs.com '+q+' '+p[3])+(o.week?'&tbs=qdr:w':'')},'in'],
  ['indeed','Indeed',function(q,p,o){var host=p[4]==='gulf'?(/Riyadh/.test(p[0])?'sa.indeed.com':/Doha/.test(p[0])?'qa.indeed.com':'ae.indeed.com'):p[0]==='Singapore'?'sg.indeed.com':p[0]==='London'?'uk.indeed.com':'in.indeed.com';
    return 'https://'+host+'/jobs?q='+encodeURIComponent(q)+'&l='+encodeURIComponent(p[0]==='Remote'?'remote':p[3])+(o.week?'&fromage=7':'&fromage=14')+'&sort=date'},'in gulf intl'],
  ['foundit','foundit',function(q,p){return 'https://www.foundit.in/srp/results?query='+encodeURIComponent(q)+'&locations='+encodeURIComponent(p[3])+'&experienceRanges=10~20'},'in'],
  ['instahyre','Instahyre',function(q,p,o){return g('site:instahyre.com '+q+' '+p[3])+(o.week?'&tbs=qdr:w':'')},'in'],
  ['gulf','Bayt / GulfTalent / Naukrigulf',function(q,p,o){return g('(site:bayt.com OR site:gulftalent.com OR site:naukrigulf.com) '+q+' '+p[3])+(o.week?'&tbs=qdr:w':'')},'gulf'],
  ['efc','eFinancialCareers',function(q,p){return 'https://www.efinancialcareers.com/jobs?q='+encodeURIComponent(q)+'&location='+encodeURIComponent(p[3])},'intl gulf'],
  ['google','Google Jobs',function(q,p){return 'https://www.google.com/search?q='+encodeURIComponent(q+' jobs '+(p[0]==='Remote'?'remote':'in '+p[3]))+'&ibp=htl;jobs'},'in gulf intl'],
  ['ats','Company careers sites',function(q,p,o){return g('(site:myworkdayjobs.com OR site:greenhouse.io OR site:lever.co OR site:ashbyhq.com OR site:successfactors.com OR site:taleo.net OR site:smartrecruiters.com OR site:oraclecloud.com) "'+q+'" '+(p[0]==='Remote'?'remote':p[3]))+(o.week?'&tbs=qdr:w':'&tbs=qdr:m')},'in gulf intl'],
  ['climate','Climate boards',function(q,p){return 'https://climatebase.org/jobs?q='+encodeURIComponent(q)+'&l='+encodeURIComponent(p[0]==='Remote'?'Remote':p[3])},'in gulf intl'],
  ['glassdoor','Glassdoor',function(q,p,o){return g('site:glassdoor.co.in OR site:glassdoor.com job-listing '+q+' '+p[3])+(o.week?'&tbs=qdr:w':'')},'in gulf intl']];
var OPTS=[['week','Past week only'],['senior','Senior filters']];
var S=load(SKEY,{preset:0,q:PRESETS[0][1],places:['Delhi NCR','Bengaluru'],sites:['linkedin','naukri','iimjobs','indeed','google','ats'],week:true,senior:true});
function saveS(){store(SKEY,S)}
function chipBtn(label,on,fn){var b=el('button','chip'+(on?' on':''),label);b.type='button';b.setAttribute('aria-pressed',!!on);b.onclick=fn;return b}
function multi(host,list,key,lab,val){host.innerHTML='';list.forEach(function(x){var v=val(x),on=S[key].indexOf(v)>-1;
  host.appendChild(chipBtn(lab(x),on,function(){var i=S[key].indexOf(v);if(i>-1)S[key].splice(i,1);else S[key].push(v);saveS();builder()}))})}
function builder(){
  var sel=$('sbPreset');if(!sel.options.length)PRESETS.forEach(function(p,i){var o=el('option','',p[0]);o.value=i;sel.appendChild(o)});
  sel.value=S.preset;if(document.activeElement!==$('sbQ'))$('sbQ').value=S.q;
  multi($('sbPlaces'),PLACES,'places',function(p){return p[0]},function(p){return p[0]});
  multi($('sbSites'),SITES,'sites',function(s){return s[1]},function(s){return s[0]});
  var oh=$('sbOpts');oh.innerHTML='';OPTS.forEach(function(o){oh.appendChild(chipBtn(o[1],S[o[0]],function(){S[o[0]]=!S[o[0]];saveS();builder()}))});
  var box=$('links');box.innerHTML='';var q=(S.q||'').trim();
  if(!q){box.appendChild(el('p','mute st','Type some keywords or pick a role.'));return}
  var places=PLACES.filter(function(p){return S.places.indexOf(p[0])>-1});
  if(!places.length){box.appendChild(el('p','mute st','Pick at least one place.'));return}
  var n=0;places.forEach(function(p){
    var sites=SITES.filter(function(s){return S.sites.indexOf(s[0])>-1&&s[3].split(' ').indexOf(p[4])>-1});
    var grp=el('div','linkgroup');grp.appendChild(el('h4','',p[0]));var w=el('div','links');
    sites.forEach(function(s){var a=ext(el('a','',s[1]));a.href=s[2](q,p,S);a.setAttribute('aria-label',q+', '+p[0]+', on '+s[1]+' (opens in a new tab)');w.appendChild(a);n++});
    if(!sites.length)w.appendChild(el('span','mute st','None of the chosen sites cover '+p[0]+'.'));
    grp.appendChild(w);box.appendChild(grp)});
  var all=el('p','mute st',n+' searches for "'+q+'". Naukri, iimjobs, foundit and Instahyre are shown for India only; Bayt / GulfTalent for the Gulf.');box.appendChild(all)}
$('sbPreset').onchange=function(){S.preset=+this.value;if(PRESETS[S.preset][1])S.q=PRESETS[S.preset][1];saveS();$('sbQ').value=S.q;builder()};
$('sbQ').oninput=function(){S.q=this.value;saveS();builder()};
builder();

// ---------------------------------------------------------------- reading job boards
function decode(html){var t=document.createElement('textarea');t.innerHTML=html||'';return t.value}
function text(html){if(!html)return '';var d=new DOMParser().parseFromString(html,'text/html');
  d.querySelectorAll('li').forEach(function(li){li.insertBefore(d.createTextNode('\n- '),li.firstChild)});
  d.querySelectorAll('p,br,h1,h2,h3,h4,div,ul,ol').forEach(function(x){x.appendChild(d.createTextNode('\n'))});
  return (d.body.textContent||'').replace(/[ \t\u00a0]+/g,' ').replace(/\n\s*\n\s*\n+/g,'\n\n').trim()}
function getJSON(u){return fetch(u).then(function(r){if(!r.ok){var e=new Error('HTTP '+r.status);e.status=r.status;throw e}return r.json()})}
// Each reader returns a list of {id,title,location,url,posted,desc}
var ATS={
  greenhouse:{name:'Greenhouse',list:function(t){return getJSON('https://boards-api.greenhouse.io/v1/boards/'+encodeURIComponent(t)+'/jobs?content=true').then(function(d){
      return (d.jobs||[]).map(function(j){return {id:String(j.id),title:j.title||'',location:(j.location||{}).name||'',url:j.absolute_url||'',posted:j.updated_at||'',desc:text(decode(j.content)),company:j.company_name||''}})})},
    one:function(t,id){return getJSON('https://boards-api.greenhouse.io/v1/boards/'+encodeURIComponent(t)+'/jobs/'+encodeURIComponent(id)).then(function(j){
      return {title:j.title||'',location:(j.location||{}).name||'',url:j.absolute_url||'',desc:text(decode(j.content)),company:j.company_name||''}})},
    title:function(t){return getJSON('https://boards-api.greenhouse.io/v1/boards/'+encodeURIComponent(t)).then(function(d){return d.name||''})}},
  lever:{name:'Lever',list:function(t){return getJSON('https://api.lever.co/v0/postings/'+encodeURIComponent(t)+'?mode=json').then(function(d){return (d||[]).map(leverRow)})},
    one:function(t,id){return getJSON('https://api.lever.co/v0/postings/'+encodeURIComponent(t)+'/'+encodeURIComponent(id)).then(leverRow)}},
  ashby:{name:'Ashby',list:function(t){return getJSON('https://api.ashbyhq.com/posting-api/job-board/'+encodeURIComponent(t)).then(function(d){
      return (d.jobs||[]).filter(function(j){return j.isListed!==false}).map(function(j){return {id:j.id,title:j.title||'',location:j.location||'',url:j.jobUrl||'',posted:j.publishedAt||'',desc:j.descriptionPlain||text(j.descriptionHtml)}})})},
    one:function(t,id){return ATS.ashby.list(t).then(function(l){var j=l.find(function(x){return x.id===id});if(!j)throw new Error('That posting is no longer listed');return j})}}};
function leverRow(j){var parts=[j.descriptionPlain||text(j.description)];(j.lists||[]).forEach(function(l){parts.push(l.text+'\n'+text(l.content))});parts.push(j.additionalPlain||'');
  var c=j.categories||{};return {id:j.id,title:j.text||'',location:c.location||(c.allLocations||[]).join(', '),url:j.hostedUrl||'',posted:j.createdAt?new Date(j.createdAt).toISOString():'',desc:parts.filter(Boolean).join('\n\n').trim()}}
// A posting or board link -> {ats, token, id}
function parseLink(u){u=(u||'').trim();var m;
  if((m=u.match(/greenhouse\.io\/(?:embed\/job_app\?for=)?([\w-]+)(?:\/jobs\/(\d+))?/i))&&!/^(v1|embed)$/i.test(m[1]))return {ats:'greenhouse',token:m[1],id:m[2]||''};
  if((m=u.match(/greenhouse\.io\/embed\/job_app\?.*?for=([\w-]+).*?token=(\d+)/i)))return {ats:'greenhouse',token:m[1],id:m[2]};
  if((m=u.match(/lever\.co\/([\w.-]+)(?:\/([0-9a-f-]{36}))?/i)))return {ats:'lever',token:m[1],id:m[2]||''};
  if((m=u.match(/ashbyhq\.com\/([^\/?#]+)(?:\/([0-9a-f-]{36}))?/i)))return {ats:'ashby',token:decodeURIComponent(m[1]),id:m[2]||''};
  return null}
function prettyName(t){return t.replace(/[-_]+/g,' ').replace(/\b\w/g,function(c){return c.toUpperCase()})}
function firmType(name){var n=(name||'').toLowerCase(),f=(J().firms?J().firms():[]).find(function(x){return x.name.toLowerCase()===n||(x.short||'').toLowerCase()===n});return f?f.type:''}

// ---------------------------------------------------------------- which roles to show
var JUNIOR=/\bintern(ship)?\b|\bgraduate\b|\btrainee\b|\bjunior\b|\banalyst\b|\bassociate\b(?! (director|partner|principal|vice))|\bcoordinator\b|\bassistant\b|\bspecialist\b|\bexecutive\b(?! director)/i;
var STRAT=/strategy|strategist|strategic|corporate development|business development|\bbd\b|m&a|mergers|acquisitions|chief of staff|transformation|commercial|new business|new energ|investment|portfolio|venture|partnership|market development|business planning|decarboni|energy transition|sustainability|value creation|consult|advisory|origination/i;
var OTHER=/engineer|developer|software|devops|data scien|machine learning|security|recruit|talent|human resources|\bhr\b|payroll|accounting|\btax\b|audit|legal|counsel|marketing|designer|technician|warehouse|customer success|support/i;
function fit(j){var lv=J().levelOf(j.title);if(JUNIOR.test(j.title)&&lv!=='target')lv='junior';
  if(lv==='junior')return null;var strict=STRAT.test(j.title)&&!OTHER.test(j.title)&&lv!=='unknown';
  if(strict)return {level:lv,wide:false};if(lv==='target'||lv==='near')return {level:lv,wide:!OTHER.test(j.title)?true:'other'};return null}
function toRow(j,b){var lv=fit(j)||{level:J().levelOf(j.title),wide:'other'};
  return {id:'live:'+b.ats+':'+b.token+':'+j.id,live:true,company:b.name,title:j.title,location:j.location,url:j.url,posted:j.posted||'',first_seen:j.posted||'',
    region:J().regionOf(j.location),level:lv.level,wide:lv.wide===true,category:b.type||'other',source:b.ats,desc:(j.desc||'').slice(0,12000)}}

// ---------------------------------------------------------------- search a company's board
var B={show:'strict',res:null};
var SHOW=[['strict','Senior strategy roles'],['wide','All senior roles'],['all','Every role']];
function showOpts(){var h=$('bOpts');h.innerHTML='';SHOW.forEach(function(x){h.appendChild(chipBtn(x[1],B.show===x[0],function(){B.show=x[0];showOpts();results()}))})}
function candidates(v){var link=parseLink(v);if(link)return [link];
  var s=v.toLowerCase().replace(/&/g,'and').replace(/\b(inc|ltd|limited|llc|plc|pvt|private|gmbh|co)\b\.?/g,'').trim(),words=s.split(/[^a-z0-9]+/).filter(Boolean);
  var toks=[words.join(''),words.join('-'),words.join('_'),words[0]].filter(function(t,i,a){return t&&a.indexOf(t)===i});
  var out=[];toks.forEach(function(t){['greenhouse','lever','ashby'].forEach(function(a){out.push({ats:a,token:t,id:''})})});return out}
function findBoard(v){var c=candidates(v);
  return Promise.all(c.map(function(x){return ATS[x.ats].list(x.token).then(function(l){return {b:x,jobs:l}},function(){return null})}))
    .then(function(r){r=r.filter(function(x){return x&&x.jobs.length});if(!r.length)return null;r.sort(function(a,b){return b.jobs.length-a.jobs.length});return r[0]})}
$('bForm').onsubmit=function(e){e.preventDefault();var v=$('bCo').value.trim();if(!v)return;
  $('bMsg').className='st';$('bMsg').textContent='Looking for '+v+' on Greenhouse, Lever and Ashby…';$('bRes').innerHTML='';$('bGo').disabled=true;
  findBoard(v).then(function(r){
    if(!r){$('bMsg').className='st err';$('bMsg').textContent='No open board found for "'+v+'". The company may use another system (Workday, SuccessFactors, its own site): use the searches above, or try the name as it appears in one of its job links.';B.res=null;return}
    var link=parseLink(v),guess=link?prettyName(r.b.token):v;var named=r.b.ats==='greenhouse'?ATS.greenhouse.title(r.b.token).catch(function(){return ''}):Promise.resolve(r.jobs[0]&&r.jobs[0].company||'');
    return named.then(function(nm){var name=(nm||guess).trim();$('bMsg').textContent='';B.res={b:{ats:r.b.ats,token:r.b.token,name:name,type:firmType(name)},jobs:r.jobs};
      if(link&&link.id){var hit=r.jobs.find(function(j){return j.id===link.id});if(hit)addFrom(hit,B.res.b)}
      results()})})
  .catch(function(e){$('bMsg').className='st err';$('bMsg').textContent='Could not read the board: '+e.message})
  .then(function(){$('bGo').disabled=false})};
function addFrom(j,b){J().add({company:b.name,title:j.title,location:j.location,url:j.url,desc:j.desc,category:b.type||firmType(b.name)||'inhouse',note:'Found on '+b.name+"'s "+ATS[b.ats].name+' board'})}
function results(){var box=$('bRes');box.innerHTML='';if(!B.res)return;var r=B.res,q=$('bQ').value.trim().toLowerCase();
  var rows=r.jobs.map(function(j){return {j:j,f:fit(j)}}).filter(function(x){
    if(q&&(x.j.title+' '+x.j.location).toLowerCase().indexOf(q)<0)return false;
    if(B.show==='strict')return x.f&&!x.f.wide;if(B.show==='wide')return !!x.f;return true});
  rows.sort(function(a,b){var ra=J().regionOf(a.j.location),rb=J().regionOf(b.j.location),o={ncr:0,blr:0,india:1,hub:2,remote:3,abroad:4,unknown:5};return o[ra]-o[rb]||a.j.title.localeCompare(b.j.title)});
  var fol=follows().some(function(x){return x.ats===r.b.ats&&x.token===r.b.token});
  var head=el('div','follow');head.appendChild(el('b','',r.b.name));head.appendChild(el('span','mute st',ATS[r.b.ats].name+' · '+r.jobs.length+' open roles · '+rows.length+' shown'));
  var fb=el('button',fol?'':'primary',fol?'Following ✓':'Follow this board');fb.type='button';fb.disabled=fol;fb.title='Add its senior roles to the table every time you open this page';
  fb.onclick=function(){var l=follows();l.push({ats:r.b.ats,token:r.b.token,name:r.b.name,type:r.b.type||'inhouse'});store(FKEY,l);followList();refreshLive();results()};head.appendChild(fb);box.appendChild(head);
  if(!rows.length){box.appendChild(el('p','mute st',B.show==='all'?'No roles match those keywords.':'No matching senior roles right now. Try "All senior roles" or "Every role".'));return}
  var t=el('table','bres'),tb=el('tbody');t.appendChild(tb);
  rows.slice(0,200).forEach(function(x){var j=x.j,tr=el('tr'),a=el('td'),lk=ext(el('a','',j.title));lk.href=j.url;a.appendChild(lk);
    var lv=J().levelOf(j.title),sub=[];if(lv==='target')sub.push('AD / Principal level');else if(lv==='near')sub.push('Manager level');else if(lv==='above')sub.push('Partner level');if(x.f&&x.f.wide)sub.push('Broader match');
    if(sub.length)a.appendChild(el('div','mute',sub.join(' · ')));tr.appendChild(a);tr.appendChild(el('td','mute',j.location||'–'));
    var c=el('td'),have=J().have(j.url),ab=el('button',have?'':'primary',have?'In tracker':'Add');ab.type='button';ab.disabled=have;
    ab.onclick=function(){addFrom(j,r.b)};c.appendChild(ab);tr.appendChild(c);tb.appendChild(tr)});
  box.appendChild(t);if(rows.length>200)box.appendChild(el('p','mute st','Showing the first 200. Add keywords to narrow it.'))}
$('bQ').oninput=function(){results()};
showOpts();

// ---------------------------------------------------------------- boards you follow
function follows(){return load(FKEY,[])}
function followList(){var h=$('bFollow');h.innerHTML='';var l=follows();if(!l.length)return;
  var w=el('div','follow');w.appendChild(el('span','sb-l','Following'));
  l.forEach(function(b,i){var tg=el('span','tag');var nm=el('button','link',b.name);nm.type='button';nm.title='Show this board';nm.style.padding='0';
    nm.onclick=function(){$('bCo').value=b.name;B.res=null;$('bRes').innerHTML='';$('bMsg').textContent='';ATS[b.ats].list(b.token).then(function(j){B.res={b:b,jobs:j};results()})};tg.appendChild(nm);
    var x=el('button','','✕');x.type='button';x.setAttribute('aria-label','Stop following '+b.name);x.onclick=function(){var a=follows();a.splice(i,1);store(FKEY,a);followList();refreshLive();results()};tg.appendChild(x);w.appendChild(tg)});
  h.appendChild(w);h.appendChild(el('p','mute st','Their senior strategy roles show in the table above (and other senior roles under Broader roles). To put a board in the twice-daily feed for every device, add it to scripts/job_sources.json.'))}
function refreshLive(){var l=follows();if(!window.Jobs)return;if(!l.length){J().setLive([]);return}
  Promise.all(l.map(function(b){return ATS[b.ats].list(b.token).then(function(js){return js.map(function(j){return toRow(j,b)}).filter(function(r){var f=fit({title:r.title});return f&&f.wide!=='other'})},function(){return []})}))
    .then(function(rs){J().setLive([].concat.apply([],rs))})}
followList();refreshLive();

// ---------------------------------------------------------------- Fill in from link (Add a role form)
$('mfill').onclick=function(){var u=$('mur').value.trim(),msg=$('mfmsg'),k=parseLink(u);
  if(!/^https?:\/\//i.test(u)){msg.className='st err';msg.textContent='Paste the full link first, starting with https://';return}
  if(!k||!k.id){msg.className='st mute';var host='';try{host=new URL(u).hostname.replace(/^www\./,'')}catch(e){}
    var known=/linkedin|naukri|iimjobs|indeed|foundit|instahyre|glassdoor|bayt|gulftalent/i.test(host);
    if(!$('mco').value&&host&&!known){var parts=host.split('.'),core=parts.filter(function(p){return !/^(careers?|jobs?|apply|work|join|hire|recruiting|talent|com|co|in|org|net|io|ai|uk|ae|sg)$/i.test(p)})[0];if(core)$('mco').value=prettyName(core)}
    if(!$('mti').value){var path='';try{path=decodeURIComponent(new URL(u).pathname)}catch(e){}var seg=path.split('/').filter(function(s){return /[a-z]-[a-z]/i.test(s)&&!/^\d+$/.test(s)}).pop();
      if(seg){seg=seg.replace(/^job-listings-/i,'').replace(/-\d{6,}.*$/,'').replace(/-\d+-to-\d+-years.*$/i,'').replace(/-(delhi|new-delhi|delhi-ncr|gurugram|gurgaon|noida|bengaluru|bangalore|mumbai|pune|hyderabad|chennai|kolkata|dubai|abu-dhabi|riyadh|doha|singapore|london)(-.*)?$/i,'');$('mti').value=prettyName(seg).slice(0,200)}}
    msg.textContent=(known?host+' can only be read in your browser tab, not from here':'This site cannot be read from here')+'. I filled in what the link shows; check it, and paste the job description below for Resume and Messages.';return}
  msg.className='st';msg.textContent='Reading the posting…';$('mfill').disabled=true;
  ATS[k.ats].one(k.token,k.id).then(function(j){
    var nm=j.company||'';return (nm||k.ats!=='greenhouse'?Promise.resolve(nm):ATS.greenhouse.title(k.token).catch(function(){return ''})).then(function(nm){
      nm=(nm||prettyName(k.token)).trim();$('mco').value=$('mco').value||nm;$('mti').value=j.title||$('mti').value;$('mlo').value=j.location||$('mlo').value;
      if(j.desc)$('mde').value=j.desc.slice(0,12000);var t=firmType($('mco').value);if(t)$('mcat').value=t;
      msg.className='st';msg.textContent='Filled in from '+ATS[k.ats].name+'. Check the details, then Save.'})})
  .catch(function(e){msg.className='st err';msg.textContent='Could not read that posting ('+e.message+'). It may have closed; fill it in by hand.'})
  .then(function(){$('mfill').disabled=false})};
})();

// ---------------------------------------------------------------- "Send to tracker" bookmarklet
(function(){
var $=function(id){return document.getElementById(id)};
var target=location.href.split('#')[0].split('?')[0].replace(/[^\/]*$/,'')+'jobs.html';
var src="(function(){var T="+JSON.stringify(target)+";"+
"function q(s){var e=document.querySelector(s);return e?(e.innerText||e.textContent||'').trim():''}"+
"var o={url:location.href.split('#')[0]},ld=null;"+
"document.querySelectorAll('script[type=\"application/ld+json\"]').forEach(function(s){try{var d=JSON.parse(s.textContent);[].concat(d['@graph']||d).forEach(function(x){if(x&&/JobPosting/.test(x['@type']))ld=x})}catch(e){}});"+
"if(ld){o.title=ld.title||'';var h=ld.hiringOrganization;o.company=(h&&(h.name||h))||'';var L=[].concat(ld.jobLocation||[])[0],a=L&&L.address;"+
"o.location=a?[a.addressLocality,a.addressRegion,a.addressCountry&&(a.addressCountry.name||a.addressCountry)].filter(function(x){return typeof x==='string'&&x}).join(', '):'';"+
"var t=document.createElement('div');t.innerHTML=ld.description||'';o.desc=t.innerText||t.textContent||''}"+
"if(/(^|\\.)linkedin\\.com$/.test(location.hostname)){var id=(location.href.match(/currentJobId=(\\d+)/)||location.pathname.match(/\\/jobs\\/view\\/(?:[^\\/]*-)?(\\d+)/)||[])[1];if(id)o.url='https://www.linkedin.com/jobs/view/'+id+'/';"+
"o.title=q('.job-details-jobs-unified-top-card__job-title')||q('.top-card-layout__title')||o.title||q('h1');"+
"o.company=q('.job-details-jobs-unified-top-card__company-name')||q('.topcard__org-name-link')||o.company;"+
"o.location=(q('.job-details-jobs-unified-top-card__primary-description-container')||q('.job-details-jobs-unified-top-card__tertiary-description-container')||q('.topcard__flavor--bullet')||o.location||'').split(/\\s+\u00b7\\s+|\\n/)[0].trim();"+
"o.desc=q('#job-details')||q('.jobs-description__content')||q('.show-more-less-html__markup')||q('.description__text')||o.desc}"+
"o.title=o.title||q('h1')||document.title;var sel=String(getSelection()||'').trim();if(sel.length>200)o.desc=sel;"+
"o.desc=(o.desc||'').replace(/^About the job\\s*/i,'').replace(/\\n{3,}/g,'\\n\\n').trim().slice(0,8000);"+
"if(!window.open(T+'#add='+encodeURIComponent(JSON.stringify(o)),'_blank'))location.href=T+'#add='+encodeURIComponent(JSON.stringify(o))})()";
var link='javascript:'+encodeURIComponent(src);
var a=$('bmk');a.href=link;a.onclick=function(e){e.preventDefault();$('bmkMsg').className='st';$('bmkMsg').textContent='Drag the button to your bookmarks bar; clicking it here does nothing.'};
$('bmkCopy').onclick=function(){var done=function(){$('bmkMsg').className='st';$('bmkMsg').textContent='Copied. Paste it as the address (URL) of a new bookmark.'};
  if(navigator.clipboard)navigator.clipboard.writeText(link).then(done,function(){prompt('Copy this code:',link)});else prompt('Copy this code:',link)};
window.__bookmarkletSource=src;
})();
