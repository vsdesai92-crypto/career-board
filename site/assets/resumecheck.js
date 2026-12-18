(function(root){
'use strict';
// Resume vs job description checker for strategy / consulting roles. Pure functions, no network, no storage.
// Works in the browser and in node (tests).
// [canonical name, family, aliases...]. A "family" lets a near-miss count as partial
// (e.g. the JD wants "due diligence", the resume says "investment cases").
var LEX=[
 // strategy
 ['Corporate strategy','strat','corporate strategy','strategic planning','strategy development','strategy formulation','strategic roadmap','strategic initiatives'],
 ['Growth strategy','strat','growth strategy','growth strategies','growth agenda','growth initiatives'],
 ['Market entry','strat','market entry','market-entry','new market','new markets','market expansion','geographic expansion'],
 ['Go-to-market','strat','go-to-market','go to market','gtm','commercialisation','commercialization'],
 ['Market sizing','strat','market sizing','market assessment','addressable market','market size','tam','market opportunity'],
 ['Competitor benchmarking','strat','competitor benchmarking','competitive analysis','competitive landscape','benchmarking','competitor analysis'],
 ['Business case','strat','business case','business cases'],
 ['Business models','strat','business model','business models','commercial model','commercial models','operating model'],
 ['Problem structuring','strat','problem structuring','problem solving','problem-solving','structured thinking','hypothesis-driven','hypothesis driven','issue tree'],
 ['Value creation','strat','value creation','value-creation','value levers'],
 ['Portfolio strategy','strat','portfolio strategy','portfolio planning','portfolio plans','capital allocation'],
 ['Pricing','strat','pricing','pricing strategy','revenue management'],
 ['Transformation','ops','transformation','performance improvement','operational excellence','cost reduction','cost optimisation','cost optimization','turnaround'],
 ['Digital / AI strategy','ops','digital strategy','digital transformation','ai strategy','analytics strategy','digitalisation','digitalization'],
 ['Programme management','ops','programme management','program management','pmo','project management','programme delivery','program delivery'],
 // deals and finance
 ['M&A','deal','m&a','mergers','acquisitions','mergers and acquisitions','inorganic','post-merger','integration planning'],
 ['Due diligence','deal','due diligence','commercial due diligence','cdd','diligence'],
 ['Private equity','deal','private equity','pe fund','pe funds','portfolio companies','portfolio company','pe portfolio'],
 ['Investment cases','deal','investment case','investment cases','investment decisions','investment thesis','go/no-go'],
 ['Financial modelling','fin','financial modelling','financial modeling','financial model','financial models','valuation','dcf','npv','irr'],
 ['Unit economics / P&L','fin','unit economics','p&l','profitability','margin improvement','financial viability'],
 ['Risk assessment','fin','risk assessment','risk management','risk analysis'],
 ['Catalytic / blended finance','cap','catalytic capital','blended finance','impact investing','impact fund','philanthropic','grant','grants','grant portfolio'],
 ['Partnerships','cap','partnerships','partnership','alliances','joint venture','joint ventures','multi-party','ecosystem partners'],
 ['Startups / innovation','cap','startups','start-ups','venture','ventures','innovation','accelerator','incubator'],
 // business development and clients
 ['Business development','bd','business development','origination','client origination','originated','new business','sales pipeline','pipeline management','account growth'],
 ['Proposals','bd','proposal','proposals','rfp','rfps','bids','bid management'],
 ['Client relationships','bd','client relationships','client relationship','client management','account management','client-facing','client service','trusted advisor'],
 ['Practice building','bd','practice building','practice development','build the practice','grow the practice','offerings','solution development','ip development'],
 ['CXO engagement','lead','cxo','cxos','c-suite','c-level','ceo','senior leadership','senior executives','board-level','boardroom','executive stakeholders'],
 ['Stakeholder management','lead','stakeholder management','stakeholder','stakeholders','cross-functional','government engagement'],
 ['Team leadership','lead','team leadership','lead teams','leading teams','people management','manage teams','managing teams','team of','team management','lead a team'],
 ['Coaching / talent','lead','mentoring','mentor','coaching','talent development','develop junior','people development','apprenticeship'],
 ['Thought leadership','lead','thought leadership','publications','white paper','white papers','speaking','speaker','conferences','point of view','points of view'],
 // sectors
 ['Energy transition','sector','energy transition','renewable','renewables','clean energy','cleantech','new energy','low-carbon','low carbon'],
 ['Sustainability / ESG','sector','sustainability','esg','net zero','net-zero','decarbonisation','decarbonization','climate','carbon'],
 ['Power & utilities','sector','power and utilities','utilities','utility','power sector','power trading','power trader','electricity','grid','discoms'],
 ['Oil & gas','sector','oil and gas','oil & gas','oil major','upstream','downstream','midstream','natural gas','gas utility','lng','refining','petrochemicals'],
 ['Hydrogen','sector','hydrogen','green hydrogen','electrolyser','electrolyzer'],
 ['Energy storage / batteries','sector','energy storage','battery','batteries','bess','energy-storage'],
 ['Bioenergy','sector','biofuels','biogas','compressed biogas','compressed-biogas','cbg','bioenergy','saf','ethanol','new-fuels','new fuels'],
 ['Carbon markets / CCUS','sector','carbon markets','carbon credits','ccus','carbon capture'],
 ['Metals & mining','sector','metals and mining','metals & mining','metals','mining','steel','steel maker','aluminium','aluminum'],
 ['Chemicals','sector','chemicals','chemical'],
 ['Industrials / manufacturing','sector','industrials','industrial','manufacturing','contract manufacturing'],
 ['Infrastructure','sector','infrastructure','infra'],
 ['Mobility / EV','sector','mobility','electric vehicles','electric vehicle','ev','e-mobility'],
 ['Public sector / policy','sector','public sector','government','policy','regulatory','regulation','multilateral','development finance'],
 // analysis and tools
 ['Data analysis','ana','data analysis','analytics','quantitative','quantitative analysis','data-driven','performance analytics'],
 ['Scenario modelling','ana','scenario modelling','scenario modeling','scenario analysis','sensitivity analysis','forecasting','predictive risk models'],
 ['Research','ana','market research','secondary research','primary research','research','expert interviews'],
 ['Excel / PowerPoint','tool','excel','powerpoint','ms office','microsoft office','storyline','storylining'],
 ['AI tools','tool','ai-assisted','generative ai','genai','gen ai','llm','llms','ai tools','chatgpt','copilot'],
 // background
 ['MBA','bg','mba','tier-1 mba','tier 1 mba','top-tier mba','iim','iims','iima'],
 ['Engineering background','bg','engineering degree','engineering background','b.e.','btech','b.tech','mechanical engineering','engineering'],
 ['International experience','bg','international','global','cross-border','multi-country','usa','u.s.','uk','europe']
];
var STOP='the a an and or of to in for on with by at from as is are be this that these those you your we our us will can may must should have has had not but if than then so such it its their they them who which what when where how all any each per via also more most other into over under about across within without between including include includes using use used work working works role team teams company firm firms join looking ability strong good great new well plus years year experience skills skill required preferred responsibilities requirements qualifications etc one two three build building develop developing design designing support help make like get able knowledge understanding understand excellent candidate position opportunity business consulting consultant consultants client clients strategy strategic manager senior india office offices people based level'.split(' ');
function esc(s){return s.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&')}
var RX={};LEX.forEach(function(e){RX[e[0]]=e.slice(2).map(function(a){return new RegExp('(^|[^a-z0-9+#&])'+esc(a)+'(?=$|[^a-z0-9+#&])','g')})});
function norm(t){return (' '+String(t||'').toLowerCase().replace(/[\u2018\u2019]/g,"'").replace(/[\u2013\u2014]/g,'-').replace(/\u00a0/g,' ')+' ')}
function count(text,name){var n=0;RX[name].forEach(function(r){r.lastIndex=0;var m=text.match(r);if(m)n+=m.length});return n}
// Split the JD into sections so "nice to have" terms weigh less than "requirements".
function sections(jd){
  var state='req',out=[];
  String(jd||'').split(/\r?\n/).forEach(function(line){
    var l=line.trim();if(!l)return;
    var head=l.length<=70&&(/:\s*$/.test(l)||(!/[.;]$/.test(l)&&l.split(/\s+/).length<=7));
    if(head){
      if(/(preferred|nice to have|nice-to-have|bonus|good to have|desirable|a plus|extra credit|even better)/i.test(l)){state='nice';return}
      if(/(requirement|qualification|what you.?ll need|you have|must have|who you are|minimum|skills|about you|what we.?re looking|profile|you bring|you are)/i.test(l)){state='req';return}
      if(/(responsibilit|what you.?ll do|the role|day to day|you will|in this role|your impact|key accountabilities|job purpose)/i.test(l)){state='resp';return}
      if(/(benefit|perks|about us|about the company|who we are|why join|compensation|equal opportunity|diversity|our commitment)/i.test(l)){state='skip';return}
    }
    if(state!=='skip')out.push([state,l]);
  });
  return out;
}
function experience(jd,resume){
  var ask=null,m,rx=/(\d{1,2})\s*(?:\+|-|to|\u2013)?\s*(\d{1,2})?\s*\+?\s*(?:years?|yrs?)\b/gi,t=String(jd||'');
  while((m=rx.exec(t))){var ctx=t.slice(Math.max(0,m.index-60),m.index+90).toLowerCase();if(/experience|exp\b|work|industry|professional|consulting|post[- ]mba|relevant/.test(ctx)){var v=+m[1];if(ask===null)ask=v}}
  var have=null;rx=/(\d{1,2})\s*\+?\s*(?:years?|yrs?)\b/gi;t=String(resume||'');
  while((m=rx.exec(t))){var c2=t.slice(Math.max(0,m.index-40),m.index+60).toLowerCase();if(/experience|exp\b|professional|consultant|consulting|leader|across|career|manager/.test(c2)){have=have===null?+m[1]:Math.max(have,+m[1])}}
  return {ask:ask,have:have};
}
function words(t){return (String(t||'').toLowerCase().match(/[a-z][a-z+#&-]{2,}/g)||[])}
function hygiene(resume){
  var t=String(resume||''),w=words(t),lines=t.split(/\r?\n/).map(function(x){return x.trim()}).filter(Boolean);
  var bullets=lines.filter(function(l){return /^[\u2022\u25cf\u25aa\u2013\-*]\s*\S/.test(l)||/^\d+[.)]\s/.test(l)});
  var body=bullets.length?bullets:lines.filter(function(l){return l.split(/\s+/).length>=8});
  var withNum=body.filter(function(l){return /\d/.test(l)}).length;
  var weak=body.filter(function(l){return /^[\u2022\u25cf\u25aa\u2013\-*\s]*(responsible for|worked on|helped|assisted|involved in|duties|tasked with|participated|supported)/i.test(l)});
  var long=body.filter(function(l){return l.split(/\s+/).length>42});
  var low=t.toLowerCase();
  var secs={Experience:/\b(experience|employment|work history)\b/.test(low)||/\b(19|20)\d\d\s*[-\u2013]\s*(present|(19|20)\d\d)/.test(low),Education:/\beducation\b|\bmba\b/.test(low),'Skills or competencies':/\bskills\b|competenc|financial modelling|market sizing/.test(low)};
  return {wordCount:w.length,bullets:body.length,withNumbers:withNum,weak:weak.slice(0,4),long:long.slice(0,3),sections:secs};
}
// Terms the posting asks for, with a weight each (requirement 3, role 2, nice-to-have 1, plus a little for repeats).
function jdTerms(jd){
  var secs=sections(jd),by={req:'',resp:'',nice:''};
  secs.forEach(function(s){by[s[0]]+=' '+s[1]});
  var J=norm(by.req+' '+by.resp+' '+by.nice); // boilerplate sections (benefits, about us, EEO) never count
  var NJ={req:norm(by.req),resp:norm(by.resp),nice:norm(by.nice)},out=[];
  LEX.forEach(function(e){
    var name=e[0],c=count(J,name);if(!c)return;
    var lvl='req';if(!count(NJ.req,name)){if(count(NJ.resp,name))lvl='resp';else if(count(NJ.nice,name))lvl='nice'}
    out.push({name:name,family:e[1],level:lvl,count:c,w:({req:3,resp:2,nice:1})[lvl]+Math.min(c-1,2)*.5});
  });
  return out;
}
function termsIn(text){var T=norm(text),o=[];LEX.forEach(function(e){if(count(T,e[0]))o.push(e[0])});return o}
function analyse(jd,resume){
  var R=norm(resume),terms=jdTerms(jd),items=[],totalW=0,gotW=0;
  terms.forEach(function(t){
    var inR=count(R,t.name)>0,partial=false,near='';
    if(!inR){LEX.forEach(function(o){if(!partial&&o[0]!==t.name&&o[1]===t.family&&count(R,o[0])>0){partial=true;near=o[0]}})}
    totalW+=t.w;gotW+=inR?t.w:(partial?t.w*.5:0);
    items.push({term:t.name,family:t.family,level:t.level,count:t.count,status:inR?'match':(partial?'partial':'missing'),near:near});
  });
  var score=totalW?Math.round(100*gotW/totalW):null;
  var rWords={};words(resume).forEach(function(x){rWords[x]=1});
  var freq={};words(jd).forEach(function(x){if(STOP.indexOf(x)<0&&!rWords[x])freq[x]=(freq[x]||0)+1});
  var known={};LEX.forEach(function(e){e.slice(2).forEach(function(a){a.split(/[\s\/-]+/).forEach(function(p){known[p]=1})})});
  var other=Object.keys(freq).filter(function(k){return freq[k]>=2&&!known[k]}).sort(function(a,b){return freq[b]-freq[a]}).slice(0,12).map(function(k){return {term:k,count:freq[k]}});
  return {score:score,items:items,experience:experience(jd,resume),other:other,hygiene:hygiene(resume),jdWords:words(jd).length};
}
function tips(r){
  var t=[],miss=r.items.filter(function(i){return i.status==='missing'}).sort(function(a,b){return (b.level==='req')-(a.level==='req')}),part=r.items.filter(function(i){return i.status==='partial'});
  miss.filter(function(i){return i.level!=='nice'}).slice(0,6).forEach(function(i){t.push('The posting asks for '+i.term+' ('+(i.level==='req'?'a requirement':'part of the role')+') and your resume never says it. If you have genuinely done it, name it in the bullet that shows the work and the outcome; if not, leave it out and prepare to address it in the interview.')});
  part.slice(0,3).forEach(function(i){t.push('The posting wants '+i.term+'; your resume shows the related '+i.near+'. Use the posting\'s wording only where your work truly was '+i.term+'.')});
  var e=r.experience;if(e.ask!==null&&e.have!==null&&e.ask>e.have)t.push('The posting asks for '+e.ask+'+ years and your resume says '+e.have+'. Check whether they count post-MBA or consulting-only years before applying.');
  else if(e.ask!==null&&e.have===null)t.push('The posting asks for '+e.ask+'+ years. State your total years near the top of the resume so it can be matched.');
  var h=r.hygiene;
  if(h.wordCount&&h.wordCount<350)t.push('The resume is short ('+h.wordCount+' words). One page usually holds 450 to 650.');
  if(h.wordCount>720)t.push('The resume is long ('+h.wordCount+' words) for one page. Cut the oldest or least relevant bullets.');
  if(h.bullets&&h.withNumbers/h.bullets<.5)t.push('Only '+h.withNumbers+' of '+h.bullets+' bullets carry a number. Consulting screeners look for scale and impact (₹ or $ value, % change, number of clients or markets). Use only figures you can defend.');
  if(h.weak.length)t.push('Replace weak openers ("responsible for", "worked on", "supported") with what you led and what changed: e.g. "'+h.weak[0].replace(/^[^A-Za-z]*/,'').slice(0,60)+'..."');
  if(h.long.length)t.push('Some bullets run over 42 words. Split them into action, scale and result.');
  Object.keys(h.sections).forEach(function(k){if(!h.sections[k])t.push('No "'+k+'" section found. Add the heading so applicant-tracking systems can find it.')});
  if(!t.length)t.push('Nothing major missing. Mirror the exact job title and the practice or sector name in your summary.');
  return t;
}
function report(r){
  var L=['Resume vs job description','Keyword match: '+(r.score===null?'no known terms found in the posting':r.score+'%')];
  ['missing','partial','match'].forEach(function(s){var a=r.items.filter(function(i){return i.status===s});if(a.length)L.push((s==='match'?'Matched':s==='partial'?'Partial':'Missing')+': '+a.map(function(i){return i.term+(i.level==='nice'?' (nice to have)':'')}).join(', '))});
  L.push('','To improve:');tips(r).forEach(function(x,i){L.push((i+1)+'. '+x)});return L.join('\n');
}
var api={analyse:analyse,tips:tips,report:report,LEX:LEX,jdTerms:jdTerms,termsIn:termsIn};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ResumeCheck=api;
})(typeof window!=='undefined'?window:this);
