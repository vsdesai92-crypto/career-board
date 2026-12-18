(function(){
'use strict';
// People and referrals. Kept in this browser (and the user's own Google Sheet if Sheet sync is on). Never in the repository.
var KEY='careerPeople.v1',MKEY='careerManualJobs.v1';
var RELS=['IIMA alum','ASU alum','PES alum','Former colleague (Xynteo)','Former colleague (GTI)','Client','Partner organisation','Headhunter','Met at an event','Cold contact','Other'];
var STAGES=['To contact','Messaged','Talked','Referral asked','Referred','Waiting','Closed'];
var STAGE_HUE={'To contact':220,'Messaged':200,'Talked':170,'Referral asked':40,'Referred':140,'Waiting':280,'Closed':0};
var people=[];try{people=JSON.parse(localStorage.getItem(KEY))||[]}catch(e){}
var jobs=[];
var f={stage:'',due:false,q:'',firm:'',sort:'next',dir:1};
var $=function(id){return document.getElementById(id)};
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function uid(){return (window.crypto&&crypto.randomUUID)?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)}
function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function save(){try{localStorage.setItem(KEY,JSON.stringify(people))}catch(e){}if(window.Sync)Sync.changed('people')}
if(window.Sync)Sync.register('people',function(){return {people:people.map(function(p){var j=jobById(p.job);return {id:p.id,name:p.name,firm:p.firm||'',title:p.title||'',rel:p.rel||'',stage:p.stage||'',last:p.last||'',next:p.next||'',link:p.link||'',role:j?j.company+' · '+j.title:'',notes:p.notes||''}})}});
function jobById(id){if(!id)return null;for(var i=0;i<jobs.length;i++)if(jobs[i].id===id)return jobs[i];return null}
var qs=new URLSearchParams(location.search);if(qs.get('firm'))f.firm=qs.get('firm');

function opts(sel,vals,first){sel.innerHTML='';if(first){var o=el('option','',first[1]);o.value=first[0];sel.appendChild(o)}vals.forEach(function(v){var o=el('option','',v);o.value=v;sel.appendChild(o)})}
opts($('pr'),RELS);opts($('ps'),STAGES);

function due(p){return p.next&&p.next<=today()&&p.stage!=='Closed'}
function filters(){
  var h=$('pfilters');h.innerHTML='';
  var w=el('span','seg');w.setAttribute('role','group');w.setAttribute('aria-label','Stage');
  [''].concat(STAGES).forEach(function(s){var b=el('button',f.stage===s?'on':'',s||'All');b.type='button';b.setAttribute('aria-pressed',f.stage===s);b.onclick=function(){f.stage=s;draw()};w.appendChild(b)});h.appendChild(w);
  var d=el('button','chip'+(f.due?' on':''),'Follow-ups due');d.type='button';d.setAttribute('aria-pressed',f.due);d.onclick=function(){f.due=!f.due;draw()};h.appendChild(d);
  if(f.firm){var fc=el('button','chip on','Firm: '+f.firm+' ✕');fc.type='button';fc.onclick=function(){f.firm='';history.replaceState(null,'','people.html');draw()};h.appendChild(fc)}
  var q=el('input');q.type='search';q.placeholder='Search name, firm or notes';q.setAttribute('aria-label','Search people');q.value=f.q;q.oninput=function(){f.q=q.value;rows()};h.appendChild(q)}
function pass(p){
  if(f.stage&&p.stage!==f.stage)return false;
  if(f.due&&!due(p))return false;
  if(f.firm){var a=(p.firm||'').toLowerCase(),b=f.firm.toLowerCase();if(!a||(a!==b&&a.indexOf(b)<0&&b.indexOf(a)<0))return false}
  if(f.q){var s=(p.name+' '+(p.firm||'')+' '+(p.title||'')+' '+(p.notes||'')).toLowerCase();if(s.indexOf(f.q.toLowerCase())<0)return false}
  return true}
function rows(){
  var body=$('prows');body.innerHTML='';sortHdr();var t=today();
  var list=people.filter(pass).sort(function(a,b){var k=f.sort,x=a[k]||'',y=b[k]||'';
    if(k==='next'){if(!x&&y)return 1;if(x&&!y)return -1}
    if(k==='stage'){x=STAGES.indexOf(a.stage);y=STAGES.indexOf(b.stage);return (x-y)*f.dir}
    return String(x).localeCompare(String(y))*f.dir});
  list.forEach(function(p){
    var tr=el('tr',p.stage==='Closed'?'skip':'');
    var n=el('td','co');var u=/^https?:\/\//i.test(p.link||'')?p.link:null,nm;
    if(u){nm=el('a','',p.name);nm.href=u;nm.target='_blank';nm.rel='noopener noreferrer'}else nm=el('span','',p.name);n.appendChild(nm);
    n.appendChild(el('div','mute st',[p.title,p.firm].filter(Boolean).join(', ')));tr.appendChild(n);
    tr.appendChild(el('td','st',p.rel||'–'));
    var sg=el('td','status'),tg=el('span','tag',p.stage||'–');tg.style.setProperty('--h',STAGE_HUE[p.stage]!=null?STAGE_HUE[p.stage]:220);sg.appendChild(tg);tr.appendChild(sg);
    tr.appendChild(el('td','st mute',p.last||'–'));
    var nx=el('td','st'+(due(p)?' err':''),p.next?(p.next<t&&p.stage!=='Closed'?'Overdue '+p.next:p.next===t?'Today':p.next):'–');if(due(p))nx.style.fontWeight='600';tr.appendChild(nx);
    var j=jobById(p.job),rc=el('td','st');if(j){rc.textContent=j.company+' · '+j.title}else rc.textContent='–';tr.appendChild(rc);
    var ac=el('td','st acts');
    var e=el('button','link','Edit');e.type='button';e.onclick=function(){openDlg(p)};ac.appendChild(e);
    var m=el('a','','Draft message');m.href='messages.html?person='+encodeURIComponent(p.id)+(p.job?'&job='+encodeURIComponent(p.job):'');ac.appendChild(m);
    var lg=el('button','link','Log contact today');lg.type='button';lg.title='Set last contact to today and follow up in 7 days';
    lg.onclick=function(){p.last=today();var d=new Date();d.setDate(d.getDate()+7);p.next=d.toISOString().slice(0,10);if(p.stage==='To contact')p.stage='Messaged';save();draw()};ac.appendChild(lg);
    tr.appendChild(ac);body.appendChild(tr)});
  if(!list.length){var tr=el('tr','empty-row'),td=el('td','',people.length?'No one matches these filters.':'No one yet. Start with ten people at your dream firms: alumni, former colleagues, past clients, and two or three headhunters.');td.colSpan=7;tr.appendChild(td);body.appendChild(tr)}
  $('pcount').textContent=list.length+' of '+people.length+' people';
  var h=$('stats');h.innerHTML='';var dueN=people.filter(due).length,ref=people.filter(function(p){return p.stage==='Referred'}).length,asked=people.filter(function(p){return p.stage==='Referral asked'}).length;
  [['People',people.length,''],['Follow-ups due',dueN,dueN?'bad':''],['Referral asked',asked,''],['Referred',ref,ref?'ok':'']].forEach(function(x){var d=el('div','stat '+x[2]);d.appendChild(el('b','',x[1]));d.appendChild(el('span','',x[0]));h.appendChild(d)})}
function sortHdr(){document.querySelectorAll('th[data-k]').forEach(function(th){var on=th.dataset.k===f.sort;if(on)th.setAttribute('aria-sort',f.dir>0?'ascending':'descending');else th.removeAttribute('aria-sort');th.querySelector('.arr').textContent=on?(f.dir>0?'▲':'▼'):''})}
document.querySelectorAll('th[data-k]').forEach(function(th){th.querySelector('button').onclick=function(){var k=th.dataset.k;if(f.sort===k)f.dir=-f.dir;else{f.sort=k;f.dir=1}rows()}});
function draw(){filters();rows()}

// ---- dialog
var dlg=$('pdlg'),editing=null;
function jobOptions(sel){var cur=sel.value;sel.innerHTML='';var o=el('option','','None');o.value='';sel.appendChild(o);
  jobs.filter(function(j){return !j.closed_on}).slice(0,400).forEach(function(j){var x=el('option','',j.company+' · '+j.title);x.value=j.id;sel.appendChild(x)});sel.value=cur}
function openDlg(p,preset){editing=p||null;$('pt').textContent=p?'Edit person':'Add a person';jobOptions($('pj'));
  $('pn').value=p?p.name:'';$('pf').value=p?p.firm||'':(preset&&preset.firm)||'';$('pti').value=p?p.title||'':'';$('pr').value=p?p.rel||RELS[0]:RELS[0];
  $('ps').value=p?p.stage||STAGES[0]:STAGES[0];$('pj').value=p?p.job||'':'';$('pl').value=p?p.last||'':'';$('pnx').value=p?p.next||'':'';
  $('pu').value=p?p.link||'':'';$('pno').value=p?p.notes||'':'';$('pdel').style.display=p?'':'none';$('perr').textContent='';dlg.showModal();$('pn').focus()}
$('addP').onclick=function(){openDlg(null,{firm:f.firm})};
$('pcancel').onclick=function(){dlg.close()};
$('pdel').onclick=function(){if(editing&&confirm('Delete '+editing.name+'?')){people=people.filter(function(x){return x.id!==editing.id});save();dlg.close();draw()}};
$('pform').onsubmit=function(e){e.preventDefault();var n=$('pn').value.trim();if(!n){$('perr').textContent='Name is required.';return}
  var link=$('pu').value.trim();if(link&&!/^https?:\/\//i.test(link)&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(link)){$('perr').textContent='Use a full link (https://...) or an email address.';return}
  var rec={id:editing?editing.id:uid(),name:n,firm:$('pf').value.trim(),title:$('pti').value.trim(),rel:$('pr').value,stage:$('ps').value,job:$('pj').value,
    last:$('pl').value,next:$('pnx').value,link:link,notes:$('pno').value.trim()};
  if(editing)people=people.map(function(x){return x.id===rec.id?rec:x});else people.unshift(rec);save();dlg.close();draw()};

// ---- backup
$('pexp').onclick=function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({people:people},null,2)],{type:'application/json'}));a.download='people-'+today()+'.json';a.click();setTimeout(function(){URL.revokeObjectURL(a.href)},500)};
$('pimp').onclick=function(){$('pfile').click()};
$('pfile').onchange=function(){var fl=this.files[0];this.value='';if(!fl)return;var r=new FileReader();r.onload=function(){try{var d=JSON.parse(r.result),list=Array.isArray(d)?d:d.people;if(!Array.isArray(list))throw 0;
  if(confirm('Replace your '+people.length+' contacts with the '+list.length+' in this file?')){people=list.filter(function(p){return p&&p.name}).map(function(p){p.id=p.id||uid();return p});save();draw()}}catch(e){alert('That file is not a People export.')}};r.readAsText(fl)};

draw();
if(window.Sync)Sync.mount(document.querySelector('.bar'));if(window.Theme)Theme.mount(document.querySelector('.bar'));
var man=[];try{man=JSON.parse(localStorage.getItem(MKEY))||[]}catch(e){}
fetch('data/firms.json',{cache:'no-cache'}).then(function(r){return r.json()}).then(function(d){var dl=$('firmNames');(d.firms||[]).forEach(function(x){var o=el('option');o.value=x.name;dl.appendChild(o)})}).catch(function(){});
fetch('data/jobs.json',{cache:'no-cache'}).then(function(r){return r.json()}).then(function(d){jobs=man.concat(d.jobs||[]);rows()}).catch(function(){jobs=man;rows()});
})();
