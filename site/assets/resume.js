(function(){
'use strict';
var BK='careerBaselines.v1',AK='careerClaude.v1',$=function(i){return document.getElementById(i)};
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function jget(k,d){try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}}
function jset(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
var RB=ResumeBuild,RC=ResumeCheck;
var SLOTS={consulting:'Consulting',inhouse:'In-house strategy'},KEYS=Object.keys(SLOTS);
var base=jget(BK,{}),active=base.consulting?'consulting':(base.inhouse?'inhouse':'consulting'),api=jget(AK,{key:'',model:'claude-sonnet-5-5',on:false});
var job=null,extras=[],built=null,feed={jobs:null,jds:null};
function cur(){return base[active]&&base[active].data}
function valid(d){return d&&typeof d.name==='string'&&d.contact&&Array.isArray(d.experience)&&Array.isArray(d.skills)&&Array.isArray(d.education)&&typeof d.summary==='string'&&Array.isArray(d.projects||[])&&Array.isArray(d.publications||[])}

// ---------- baseline
function paintBase(){
  document.querySelectorAll('#bseg button').forEach(function(b){var k=b.dataset.b;b.classList.toggle('on',k===active);b.setAttribute('aria-pressed',k===active);b.textContent=SLOTS[k]+(base[k]?'':' (not loaded)')});
  var s=$('bstat'),b=base[active];
  s.textContent=b?'Loaded '+b.data.experience.length+' roles, '+b.data.skills.length+' skill groups. Saved '+(b.saved||'').slice(0,10)+'.':'No baseline loaded for this slot yet.';
  $('bexp').disabled=!b;$('brm').disabled=!b;
}
document.querySelectorAll('#bseg button').forEach(function(b){b.onclick=function(){active=b.dataset.b;paintBase();run()}});
$('bimp').onclick=function(){$('bfile').click()};
$('bfile').onchange=function(){var f=this.files[0];this.value='';if(!f)return;var r=new FileReader();r.onload=function(){
  try{var d=JSON.parse(r.result);if(!valid(d))throw 0;d.projects=d.projects||[];d.publications=d.publications||[];
    var k=/in-?house|strategy/i.test(f.name)?'inhouse':/consult/i.test(f.name)?'consulting':active;
    base[k]={data:d,saved:new Date().toISOString()};jset(BK,base);active=k;paintBase();run()}
  catch(e){alert('That file is not a baseline resume (expected the JSON from the resumes folder).')}};r.readAsText(f)};
$('bexp').onclick=function(){var b=base[active];if(!b)return;var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(b.data,null,1)],{type:'application/json'}));a.download='baseline-'+active+'.json';a.click();setTimeout(function(){URL.revokeObjectURL(a.href)},500)};
$('brm').onclick=function(){if(base[active]&&confirm('Remove the '+SLOTS[active]+' baseline from this browser? You can import it again.')){delete base[active];jset(BK,base);paintBase();run()}};

