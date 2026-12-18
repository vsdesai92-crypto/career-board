// Offline tests for the browser modules that have no DOM: node scripts/test_js.js
// Uses the baselines in resumes/ when present (they are in the private repo only), else a small stand-in.
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const A = path.join(__dirname, '..', 'site', 'assets');
const RC = require(path.join(A, 'resumecheck.js'));
const RB = require(path.join(A, 'resumebuild.js'));
const M = require(path.join(A, 'messages.js'));

const bpath = path.join(__dirname, '..', 'resumes', 'baseline-consulting.json');
const base = fs.existsSync(bpath) ? JSON.parse(fs.readFileSync(bpath, 'utf8')) : {
  name: 'Test Person', contact: {email: 'a@b.c', phone: '1', location: '', links: []},
  summary: 'Strategy consultant with 10 years across India and the USA, advising CXOs on market entry. Strong in financial modelling.',
  experience: [{head: 'Firm, City | Senior Manager (2025–Present)', sub: '', dates: '2024 – Present', bullets: [
    'Enabled a steel maker to launch a ₹1,000 crore business – led market entry strategy and business case.',
    'Originated ₹5 crore+ in funded engagements from corporate and PE clients.']},
    {head: 'Other, City | Project Manager', sub: '', dates: '2016 – 2022', bullets: ['Won $2M+ across 7+ multi-partner projects – led proposals.']}],
  projects: [], publications: [{text: 'Speaker, a conference'}],
  skills: [{label: 'Strategy & Problem Solving', items: ['Market entry']}, {label: 'Commercial & Financial Analysis', items: ['Financial modelling']}, {label: 'Industries', items: ['Metals and mining']}],
  education: [{degree: 'MBA', school: 'IIM Ahmedabad', dates: '2022–2023'}]
};
const JD = [
  'Associate Director, Energy Transition', '',
  'Responsibilities:', '- Lead market entry, business case and due diligence work for oil and gas and power clients',
  '- Originate new business and own CXO relationships', '- Coach and develop the team', '',
  'Requirements:', '- 10+ years of experience in strategy consulting or corporate strategy; MBA',
  '- Financial modelling and market sizing', '- Track record in the energy transition', '',
  'Nice to have:', '- Hydrogen or carbon markets experience', '',
  'About us:', '- We are an equal opportunity employer with a strong policy on diversity'
].join('\n');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }

t('jdTerms weighs sections', () => {
  const terms = RC.jdTerms(JD), by = {};
  terms.forEach(x => { by[x.name] = x; });
  assert.strictEqual(by['Financial modelling'].level, 'req');
  assert.strictEqual(by['Due diligence'].level, 'resp');
  assert.strictEqual(by['Hydrogen'].level, 'nice');
  assert.ok(!by['Public sector / policy'], 'the About us section is skipped');
});

t('analyse matches, partial and missing', () => {
  const r = RC.analyse(JD, RB.flatten(base));
  const st = {};
  r.items.forEach(i => { st[i.term] = i.status; });
  assert.strictEqual(st['Market entry'], 'match');
  assert.strictEqual(st['Financial modelling'], 'match');
  assert.ok(st['Due diligence'] === 'missing' || st['Due diligence'] === 'partial');
  assert.ok(r.score > 30 && r.score <= 100, 'score ' + r.score);
  assert.strictEqual(r.experience.ask, 10);
  assert.strictEqual(r.experience.have, 10);
  assert.ok(RC.tips(r).length > 0);
});

t('no false matches on short words', () => {
  assert.deepStrictEqual(RC.termsIn('every event in the evening'), []);
  assert.ok(RC.termsIn('EV charging and e-mobility').indexOf('Mobility / EV') > -1);
  assert.ok(RC.termsIn('M&A and P&L ownership').indexOf('M&A') > -1);
  assert.ok(RC.termsIn('M&A and P&L ownership').indexOf('Unit economics / P&L') > -1);
});

t('tailor reorders but never adds facts', () => {
  const out = RB.tailor(base, JD, {feedback: 'emphasise steel\nadd skill Due diligence'});
  const warn = RB.guard(base, out.resume, out.resume._extras);
  assert.deepStrictEqual(warn, []);
  assert.ok(out.resume.skills.some(g => g.items.indexOf('Due diligence') > -1));
  assert.ok(/steel/i.test(out.resume.experience[0].bullets[0]));
  const before = RB.flatten(base).split(/\s+/).length, after = RB.flatten(out.resume).split(/\s+/).length;
  assert.ok(after - before < 5);
});

t('guard flags an invented number', () => {
  const r = JSON.parse(JSON.stringify(base));
  r.experience[0].bullets[0] += ' Grew revenue 45%.';
  assert.ok(RB.guard(base, r, []).some(w => /45%/.test(w)));
});

t('messages: every type composes, uses only baseline numbers', () => {
  M.TYPES.forEach(ty => {
    const c = {type: ty.k, baseline: base, jd: JD, job: {company: 'Acme', title: 'Associate Director'}, person: {first: 'Asha', rel: 'IIMA alum'}, why: '', extra: '', search: 'AD roles in energy'};
    const text = M.compose(c);
    assert.ok(text.length > 80, ty.k);
    assert.ok(/Asha/.test(text), ty.k + ' greets the person');
    assert.deepStrictEqual(M.checkNumbers(text, c), [], ty.k + ' numbers');
    assert.ok(M.words(text) <= ty.words + 40, ty.k + ' length ' + M.words(text));
  });
});

t('messages: placeholders when fields are empty, none when filled', () => {
  const c = {type: 'cover', baseline: base, jd: JD, job: {company: 'Acme', title: 'AD'}, person: {}, why: '', extra: '', search: ''};
  assert.ok(M.placeholders(M.compose(c)).length >= 1);
  c.why = 'Your energy practice works with the steel and power companies I know.';
  assert.deepStrictEqual(M.placeholders(M.compose(c)), []);
  assert.ok(/Dear Hiring Team/.test(M.compose(c)));
});

t('messages: invented number is caught', () => {
  const c = {type: 'cover', baseline: base, jd: '', job: {}, person: {}, why: '', extra: '', search: ''};
  assert.deepStrictEqual(M.checkNumbers('I grew revenue by 37% in 2 years', c).filter(x => x === '37%'), ['37%']);
});

t('messages: profile reads the latest role', () => {
  const p = M.profile(base);
  assert.strictEqual(p.currentTitle, 'Senior Manager');
  assert.ok(p.currentCo.length > 0);
  assert.strictEqual(p.years, '10');
});

console.log(n + ' tests passed');
