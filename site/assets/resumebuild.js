(function(root){
'use strict';
// Builds a job-specific version of a structured baseline resume. Never invents anything:
// offline mode only reorders, trims and emphasises what the baseline already says; Claude mode is checked by guard().
var RC=(typeof module!=='undefined'&&typeof require!=='undefined')?require('./resumecheck.js'):root.ResumeCheck;
function clone(o){return JSON.parse(JSON.stringify(o))}
function uniq(a){var s={},o=[];a.forEach(function(x){var k=String(x).toLowerCase();if(x&&!s[k]){s[k]=1;o.push(x)}});return o}
function has(t,q){return String(t||'').toLowerCase().indexOf(String(q).toLowerCase())>-1}

function flatten(r){
  var L=[r.summary];
  (r.experience||[]).forEach(function(e){L.push(e.head,e.sub||'');(e.bullets||[]).forEach(function(b){L.push(b)})});
  (r.projects||[]).forEach(function(p){L.push(p.name+(p.stack?' ('+p.stack+')':'')+': '+p.text)});
  (r.publications||[]).forEach(function(p){L.push(p.text)});
  (r.skills||[]).forEach(function(g){L.push(g.label+': '+g.items.join(', '))});
  (r.education||[]).forEach(function(e){L.push(e.degree+' '+e.dates,e.school)});
  return L.filter(Boolean).join('\n');
}

// ---- feedback commands (offline mode). Anything else is returned as "unknown".
function splitList(s){return String(s).split(/\s*(?:,|;|\band\b|\/)\s*/i).map(function(x){return x.trim()}).filter(Boolean)}
function parseFeedback(text){
  var f={emph:[],drop:[],add:[],summary:'',short:false,keepAll:false,unknown:[]};
  String(text||'').split(/\r?\n/).forEach(function(line){
    var l=line.trim();if(!l)return;var m;
    if((m=l.match(/^summary\s*:\s*(.+)$/i)))f.summary=m[1].trim();
    else if((m=l.match(/^(?:emphasi[sz]e|focus on|prioriti[sz]e|highlight|lead with)\s*[:\-]?\s*(.+)$/i)))f.emph=f.emph.concat(splitList(m[1]));
    else if((m=l.match(/^(?:drop|remove|delete|cut|exclude|hide)\s*[:\-]?\s*(.+)$/i)))f.drop=f.drop.concat(splitList(m[1]));
    else if((m=l.match(/^add(?: skills?)?\s*[:\-]?\s*(.+)$/i)))f.add=f.add.concat(splitList(m[1]));
    else if(/^(?:shorter|short|trim|concise|tighten)\b/i.test(l))f.short=true;
    else if(/^(?:keep all|do not drop|don'?t drop|no trimming)\b/i.test(l))f.keepAll=true;
    else f.unknown.push(l);
  });
  return f;
}
// skill family (resumecheck LEX) -> the baseline skill group it belongs in, matched on the group label
var FAM_GROUP=[[/^(strat|ops)$/,/Strategy/i],[/^(fin|deal)$/,/Commercial|Financial/i],[/^bd$/,/Business Development/i],[/^lead$/,/Leadership|Stakeholder/i],[/^cap$/,/Capital|Partnership/i],[/^(ana|tool)$/,/Analytics/i],[/^sector$/,/Industr/i]];
function groupFor(r,term){
  var fam='';RC.LEX.forEach(function(e){if(e[0].toLowerCase()===String(term).toLowerCase())fam=e[1]});
  for(var i=0;i<FAM_GROUP.length;i++){if(FAM_GROUP[i][0].test(fam)){for(var g=0;g<r.skills.length;g++)if(FAM_GROUP[i][1].test(r.skills[g].label))return g}}
  return r.skills.length-1;
}

function tailor(base,jd,opts){
  opts=opts||{};
  var r=clone(base),notes=[],W={},fb=parseFeedback(opts.feedback);
  RC.jdTerms(jd).forEach(function(t){W[t.name]=t.w});
  var jdLow=String(jd||'').toLowerCase();
  function boost(text){var b=0;fb.emph.forEach(function(e){if(has(text,e))b+=6});return b}
  function score(text){var s=boost(text);RC.termsIn(text).forEach(function(t){s+=W[t]||0});if(/\d/.test(text))s+=.3;return s}
  // drops
  function keep(text){for(var i=0;i<fb.drop.length;i++)if(has(text,fb.drop[i]))return false;return true}
  var dropped=[];
  r.experience.forEach(function(e){e.bullets=e.bullets.filter(function(b){if(keep(b))return true;dropped.push(b.slice(0,50));return false})});
  r.projects=r.projects.filter(function(p){if(keep(p.name+' '+p.text))return true;dropped.push(p.name);return false});
  r.skills.forEach(function(g){g.items=g.items.filter(function(i){if(keep(i))return true;dropped.push(i);return false})});
  if(dropped.length)notes.push('Removed as you asked: '+dropped.join('; '));
  // bullets: most relevant first, within each role
  r.experience.forEach(function(e){
    var arr=e.bullets.map(function(b,i){return {b:b,i:i,s:score(b)}});
    arr.sort(function(a,b){return b.s-a.s||a.i-b.i});
    if(arr.some(function(x,k){return x.i!==k}))notes.push('Reordered the bullets under '+e.head.split(/[|(]/)[0].trim().slice(0,40)+' to lead with what this job asks for.');
    e.bullets=arr.map(function(x){return x.b});e._scores=arr.map(function(x){return x.s});
  });
  var ps=r.projects.map(function(p,i){return {p:p,i:i,s:score(p.name+' '+p.stack+' '+p.text)}}).sort(function(a,b){return b.s-a.s||a.i-b.i});
  if(ps.some(function(x,k){return x.i!==k}))notes.push('Reordered the projects by relevance.');
  r.projects=ps.map(function(x){return x.p});r._pscores=ps.map(function(x){return x.s});
  // skills: matched items first inside each group, groups ordered by relevance
  r.skills.forEach(function(g){
    var arr=g.items.map(function(it,i){return {it:it,i:i,s:score(it)+(it.length>2&&has(jdLow,it)?1:0)}});
    arr.sort(function(a,b){return b.s-a.s||a.i-b.i});g.items=arr.map(function(x){return x.it});g._s=arr.reduce(function(a,x){return a+x.s},0);
  });
  var gs=r.skills.map(function(g,i){return {g:g,i:i}}).sort(function(a,b){return b.g._s-a.g._s||a.i-b.i});
  if(gs.some(function(x,k){return x.i!==k}))notes.push('Moved the most relevant skill groups to the top.');
  r.skills=gs.map(function(x){return x.g});
  // skills the user confirms they have used (checkbox or "add ..." feedback)
  var extras=uniq((opts.extras||[]).concat(fb.add));
  extras.forEach(function(x){
    var have=false;r.skills.forEach(function(g){g.items.forEach(function(i){if(i.toLowerCase()===x.toLowerCase())have=true})});
    if(!have){r.skills[groupFor(r,x)].items.unshift(x)}
  });
  if(extras.length)notes.push('Added to Skills because you said you have used them: '+extras.join(', ')+'.');
  if(fb.summary){r.summary=fb.summary;notes.push('Summary replaced with the text you wrote.')}
  r._extras=extras;r._userSummary=fb.summary||'';
  r._opts={short:fb.short,keepAll:fb.keepAll};
  return {resume:r,notes:notes,unknown:fb.unknown};
}

// ---- guard: nothing in the tailored resume may be a fact the baseline (or the user) did not state
function nums(t){return (String(t).match(/\d[\d,.]*\+?%?/g)||[]).map(function(x){return x.replace(/[,.]$/,'')})}
function guard(base,out,allowed){
  var warn=[],bt=flatten(base)+'\n'+(allowed||[]).join('\n'),bn={};nums(bt).forEach(function(n){bn[n]=1});
  var seen={};nums(flatten(out)).forEach(function(n){if(!bn[n]&&!seen[n]){seen[n]=1;warn.push('Number "'+n+'" is not in your baseline resume. Remove it unless it is true.')}});
  var bs={};base.skills.forEach(function(g){g.items.forEach(function(i){bs[i.toLowerCase()]=1})});(allowed||[]).forEach(function(i){bs[String(i).toLowerCase()]=1});
  out.skills.forEach(function(g){g.items.forEach(function(i){if(!bs[i.toLowerCase()])warn.push('Skill "'+i+'" is not in your baseline skills.')})});
  return warn;
}

// ---- Claude mode (optional, your own API key). The model may only change text; structure and facts come from the baseline.
var SYS='You tailor a resume to one job. Rules: (1) Use ONLY facts present in the BASELINE JSON. Never invent employers, titles, dates, numbers, metrics, skills, tools or projects. (2) You may reorder, shorten, merge and reword bullets, reorder skills, and rewrite the summary, using baseline facts only. (3) Mirror the job description wording only where the baseline genuinely supports it. (4) Keep it to one page (about 500 to 600 words). Write in the register of a strategy consulting or corporate strategy resume: lead each bullet with the outcome and its scale. (5) Follow the CANDIDATE FEEDBACK. (6) Skills the candidate confirms in CONFIRMED_EXTRA_SKILLS may be added. Return ONLY a JSON object: {"summary": string, "experience": [{"bullets": [string]}] (same entries, same order as baseline), "projects": [{"name": string, "text": string}], "skills": [{"label": string, "items": [string]}], "changes": [string], "suggestions": [string]}. "suggestions" are honest gaps the candidate could close if true; do not apply them.';
function jsonFrom(t){var a=t.indexOf('{'),b=t.lastIndexOf('}');if(a<0||b<a)throw new Error('The reply had no JSON');return JSON.parse(t.slice(a,b+1))}
function applyModel(base,m,extras){
  var r=clone(base);
  if(typeof m.summary==='string'&&m.summary.trim())r.summary=m.summary.trim();
  if(!Array.isArray(m.experience)||m.experience.length!==base.experience.length)throw new Error('The model changed the number of jobs; rejected.');
  m.experience.forEach(function(e,i){if(e&&Array.isArray(e.bullets)&&e.bullets.length)r.experience[i].bullets=e.bullets.map(String)});
  if(Array.isArray(m.projects)){var by={};base.projects.forEach(function(p){by[p.name]=p});var np=[];m.projects.forEach(function(p){if(p&&by[p.name]){var q=clone(by[p.name]);if(p.text)q.text=String(p.text);np.push(q)}});if(np.length)r.projects=np}
  if(Array.isArray(m.skills)&&m.skills.length)r.skills=m.skills.map(function(g){return {label:String(g.label||''),items:(g.items||[]).map(String)}}).filter(function(g){return g.label&&g.items.length});
  r._extras=extras||[];
  return r;
}
function callClaude(o){
  var user='BASELINE:\n'+JSON.stringify(o.baseline)+'\n\nJOB DESCRIPTION:\n'+o.jd+'\n\nCANDIDATE FEEDBACK:\n'+(o.feedback||'(none)')+'\n\nCONFIRMED_EXTRA_SKILLS: '+JSON.stringify(o.extras||[]);
  return fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':o.key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
    body:JSON.stringify({model:o.model||'claude-sonnet-5-5',max_tokens:4000,system:SYS,messages:[{role:'user',content:user}]})})
   .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error((j&&j.error&&j.error.message)||('HTTP '+r.status));return j})})
   .then(function(j){var t=(j.content||[]).map(function(c){return c.text||''}).join('');var m=jsonFrom(t);
     var r=applyModel(o.baseline,m,o.extras);return {resume:r,notes:(m.changes||[]).map(String),suggestions:(m.suggestions||[]).map(String),warnings:guard(o.baseline,r,o.extras)}});
}