// ---------- job picker (descriptions come from the feed refresh)
function loadFeed(){
  if(feed.jobs)return Promise.resolve();
  return Promise.all([fetch('data/jobs.json').then(function(r){return r.json()}),fetch('data/jds.json').then(function(r){return r.ok?r.json():{jds:{}}}).catch(function(){return {jds:{}}})])
   .then(function(a){feed.jobs=a[0].jobs||[];feed.jds=a[1].jds||{};var m=jget('careerManualJobs.v1',[]);m.forEach(function(x){if(x.desc)feed.jds[x.id]=x.desc});feed.jobs=m.concat(feed.jobs)}).catch(function(){feed.jobs=[];feed.jds={}});
}
function results(){
  var q=$('jq').value.trim().toLowerCase(),L=$('jlist');L.innerHTML='';
  if(!feed.jobs)return;
  var list=feed.jobs.filter(function(j){return !j.closed_on&&feed.jds[j.id]&&(!q||(j.company+' '+j.title+' '+j.location).toLowerCase().indexOf(q)>-1)}).sort(function(a,b){return (b.score||0)-(a.score||0)});
  var total=list.length;list=list.slice(0,8);
  list.forEach(function(j){var li=el('li'),b=el('button','',j.company+' · '+j.title);b.type='button';b.setAttribute('role','option');b.appendChild(el('small',' mute',' '+(j.location||'')+(j.score!=null?' · fit '+j.score:'')));b.onclick=function(){pick(j)};li.appendChild(b);L.appendChild(li)});
  if(!total&&feed.jobs.length){L.appendChild(el('li','mute st',Object.keys(feed.jds).length?'No role matches. Try another word.':'No saved descriptions yet. They appear after the next feed refresh; for now paste the description below.'))}
  else if(total>8)L.appendChild(el('li','mute st',(total-8)+' more. Type to narrow down.'));
}
function pick(j){
  job=j;$('jd').value=feed.jds[j.id]||'';$('jlist').innerHTML='';$('jq').value='';
  var s=$('jsel');s.textContent='Selected: '+j.company+' · '+j.title+' ';
  if(/^https?:\/\//i.test(j.url||'')){var a=el('a','','Open posting');a.href=j.url;a.target='_blank';a.rel='noopener noreferrer';s.appendChild(a)}
  var k=j.category==='inhouse'?'inhouse':'consulting';if(base[k]&&k!==active)active=k;
  paintBase();built=null;paintPreview();run();
}
function score(k){var d=base[k]&&base[k].data;if(!d||!$('jd').value.trim())return null;return RC.analyse($('jd').value,RB.flatten(d)).score}
$('jq').onfocus=function(){loadFeed().then(results)};$('jq').oninput=function(){loadFeed().then(results)};

// ---------- match report
var timer;function later(){clearTimeout(timer);timer=setTimeout(run,300)}
function chip(host,i,cls,toggle){
  var b=el(toggle?'button':'span','rc-chip '+cls,i.term);if(toggle){b.type='button';var on=extras.indexOf(i.term)>-1;b.setAttribute('aria-pressed',on);if(on)b.classList.add('picked');b.title='Click if you have really used this: it will be added to Skills';
    b.onclick=function(){var k=extras.indexOf(i.term);if(k>-1)extras.splice(k,1);else extras.push(i.term);run()}}
  var t=i.level==='nice'?'nice to have':i.level==='resp'?'role':'required';if(i.near)t+=', related: '+i.near;if(!toggle)b.title=t;
  if(i.level==='nice')b.appendChild(el('small','',' nice'));host.appendChild(b)}
function card(t,sub){var c=el('div','rc-sub');c.appendChild(el('h4','',t));if(sub)c.appendChild(el('p','mute st',sub));return c}
function run(){
  var out=$('res');out.innerHTML='';var d=cur(),jd=$('jd').value;
  $('jdn').textContent=jd.trim()?jd.trim().split(/\s+/).length+' words':'';
  $('build').disabled=!(d&&jd.trim());
  $('bhint').textContent=!d?'Import a baseline first.':!jd.trim()?'Pick or paste a job description.':'';
  if(!d||!jd.trim()){out.appendChild(el('p','mute st',!d?'Import a baseline resume to start.':'Pick a role or paste a job description to see the match.'));return}
  var r=RC.analyse(jd,RB.flatten(d));
  var top=el('div','rc-top');var sc=el('div','rc-score'+(r.score===null?'':r.score>=75?' hi':r.score>=50?' mid':' lo'));sc.appendChild(el('b','',r.score===null?'–':r.score+'%'));sc.appendChild(el('span','','keyword match'));top.appendChild(sc);
  var miss=r.items.filter(function(i){return i.status==='missing'}),part=r.items.filter(function(i){return i.status==='partial'}),ok=r.items.filter(function(i){return i.status==='match'});
  var st=el('div','stats');[['Matched',ok.length,'ok'],['Related',part.length,''],['Missing',miss.length,miss.length?'bad':'']].forEach(function(x){var q=el('div','stat '+x[2]);q.appendChild(el('b','',x[1]));q.appendChild(el('span','',x[0]));st.appendChild(q)});top.appendChild(st);out.appendChild(top);
  if(base.consulting&&base.inhouse){var o=active==='consulting'?'inhouse':'consulting',so=score(o),line=el('p','st');line.textContent='Consulting baseline '+score('consulting')+'% · In-house baseline '+score('inhouse')+'%. ';
    if(so!==null&&so>r.score){var b=el('button','link','Switch to the '+SLOTS[o]+' baseline');b.type='button';b.onclick=function(){active=o;paintBase();built=null;paintPreview();run()};line.appendChild(b)}out.appendChild(line)}
  if(r.score===null)out.appendChild(el('p','empty','No known skill keywords were found in that posting. Check that you pasted the full description.'));
  var c=card('Missing from your resume','Tick the ones you have really used to add them to Skills.');var w=el('div','rc-chips');if(miss.length)miss.sort(function(a,b){return (b.level==='req')-(a.level==='req')}).forEach(function(i){chip(w,i,'miss',true)});else w.appendChild(el('span','mute st','Nothing missing.'));c.appendChild(w);out.appendChild(c);
  c=card('Related only','You have a neighbouring skill. Tick only if it is genuinely the same.');w=el('div','rc-chips');if(part.length)part.forEach(function(i){chip(w,i,'part',true)});else w.appendChild(el('span','mute st','None.'));c.appendChild(w);out.appendChild(c);
  c=card('Already covered');w=el('div','rc-chips');if(ok.length)ok.forEach(function(i){chip(w,i,'ok',false)});else w.appendChild(el('span','mute st','No overlap found.'));c.appendChild(w);out.appendChild(c);
  var e=r.experience;c=card('Experience asked');c.appendChild(el('p','st',(e.ask===null?'The posting does not state years.':'Posting asks for '+e.ask+'+ years.')+' '+(e.have===null?'Your resume does not state years.':'Your resume says '+e.have+'+ years.')));
  if(e.ask!==null&&e.have!==null&&e.ask>e.have)c.appendChild(el('p','st err','Short by '+(e.ask-e.have)+' year(s). Check the experience gate before applying.'));out.appendChild(c);
  c=card('What to improve');var ol=el('ol','rc-list st');RC.tips(r).slice(0,8).forEach(function(x){ol.appendChild(el('li','',x))});c.appendChild(ol);out.appendChild(c);
}
$('jd').oninput=function(){built=null;paintPreview();later()};
$('clj').onclick=function(){$('jd').value='';job=null;$('jsel').textContent='';extras=[];built=null;paintPreview();run()};

// ---------- build, preview, PDF
function kb(){return jget(AK,api)}
function build(){
  var d=cur(),jd=$('jd').value;if(!d||!jd.trim())return;
  var fb=$('fb').value,a=kb(),useAI=a.on&&a.key;
  $('pvstat').textContent=useAI?'Asking Claude…':'Building…';$('build').disabled=true;$('regen').disabled=true;
  var done=function(res){built=res;built.beforeScore=RC.analyse(jd,RB.flatten(d)).score;built.afterScore=RC.analyse(jd,RB.flatten(res.resume)).score;paintPreview();$('build').disabled=false};
  if(useAI){RB.callClaude({key:a.key,model:a.model,baseline:d,jd:jd,feedback:fb,extras:extras}).then(function(r){r.mode='Claude';r.unknown=[];done(r)})
    .catch(function(e){$('pvstat').textContent='Claude failed ('+e.message+'). Falling back to the offline rules.';var r=RB.tailor(d,jd,{feedback:fb,extras:extras});r.mode='offline';r.warnings=[];done(r)})}
  else{var r=RB.tailor(d,jd,{feedback:fb,extras:extras});r.mode='offline';r.warnings=RB.guard(d,r.resume,r.resume._extras.concat(r.resume._userSummary?[r.resume._userSummary]:[]));done(r)}
}
function scaleIt(){var w=$('pvw'),p=w.querySelector('.paper');if(!p)return;var s=Math.min(1,w.clientWidth/(595.28*96/72));p.style.transform='scale('+s+')';w.style.height=(p.offsetHeight*s)+'px'}
function paintPreview(){
  var pv=$('pv'),notes=$('pvnotes');notes.innerHTML='';$('pdf').disabled=!built;$('regen').disabled=!built;
  if(!built){pv.className='pv-empty';pv.textContent='The preview appears here after you build.';$('pvw').style.height='';$('pvstat').textContent='Nothing built yet.';return}
  var f=RB.fit(window.jspdf.jsPDF,built.resume);built.fit=f;pv.className='';pv.innerHTML=RB.toHTML(built.resume,f);scaleIt();
  $('pvstat').textContent=(f.fits?'One page, '+f.fs+' pt':'Does not fit one page even at '+f.fs+' pt')+(f.dropped.length?', '+f.dropped.length+' least relevant item(s) left out':'')+'. Keyword match '+built.beforeScore+'% → '+built.afterScore+'%. Built '+built.mode+'.';
  (built.warnings||[]).forEach(function(x){notes.appendChild(el('li','err','Check: '+x))});
  if(f.dropped.length)notes.appendChild(el('li','','Left out to fit one page: '+f.dropped.join('; ')));
  (built.notes||[]).forEach(function(x){notes.appendChild(el('li','',x))});
  (built.unknown||[]).forEach(function(x){notes.appendChild(el('li','mute','Not understood in offline mode: "'+x+'". Use commands like emphasise / drop / add skill / summary: / shorter, or turn on Claude mode.'))});
  (built.suggestions||[]).forEach(function(x){notes.appendChild(el('li','mute','Gap to close if true: '+x))});
}
$('build').onclick=function(){build()};$('regen').onclick=function(){build()};
$('pdf').onclick=function(){if(!built||!built.fit)return;var doc=RB.toPDF(window.jspdf.jsPDF,built.resume,built.fit);
  var co=(job&&job.company)||'job',nm=(cur().name||'Resume').replace(/\s+/g,'_');
  doc.save(nm+'_'+(active==='inhouse'?'Strategy':'Consulting')+'_'+co.replace(/[^A-Za-z0-9]+/g,'-')+'.pdf')};
window.addEventListener('resize',scaleIt);

// ---------- optional Claude settings (own key, this browser only)
$('akey').value=api.key||'';$('amodel').value=api.model||'claude-sonnet-5-5';$('aon').checked=!!api.on;
function saveApi(){api={key:$('akey').value.trim(),model:$('amodel').value.trim()||'claude-sonnet-5-5',on:$('aon').checked};jset(AK,api)}
['akey','amodel','aon'].forEach(function(i){$(i).onchange=saveApi});

paintBase();paintPreview();run();
if(window.Theme)Theme.mount(document.querySelector('.bar'));
})();
