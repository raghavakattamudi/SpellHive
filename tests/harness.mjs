// Test harness: serves the app, opens phone-sized browser pages, and fakes Firestore and the microphone.
// Uses made-up test words only. Run all tests with: node tests/run.mjs
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = 8700 + Math.floor(Math.random() * 200);
export const URL_APP = `http://127.0.0.1:${PORT}/index.html`;

let server, browser;
export async function start(){
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  for(let i = 0; i < 40; i++){ try{ await fetch(URL_APP); break; }catch(e){ await new Promise(r => setTimeout(r, 150)); } }
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
}
export async function stop(){ if(browser) await browser.close(); if(server) server.kill(); }

// ---------- fake Firestore with the same create/update rules the app relies on ----------
export const store = new Map();
export const cloud = { rulesWithMeans: true };
async function fakeFirestore(route){
  const req = route.request(), u = new URL(req.url()), key = u.pathname.split('/documents/')[1];
  if(req.method() === 'GET') return store.has(key) ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ fields: store.get(key) }) }) : route.fulfill({ status: 404, body: '{}' });
  const fields = JSON.parse(req.postData()).fields, col = key.split('/')[0];
  if(u.searchParams.get('currentDocument.exists') === 'false' && store.has(key)) return route.fulfill({ status: 409, body: '{}' });
  if(col === 'lists'){
    const allowed = cloud.rulesWithMeans ? ['name','words','updated','means'] : ['name','words','updated'];
    if(store.has(key) || Object.keys(fields).some(k => !allowed.includes(k))) return route.fulfill({ status: 403, body: '{}' });
  }
  if(col === 'hives' && fields.data.stringValue.length >= 600000) return route.fulfill({ status: 403, body: '{}' });
  const masks = u.searchParams.getAll('updateMask.fieldPaths');
  store.set(key, masks.length ? Object.assign({}, store.get(key) || {}, fields) : fields);
  return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
}

// ---------- fake speech recognition: tests call window.__speak([...alternatives]) ----------
function fakeSpeech(mode){
  if(mode === 'none'){ delete window.SpeechRecognition; delete window.webkitSpeechRecognition; return; }
  window.__sr = { inst: null, deny: mode === 'deny', started: 0 };
  class FakeSR {
    constructor(){ window.__sr.inst = this; this._i = 0; }
    start(){ window.__sr.started++; setTimeout(() => { if(window.__sr.deny){ this.onerror && this.onerror({ error: 'not-allowed' }); this.onend && this.onend(); } else this.onstart && this.onstart(); }, 5); }
    stop(){ setTimeout(() => this.onend && this.onend(), 5); }
    abort(){ this.onend = null; }
  }
  window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
  window.__speak = alts => {
    const r = window.__sr.inst, res = alts.map(t => ({ transcript: t, confidence: 0.9 }));
    res.isFinal = true;
    const results = { length: r._i + 1 }; results[r._i] = res;
    r.onresult && r.onresult({ resultIndex: r._i, results }); r._i++;
  };
}

export async function phone(seed, opts = {}){
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(/firestore\.googleapis\.com/, fakeFirestore);
  await ctx.route(/dictionaryapi|fonts\.(googleapis|gstatic)/, r => r.abort());
  await ctx.addInitScript(fakeSpeech, opts.speech || 'fake');
  await ctx.addInitScript(() => { window.speechSynthesis && (window.speechSynthesis.speak = () => {}); });
  if(seed) await ctx.addInitScript(s => { if(!localStorage.getItem('spellhive.v1')) localStorage.setItem('spellhive.v1', s); }, JSON.stringify(seed));
  const page = await ctx.newPage();
  page.errs = []; page.on('pageerror', e => page.errs.push(e.message));
  await page.goto(URL_APP);
  return page;
}

export const S = page => page.evaluate(() => JSON.parse(JSON.stringify(S)));
export const prof = async page => { const s = await S(page); return s.profiles.find(p => p.id === s.cur); };
export async function openGrownups(page, section){
  if(!(await page.isVisible('h2:has-text("Grown-ups")'))){
    if(!(await page.isVisible('button.link:has-text("Grown-ups")'))) await page.evaluate(() => { V.view = 'home'; sess = null; render(); });
    await page.click('button.link:has-text("Grown-ups")');
    if(await page.evaluate(() => V.view === 'gate')) await answerGate(page);
  }
  if(section) await page.click(`[data-act="gsec"][data-s="${section}"]`);
}
export async function answerGate(page){
  const [a, b] = await page.evaluate(() => [V.gate.a, V.gate.b]);
  await page.fill('#gate-n', String(a * b)); await page.click('[data-act="gatecheck"]');
}
export async function home(page){ await page.evaluate(() => { quiet(); sess = null; V.view = 'home'; V.gateThen = null; render(); }); }

let passed = 0;
export function ok(cond, msg){ assert.ok(cond, msg); passed++; }
export function count(){ return passed; }

// A family whose child has practised before: points, streak, badges, words at several levels, and many past sessions.
export const WORDS = ['mango','banana','cherry','dragon','eagle','forest','garden','jalapeño'];
export function legacy(extra){
  return Object.assign({
    profiles: [{ id:'kid1', name:'Kid', avatar:'🐝', points:137, spent:20, owned:['bow'], hat:'bow', streak:4, lastDay:'2026-11-20', badges:['first','day3'],
      listId:'L1', listIds:['L1'], size:10, beeSize:25, goal:10, best:{clock:12},
      words:{ mango:{box:4,due:'2026-12-01',att:5,ok:5,bad:0,miss:[],ts:100}, banana:{box:1,due:'2026-11-20',att:4,ok:1,bad:3,miss:['bananna'],ts:101} },
      days:{ '2026-11-20':{ devX:{sec:300, ok:12, bad:3, n:30, pts:15, ts:102} } }, t:103 }],
    lists: [{ id:'sample', name:'Tricky words starter', kind:'builtin', t:0, words:['necessary','rhythm'] }, { id:'L1', name:'Test list', kind:'own', t:5, words:WORDS }],
    fix: { cherry:{ say:'cherree', t:50 } }, gone:{}, cur:'kid1', mute:true
  }, extra || {});
}
// The spelling numbers a family cares about. A day whose spelling fields are all zero counts as no spelling practice.
export const spellingTotals = p => JSON.stringify({ points:p.points, spent:p.spent, streak:p.streak, lastDay:p.lastDay, badges:p.badges, best:p.best, owned:p.owned,
  boxes:Object.fromEntries(Object.entries(p.words).map(([w, r]) => [w, [r.box, r.ok, r.bad]])),
  days:Object.fromEntries(Object.entries(p.days||{}).map(([d,b]) => [d, Object.values(b).reduce((t,r) => ({sec:t.sec+(r.sec||0), ok:t.ok+(r.ok||0), bad:t.bad+(r.bad||0), n:t.n+(r.n||0), pts:t.pts+(r.pts||0)}), {sec:0,ok:0,bad:0,n:0,pts:0})]).filter(([d,t]) => t.sec||t.ok||t.bad||t.n||t.pts)) });