// ---- layout shared by preview and PDF (jsPDF measures the text, so the preview and the file agree on what fits)
var PAGE={w:595.28,h:841.89,m:34};
function clean(t){return String(t==null?'':t).replace(/\b([Aa]) \u20b9\s*/g,'$1n INR ').replace(/\u20b9\s*/g,'INR ').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/\u2192/g,'->').replace(/\u2265/g,'>=').replace(/\u00a0/g,' ').replace(/\s+/g,' ').replace(/[^\u0020-\u007e\u00a1-\u00ff\u2013\u2014\u2022\u00b7]/g,'').trim()}
function layout(doc,r,fs,draw,hidden){
  var M=PAGE.m,CW=PAGE.w-2*M,y=M,lh=fs*1.28;hidden=hidden||{};
  function font(st,sz){doc.setFont('helvetica',st);doc.setFontSize(sz||fs)}
  function tw(t,st,sz){font(st,sz);return doc.getTextWidth(t)}
  // runs: [{t,st,url}] wrapped to width w starting at x; returns number of lines
  function runs(rs,x,w,sz){
    sz=sz||fs;var words=[];
    rs.forEach(function(run){clean(run.t).split(' ').forEach(function(wd){if(wd)words.push({t:wd,st:run.st||'normal',url:run.url})})});
    var lines=[[]],cx=x;
    words.forEach(function(wd){
      var ww=tw(wd.t,wd.st,sz),sp=lines[lines.length-1].length?tw(' ',wd.st,sz):0;
      if(lines[lines.length-1].length&&cx+sp+ww>x+w){lines.push([]);cx=x;sp=0}
      lines[lines.length-1].push(wd);cx+=sp+ww;
    });
    if(draw)lines.forEach(function(ln,li){
      var px=x,seg=null,segs=[];
      ln.forEach(function(wd){if(seg&&seg.st===wd.st&&seg.url===wd.url)seg.t+=' '+wd.t;else{seg={t:wd.t,st:wd.st,url:wd.url};segs.push(seg)}});
      segs.forEach(function(sg){font(sg.st,sz);var yy=y+li*lh;if(sg.url)doc.textWithLink(sg.t,px,yy,{url:sg.url});else doc.text(sg.t,px,yy);px+=tw(sg.t,sg.st,sz)+tw(' ',sg.st,sz)});
    });
    return lines.length;
  }
  function heading(t){y+=lh*.45;font('bold',fs);if(draw){doc.text(t.toUpperCase(),M,y);doc.setDrawColor(120);doc.setLineWidth(.5);doc.line(M,y+2.5,M+CW,y+2.5)}y+=lh*.95}
  function bullet(rs){var n;if(draw){font('normal',fs);doc.text('\u2022',M+3,y)}n=runs(rs,M+13,CW-13);y+=n*lh+fs*.16}
  // header
  font('bold',fs+9);if(draw)doc.text(clean(r.name),M,y+fs*.6);y+=(fs+9)*1.05;
  var c=r.contact,parts=[{t:c.email},{t:c.phone},{t:c.location}].filter(function(p){return p.t});(c.links||[]).forEach(function(l){parts.push({t:l.label,url:l.url})});
  var rs=[];parts.forEach(function(p,i){if(i)rs.push({t:'|',st:'normal'});rs.push({t:p.t,st:'normal',url:p.url})});
  var n=runs(rs,M,CW,fs-.5);y+=n*lh;
  // summary
  heading('Summary');n=runs([{t:r.summary}],M,CW);y+=n*lh;
  heading('Experience');
  r.experience.forEach(function(e,ei){
    var bl=e.bullets.filter(function(b,bi){return !hidden[ei+':'+bi]});
    font('bold',fs);var dw=tw(e.dates,'normal',fs);
    if(draw){font('normal',fs);doc.text(clean(e.dates),M+CW-dw,y)}
    n=runs([{t:e.head,st:'bold'}],M,CW-dw-8);y+=n*lh;
    if(e.sub){n=runs([{t:e.sub,st:'italic'}],M,CW,fs-.5);y+=n*lh}
    bl.forEach(function(b){bullet([{t:b}])});y+=fs*.25;
  });
  if(r.projects.length){heading('Projects');r.projects.forEach(function(p,pi){if(hidden['p:'+pi])return;bullet([{t:p.name+(p.stack?' ('+p.stack+')':'')+':',st:'bold'},{t:p.text}])})}
  if(r.publications.length){heading(r.pubTitle||'Publications');r.publications.forEach(function(p){bullet([{t:p.text,url:p.url}])})}
  heading('Skills');r.skills.forEach(function(g){var k=runs([{t:g.label+':',st:'bold'},{t:g.items.join(', ')}],M,CW);y+=k*lh+fs*.1});
  heading('Education');r.education.forEach(function(e){var dw=tw(e.dates,'normal',fs);if(draw){font('normal',fs);doc.text(clean(e.dates),M+CW-dw,y)}n=runs([{t:e.degree,st:'bold'}],M,CW-dw-8);y+=n*lh;n=runs([{t:e.school}],M,CW);y+=n*lh});
  return y;
}
// pick the largest font that fits one page; if none does, drop the least relevant bullets/projects one by one
function fit(jsPDF,r,minFs){
  var doc=new jsPDF({unit:'pt',format:'a4'}),hidden={},limit=PAGE.h-PAGE.m,dropped=[];
  minFs=minFs||8.5;
  var cand=[];
  r.experience.forEach(function(e,ei){(e._scores||[]).forEach(function(s,bi){if(bi>=2&&e.bullets.length>2)cand.push({k:ei+':'+bi,s:s,t:e.bullets[bi]})})});
  r.projects.forEach(function(p,pi){cand.push({k:'p:'+pi,s:(r._pscores||[])[pi]||0,t:p.name})});
  cand.sort(function(a,b){return a.s-b.s});
  var sizes=[];for(var s=10.5;s>=minFs-.001;s-=.25)sizes.push(s);
  if(r._opts&&r._opts.short){sizes=sizes.filter(function(x){return x>=9.5});var n=Math.ceil(cand.length*.5);while(n-->0&&cand.length){var c0=cand.shift();hidden[c0.k]=1;dropped.push(c0.t.slice(0,60))}}
  for(;;){
    for(var i=0;i<sizes.length;i++){if(layout(doc,r,sizes[i],false,hidden)<=limit)return {fs:sizes[i],hidden:hidden,dropped:dropped,fits:true}}
    if(!cand.length||(r._opts&&r._opts.keepAll))return {fs:minFs,hidden:hidden,dropped:dropped,fits:false};
    var c=cand.shift();hidden[c.k]=1;dropped.push(c.t.slice(0,60));
  }
}
function esc(t){return String(t==null?'':t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function toHTML(r,f){
  var h=[],fs=f.fs;
  h.push('<div class="pv-name">'+esc(r.name)+'</div>');
  var c=r.contact,parts=[c.email,c.phone,c.location].filter(Boolean).map(esc);(c.links||[]).forEach(function(l){parts.push('<a href="'+esc(l.url)+'" target="_blank" rel="noopener noreferrer">'+esc(l.label)+'</a>')});
  h.push('<div class="pv-contact">'+parts.join(' &nbsp;|&nbsp; ')+'</div>');
  function sec(t){h.push('<div class="pv-h">'+esc(t)+'</div>')}
  sec('Summary');h.push('<p>'+esc(r.summary)+'</p>');
  sec('Experience');
  r.experience.forEach(function(e,ei){
    h.push('<div class="pv-row"><b>'+esc(e.head)+'</b><span>'+esc(e.dates)+'</span></div>');if(e.sub)h.push('<div class="pv-sub">'+esc(e.sub)+'</div>');
    h.push('<ul>');e.bullets.forEach(function(b,bi){if(!f.hidden[ei+':'+bi])h.push('<li>'+esc(b)+'</li>')});h.push('</ul>');
  });
  if(r.projects.length){sec('Projects');h.push('<ul>');r.projects.forEach(function(p,pi){if(!f.hidden['p:'+pi])h.push('<li><b>'+esc(p.name)+(p.stack?' ('+esc(p.stack)+')':'')+':</b> '+esc(p.text)+'</li>')});h.push('</ul>')}
  if(r.publications.length){sec(r.pubTitle||'Publications');h.push('<ul>');r.publications.forEach(function(p){h.push('<li>'+esc(p.text)+'</li>')});h.push('</ul>')}
  sec('Skills');r.skills.forEach(function(g){h.push('<p class="pv-sk"><b>'+esc(g.label)+':</b> '+esc(g.items.join(', '))+'</p>')});
  sec('Education');r.education.forEach(function(e){h.push('<div class="pv-row"><b>'+esc(e.degree)+'</b><span>'+esc(e.dates)+'</span></div><div>'+esc(e.school)+'</div>')});
  return '<div class="paper" style="font-size:'+fs+'pt">'+h.join('')+'</div>';
}
function toPDF(jsPDF,r,f){
  var doc=new jsPDF({unit:'pt',format:'a4'});doc.setProperties({title:r.name+' - Resume',author:r.name});
  layout(doc,r,f.fs,true,f.hidden);return doc;
}
var api={flatten:flatten,parseFeedback:parseFeedback,tailor:tailor,guard:guard,callClaude:callClaude,applyModel:applyModel,fit:fit,toHTML:toHTML,toPDF:toPDF,layout:layout,PAGE:PAGE,SYS:SYS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ResumeBuild=api;
})(typeof window!=='undefined'?window:this);
