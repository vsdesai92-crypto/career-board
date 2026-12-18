(function(){
'use strict';
var KEY='careerKanban.v1';
var COLS=[['backlog','Backlog'],['week','This week'],['doing','Doing'],['waiting','Waiting'],['done','Done']];
var LABELS=['Applications','Referrals','Headhunters','Firm research','Case prep','Interview','Thought leadership','LinkedIn','Admin'];
var WIP_DOING=3;
// Starter cards for a senior (AD / Principal) strategy search. Edit or delete freely.
var SEED=[
 ['doing','Referral map: 30 people at target firms (IIMA, ASU, Xynteo and GTI alumni, ex-clients)','Referrals','',1,'Use the People page. Partners and principals in energy, sustainability and industrials practices first.'],
 ['week','Tier the firm list: 8 dream, 10 target (Jobs page > Target firms)','Firm research','',1,'For each: practice lead in India, recent energy or climate work, who you know there'],
 ['week','Send 5 referral asks before applying anywhere','Referrals','',1,'Use Messages > Referral ask'],
 ['week','Contact 3 headhunters who place strategy roles in energy, climate and industrials','Headhunters','',0,'Use Messages > Headhunter note'],
 ['week','Write 6 stories: steel by-products case, PE value creation, Green Corridor funding, energy storage sizing, team leadership, a setback','Interview','',0,'Situation, what you did, the number, what you learned'],
 ['week','Case practice: 2 partner-style cases a week (market entry, investment case)','Case prep','',0,''],
 ['backlog','LinkedIn headline and About to match the consulting resume','LinkedIn','',0,''],
 ['backlog','Short post on cleantech commercialisation (from the IIM Amritsar lecture)','Thought leadership','',0,''],
 ['backlog','Firm deep-dive: practice, recent reports, partners to know','Firm research','',0,'One firm per card'],
 ['backlog','Guesstimates and market sizing drills','Case prep','',0,''],
 ['backlog','Prepare a "why consulting now" and "why this firm" answer','Interview','',0,''],
 ['backlog','Compensation benchmarks for AD / Principal in Delhi NCR, Bengaluru, Dubai','Admin','',0,''],
 ['backlog','Weekly review: tracker, follow-ups due, next week\'s top 3','Admin','',1,'']
];
function uid(){return (window.crypto&&crypto.randomUUID)?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)}
function seed(){return {v:1,cards:SEED.map(function(s,i){return {id:uid(),col:s[0],title:s[1],label:s[2],due:s[3],star:!!s[4],notes:s[5],order:i}})}}
var state;
try{state=JSON.parse(localStorage.getItem(KEY));}catch(e){}
if(!state||!Array.isArray(state.cards))state=seed();
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}if(window.Sync)Sync.changed('kanban')}
if(window.Sync)Sync.register('kanban',function(){return {cards:state.cards.map(function(c){return {id:c.id,col:c.col,title:c.title,label:c.label,due:c.due,star:!!c.star,notes:c.notes||''}})}});
var $=function(id){return document.getElementById(id)};
var board=$('board'),dlg=$('dlg'),editing=null,dragId=null;
function opt(sel,vals,txt){sel.innerHTML='';vals.forEach(function(v,i){var o=document.createElement('option');o.value=v;o.textContent=txt?txt[i]:v;sel.appendChild(o)})}
opt($('label'),LABELS);opt($('col'),COLS.map(function(c){return c[0]}),COLS.map(function(c){return c[1]}));
(function(){var f=$('fLabel');LABELS.forEach(function(l){var o=document.createElement('option');o.value=l;o.textContent=l;f.appendChild(o)})})();
function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function move(id,col,beforeId){
  var c=state.cards.find(function(x){return x.id===id});if(!c)return;
  state.cards=state.cards.filter(function(x){return x.id!==id});c.col=col;
  var idx=beforeId?state.cards.findIndex(function(x){return x.id===beforeId}):-1;
  if(idx<0){var last=-1;state.cards.forEach(function(x,i){if(x.col===col)last=i});idx=last+1}
  state.cards.splice(idx,0,c);save();render()}
