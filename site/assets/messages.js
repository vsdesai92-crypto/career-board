(function(root){
'use strict';
// Cover notes and outreach messages built from a baseline resume. Pure functions (plus an optional Claude call).
// Works in the browser and in node (tests). Offline mode only quotes the baseline; it never invents facts.
var RC=(typeof module!=='undefined'&&typeof require!=='undefined')?require('./resumecheck.js'):root.ResumeCheck;

var TYPES=[
 {k:'cover',label:'Cover note',words:300,desc:'For an application form or an email to the recruiter. Three of your most relevant results for this posting, plus why this firm.'},
 {k:'referral',label:'Referral ask',words:120,desc:'A LinkedIn message or email to someone at the firm. Send it before you apply: most firms credit the referrer only if the referral comes first.'},
 {k:'partner',label:'Note to a partner',words:170,desc:'A short note to a partner or practice lead in the area you want to join, asking for 20 minutes.'},
 {k:'headhunter',label:'Headhunter note',words:170,desc:'An introduction to an executive-search consultant: what you are looking for and three highlights.'},
 {k:'followup',label:'Follow-up',words:90,desc:'A nudge 5 to 7 working days after a message with no reply.'},
 {k:'thanks',label:'Thank-you',words:140,desc:'After an interview or a coffee chat, the same day.'}
];
var CONNECT={
 'IIMA alum':'I am reaching out as a fellow IIMA alum.',
 'ASU alum':'I am reaching out as a fellow Arizona State alum.',
 'PES alum':'I am reaching out as a fellow PES alum.',
 'Former colleague (Xynteo)':'I hope you are well since our time together at Xynteo.',
 'Former colleague (GTI)':'I hope you are well since our time together at GTI Energy.',
 'Client':'I hope you are well since we worked together on [the project].',
 'Partner organisation':'We crossed paths through [the programme or partnership].',
 'Met at an event':'We met at [the event].'
};

function lcfirst(s){s=String(s||'');return /^[A-Z][a-z]/.test(s)?s.charAt(0).toLowerCase()+s.slice(1):s}
function art(s){return /^[aeiou]/i.test(String(s||'').trim())?'an':'a'}
function firstName(n){return String(n||'').trim().split(/\s+/)[0]||''}
function sentences(t){return String(t||'').split(/(?<=[.!?])\s+(?=[A-Z])/).filter(Boolean)}

// What the messages say about you, read from the baseline only.
function profile(b){
  var head=(b.experience&&b.experience[0]&&b.experience[0].head)||'',parts=head.split('|');
  var co=(parts[0]||'').split(',')[0].trim(),title=(parts[1]||'').split(/[(,]/)[0].trim();
  var hl=(sentences(b.summary)[0]||'').replace(/\.$/,'');
  var m=String(b.summary||'').match(/(\d{1,2})\+?\s+years/i);
  var li='';((b.contact&&b.contact.links)||[]).forEach(function(l){if(!li&&/linkedin/i.test(l.url||l.label))li=l.label||l.url});
  return {name:b.name||'',first:firstName(b.name),email:(b.contact&&b.contact.email)||'',phone:(b.contact&&b.contact.phone)||'',linkedin:li,
    headline:hl,short:hl.split(/,\s/)[0],currentCo:co,currentTitle:title,years:m?m[1]:''};
}
// A bullet shortened to its headline result: the part before " – " or ";".
function shorten(b){var s=String(b||'').split(/\s[\u2013\u2014-]\s|;\s/)[0].trim();return s.replace(/[.\s]+$/,'')}
function allBullets(b){var o=[];(b.experience||[]).forEach(function(e,ei){(e.bullets||[]).forEach(function(t,bi){o.push({t:t,ei:ei,bi:bi})})});return o}
// The n bullets that best match the posting (or the first bullets of the latest role when there is no posting).
function evidence(b,jd,n){
  n=n||3;var W={},list=allBullets(b);
  if(jd&&String(jd).trim())RC.jdTerms(jd).forEach(function(t){W[t.name]=t.w});
  list.forEach(function(x){var s=0;RC.termsIn(x.t).forEach(function(t){s+=W[t]||0});if(/\d/.test(x.t))s+=1.5;if(/[\u20b9$]|crore|\d\s*[MBK]\b|\d[MBK]\+/.test(x.t))s+=1;s-=x.ei*.4+x.bi*.05;x.s=s});
  list.sort(function(a,c){return c.s-a.s});
  return list.slice(0,n).map(function(x){return shorten(x.t)});
}
// Up to three posting themes your resume also covers, in plain words.
function themes(b,jd){
  if(!jd||!String(jd).trim())return [];
  var flat=flatten(b),r=RC.analyse(jd,flat);
  return r.items.filter(function(i){return i.status==='match'&&i.level!=='nice'}).sort(function(a,c){return (c.level==='req')-(a.level==='req')||c.count-a.count})
    .slice(0,3).map(function(i){var n=i.term.split(' / ')[0];return /^[A-Z]{2,}|^M&A|^MBA|^CXO/.test(n)?n:n.toLowerCase()});
}
function listJoin(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1]}
function flatten(r){
  var L=[r.summary||''];
  (r.experience||[]).forEach(function(e){L.push(e.head,e.sub||'');(e.bullets||[]).forEach(function(x){L.push(x)})});
  (r.publications||[]).forEach(function(p){L.push(p.text)});
  (r.skills||[]).forEach(function(g){L.push(g.label+': '+g.items.join(', '))});
  (r.education||[]).forEach(function(e){L.push(e.degree+' '+e.dates,e.school)});
  return L.filter(Boolean).join('\n');
}

// ctx: {type, baseline, jd, job:{company,title,url}, person:{first, rel}, why, extra, search}
function compose(ctx){
  var b=ctx.baseline,p=profile(b),job=ctx.job||{},per=ctx.person||{},co=job.company||'[firm]',ti=job.title||'[role]';
  var ev=evidence(b,ctx.jd,3),th=themes(b,ctx.jd),why=String(ctx.why||'').trim(),extra=String(ctx.extra||'').trim();
  var greet=per.first||'',conn=CONNECT[per.rel]||'',me=art(p.headline)+' '+lcfirst(p.headline),meShort=art(p.short)+' '+lcfirst(p.short);
  var cur=p.currentTitle&&p.currentCo?p.currentTitle+' at '+p.currentCo:'';
  var L=[];function add(){for(var i=0;i<arguments.length;i++)L.push(arguments[i])}
  function bullets(a){a.forEach(function(x){L.push('- '+x)})}
  switch(ctx.type){
  case 'cover':
    add('Dear '+(greet||'Hiring Team')+',','','I am writing to apply for the '+ti+' role at '+co+'. I am '+me+'.','');
    if(ev.length){add('A few results that match what the role asks for:');bullets(ev);add('')}
    add(why||'[Why '+co+' and why this role, in one or two sentences of your own: a practice, a piece of work, a person you spoke to.]','');
    if(th.length)add('The posting\'s emphasis on '+listJoin(th)+' is where my recent work has been, and where I would expect to contribute from the start.','');
    if(extra)add(extra,'');
    add('I would welcome the chance to discuss the role.','','Best regards,',p.name,[p.phone,p.email,p.linkedin].filter(Boolean).join(' | '));
    break;
  case 'referral':
    add('Hi '+(greet||'[first name]')+',','');
    add((conn?conn+' ':'')+'I am '+meShort+(cur?', currently '+cur:'')+'. I am planning to apply for the '+ti+' role at '+co+(job.url?' ('+job.url+')':'')+'.','');
    if(ev[0])add('The most relevant piece of my work: '+lcfirst(ev[0])+'.','');
    if(why)add(why,'');
    add('Would you be open to a 15-minute call about the team, or to referring me if you think I would be a fit? I am happy to send my resume.','','Thanks,',p.first);
    break;
  case 'partner':
    add('Dear '+(greet||'[first name]')+',','');
    add((conn?conn+' ':'')+'I am '+meShort+(cur?', currently '+cur:'')+'. '+(job.title?'I am applying for the '+ti+' role at '+co+', and I':'I')+' would value your view of the practice.','');
    if(ev.length){add('Two pieces of my work closest to '+(co==='[firm]'?'your practice':co+'\'s work')+':');bullets(ev.slice(0,2));add('')}
    add(why||'[One line on the work of theirs you have followed: a report, a client theme or a talk.]','');
    add('Would you have 20 minutes in the next couple of weeks? I would like to understand the practice\'s priorities and where someone with my background could help.','','Best regards,',p.name,p.linkedin);
    break;
  case 'headhunter':
    add('Hi '+(greet||'[first name]')+',','','I am '+me+'. I am exploring '+(String(ctx.search||'').trim()||'[the roles, sectors and locations you want]')+'.','');
    if(ev.length){add('Highlights:');bullets(ev);add('')}
    if(job.title)add('I noticed the '+ti+' role at '+co+'; if you are working on it, I would like to be considered.','');
    if(extra)add(extra,'');
    add('My resume is attached. Could we speak this week? I would value your view on which mandates fit.','','Best regards,',p.name,[p.phone,p.email].filter(Boolean).join(' | '));
    break;
  case 'followup':
    add('Hi '+(greet||'[first name]')+',','');
    add('Following up on my note about the '+ti+' role at '+co+'. '+(extra||'[One line of news if you have any: a new result, a talk, or that you have now applied.]'),'');
    add('If it helps, I can send a three-line summary you could forward. Would a 15-minute call next week work?','','Thanks,',p.first);
    break;
  case 'thanks':
    add('Dear '+(greet||'[first name]')+',','');
    add('Thank you for your time today discussing the '+ti+' role at '+co+'. I especially enjoyed [the part of the conversation you want to recall].','');
    if(ev[0])add('Our conversation connected closely with my work'+(p.currentCo?' at '+p.currentCo:'')+', for example: '+lcfirst(ev[0])+'.','');
    if(why)add(why,'');
    add('I look forward to the next steps.','','Best regards,',p.name);
    break;
  default:throw new Error('Unknown message type: '+ctx.type);
  }
  return L.join('\n').replace(/\n{3,}/g,'\n\n').trim();
}

function placeholders(text){return String(text||'').match(/\[[^\]\n]{2,}\]/g)||[]}
function nums(t){return (String(t).match(/\d[\d,.]*\+?%?/g)||[]).map(function(x){return x.replace(/[,.]+$/,'')})}
// Numbers in the message that appear nowhere in what the user gave (baseline, posting, own fields).
function checkNumbers(text,ctx){
  var c0=ctx.baseline.contact||{},allowed={};nums([flatten(ctx.baseline),c0.phone||'',c0.email||'',ctx.jd||'',ctx.why||'',ctx.extra||'',ctx.search||'',(ctx.job&&ctx.job.url)||'',(ctx.job&&ctx.job.title)||''].join('\n')).forEach(function(n){allowed[n]=1;allowed[n.replace(/\+$/,'')]=1});
  var out=[],seen={};nums(text).forEach(function(n){if(!allowed[n]&&!allowed[n.replace(/\+$/,'')]&&!seen[n]){seen[n]=1;out.push(n)}});return out;
}
function words(t){return (String(t||'').match(/\S+/g)||[]).length}

// ---- Claude mode (own API key). Writes the same message type in natural prose, under the same rules.
var SYS='You write short job-search messages for a senior strategy professional. Rules: (1) Use ONLY facts in the BASELINE resume JSON. Never invent employers, titles, clients, numbers, outcomes, skills or relationships. (2) You may use the job description\'s wording only where the baseline genuinely supports it. (3) Use the WHY, EXTRA and SEARCH text as the candidate\'s own words; do not embellish them. (4) Stay within the word limit. Plain text only: no markdown, no subject line unless asked. (5) British English. No cliches such as "I am excited", "passionate", "thrilled", "esteemed". (6) Where something only the candidate knows is needed and was not given, leave a short [bracketed instruction]. Return only the message.';
function prompt(ctx){
  var t=TYPES.filter(function(x){return x.k===ctx.type})[0]||TYPES[0],per=ctx.person||{},job=ctx.job||{};
  return 'MESSAGE TYPE: '+t.label+' - '+t.desc+'\nWORD LIMIT: '+t.words+'\nRECIPIENT FIRST NAME: '+(per.first||'(unknown; use a [bracket])')+'\nHOW THE CANDIDATE KNOWS THEM: '+(per.rel||'(not stated)')+
    '\nROLE: '+(job.title||'(none)')+' at '+(job.company||'(none)')+(job.url?' ('+job.url+')':'')+'\nWHY (candidate\'s words): '+(ctx.why||'(none)')+'\nEXTRA (candidate\'s words): '+(ctx.extra||'(none)')+
    '\nSEARCH (candidate\'s words): '+(ctx.search||'(none)')+'\nMOST RELEVANT RESULTS (from the baseline, in priority order): '+JSON.stringify(evidence(ctx.baseline,ctx.jd,4))+
    '\n\nBASELINE:\n'+JSON.stringify(ctx.baseline)+'\n\nJOB DESCRIPTION:\n'+(ctx.jd||'(none)');
}
function callClaude(o,ctx){
  return fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':o.key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
    body:JSON.stringify({model:o.model||'claude-sonnet-5-5',max_tokens:1500,system:SYS,messages:[{role:'user',content:prompt(ctx)}]})})
   .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error((j&&j.error&&j.error.message)||('HTTP '+r.status));return j})})
   .then(function(j){return (j.content||[]).map(function(c){return c.text||''}).join('').trim()});
}

var api={TYPES:TYPES,CONNECT:CONNECT,profile:profile,evidence:evidence,themes:themes,shorten:shorten,compose:compose,placeholders:placeholders,checkNumbers:checkNumbers,words:words,prompt:prompt,callClaude:callClaude,SYS:SYS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Messages=api;
})(typeof window!=='undefined'?window:this);