function step(c,dir){var i=COLS.findIndex(function(x){return x[0]===c.col})+dir;if(i>=0&&i<COLS.length)move(c.id,COLS[i][0])}
function visible(c){var l=$('fLabel').value,q=$('q').value.trim().toLowerCase();
  return (!l||c.label===l)&&(!q||(c.title+' '+(c.notes||'')).toLowerCase().indexOf(q)>-1)}
function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
var IC={left:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',right:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
 cal:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
 star:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
 plus:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'};
function ico(h){var s=document.createElement('span');s.innerHTML=h;return s.firstChild}
function hue(l){var i=LABELS.indexOf(l);return i<0?220:(i*47+210)%360}
function addDays(n){var d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function stats(){var t=today(),open=state.cards.filter(function(c){return c.col!=='done'}),
  od=open.filter(function(c){return c.due&&c.due<t}).length,doing=state.cards.filter(function(c){return c.col==='doing'}).length,done=state.cards.filter(function(c){return c.col==='done'}).length;
  var h=$('stats');h.innerHTML='';[['Open',open.length,''],['Doing',doing,doing>WIP_DOING?'bad':''],['Overdue',od,od?'bad':''],['Done',done,done?'ok':'']].forEach(function(x){
    var d=el('div','stat '+x[2]);d.appendChild(el('b','',x[1]));d.appendChild(el('span','',x[0]));h.appendChild(d)})}
function render(){
  board.innerHTML='';var t=today(),soon=addDays(2);stats();
  COLS.forEach(function(cd){
    var col=el('section','col');col.dataset.col=cd[0];col.setAttribute('aria-label',cd[1]);
    var cards=state.cards.filter(function(c){return c.col===cd[0]});
    var h=el('h3');h.appendChild(el('span','',cd[1]));
    var over=cd[0]==='doing'&&cards.length>WIP_DOING;
    var n=el('span','count'+(over?' warn':''),cards.length+(cd[0]==='doing'?' / '+WIP_DOING:''));
    if(cd[0]==='doing')n.title=over?'More than '+WIP_DOING+' in progress. Finish one first.':'Keep at most '+WIP_DOING+' in progress';h.appendChild(n);col.appendChild(h);
    var list=el('div','cards'),vis=cards.filter(visible);
    vis.forEach(function(c){
      var d=el('article','card'+(c.star?' star':''));d.draggable=true;d.dataset.id=c.id;d.tabIndex=0;d.setAttribute('aria-label',c.title+', '+cd[1]);
      d.appendChild(el('div','t',c.title));
      if(c.notes)d.appendChild(el('p','n',c.notes));
      var m=el('div','m');var tg=el('span','tag',c.label);tg.style.setProperty('--h',hue(c.label));m.appendChild(tg);
      if(c.star){var s=el('span','star-ic');s.title='Priority';s.setAttribute('role','img');s.setAttribute('aria-label','Priority');s.appendChild(ico(IC.star));m.appendChild(s)}
      if(c.due){var late=c.due<t&&c.col!=='done',sn=!late&&c.due<=soon&&c.col!=='done';var du=el('span','due'+(late?' late':sn?' soon':''));du.appendChild(ico(IC.cal));du.appendChild(document.createTextNode((late?'Overdue ':'')+c.due));m.appendChild(du)}
      var mv=el('span','mv');var i=COLS.findIndex(function(x){return x[0]===c.col});
      var a=el('button');a.type='button';a.innerHTML=IC.left;a.title='Move to '+(COLS[i-1]||[0,''])[1];a.setAttribute('aria-label','Move to '+(COLS[i-1]||[0,''])[1]);a.disabled=i===0;
      var b=el('button');b.type='button';b.innerHTML=IC.right;b.title='Move to '+(COLS[i+1]||[0,''])[1];b.setAttribute('aria-label','Move to '+(COLS[i+1]||[0,''])[1]);b.disabled=i===COLS.length-1;
      a.onclick=function(e){e.stopPropagation();step(c,-1)};b.onclick=function(e){e.stopPropagation();step(c,1)};mv.appendChild(a);mv.appendChild(b);m.appendChild(mv);d.appendChild(m);
      d.onclick=function(){openDlg(c)};
      d.onkeydown=function(e){if(e.target===d&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openDlg(c)}};
      d.ondragstart=function(e){dragId=c.id;d.classList.add('drag');e.dataTransfer.setData('text/plain',c.id);e.dataTransfer.effectAllowed='move'};
      d.ondragend=function(){d.classList.remove('drag')};
      d.ondragover=function(e){e.preventDefault()};
      d.ondrop=function(e){e.preventDefault();e.stopPropagation();if(dragId&&dragId!==c.id)move(dragId,c.col,c.id);dragId=null};
      list.appendChild(d)});
    if(!vis.length)list.appendChild(el('div','empty',cards.length?'No cards match the filter':'Nothing here. Drop a card or add one.'));
    col.appendChild(list);
    var add=el('button','add');add.type='button';add.appendChild(ico(IC.plus));add.appendChild(document.createTextNode('Add card'));add.onclick=function(){openDlg(null,cd[0])};col.appendChild(add);
    col.ondragover=function(e){e.preventDefault();col.classList.add('over')};col.ondragleave=function(e){if(!col.contains(e.relatedTarget))col.classList.remove('over')};
    col.ondrop=function(e){e.preventDefault();col.classList.remove('over');if(dragId)move(dragId,cd[0]);dragId=null};
    board.appendChild(col)})}
function openDlg(c,col){editing=c;$('dt').textContent=c?'Edit card':'New card';
  $('title').value=c?c.title:'';$('label').value=c?c.label:LABELS[0];$('col').value=c?c.col:(col||'backlog');
  $('due').value=c?c.due:'';$('star').checked=c?!!c.star:false;$('notes').value=c?c.notes||'':'';$('del').style.display=c?'':'none';dlg.showModal();$('title').focus()}
$('cancel').onclick=function(){dlg.close()};
$('del').onclick=function(){if(editing&&confirm('Delete this card?')){state.cards=state.cards.filter(function(x){return x.id!==editing.id});save();render();dlg.close()}};
$('form').onsubmit=function(e){e.preventDefault();var v=$('title').value.trim();if(!v)return;
  if(editing){editing.title=v;editing.label=$('label').value;editing.due=$('due').value;editing.star=$('star').checked;editing.notes=$('notes').value;
    if(editing.col!==$('col').value){save();move(editing.id,$('col').value);dlg.close();return}}
  else state.cards.push({id:uid(),col:$('col').value,title:v,label:$('label').value,due:$('due').value,star:$('star').checked,notes:$('notes').value});
  save();render();dlg.close()};
$('fLabel').onchange=render;$('q').oninput=render;
$('exp').onclick=function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.download='kanban-'+today()+'.json';a.click();setTimeout(function(){URL.revokeObjectURL(a.href)},500)};
$('imp').onclick=function(){$('file').click()};
$('file').onchange=function(){var f=this.files[0];if(!f)return;var r=new FileReader();r.onload=function(){try{var s=JSON.parse(r.result);if(!s||!Array.isArray(s.cards))throw 0;
  if(confirm('Replace the current board with this file?')){state=s;save();render()}}catch(e){alert('That file is not a board export.')}};r.readAsText(f);this.value=''};
$('rst').onclick=function(){if(confirm('Reset to the starter cards? Your current board will be lost (export first).')){state=seed();save();render()}};
render();
if(window.Sync)Sync.mount(document.querySelector('.bar'));if(window.Theme)Theme.mount(document.querySelector('.bar'));
})();
