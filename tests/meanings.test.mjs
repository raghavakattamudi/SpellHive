// Word meanings: import, the three meaning games, shared lists with meanings, sync, and spelling data left untouched.
export async function run(h){
  const { phone, S, prof, ok, openGrownups, home, legacy, store, cloud } = h;
  // Same as the shared check, but only the spelling side of each word record.
  const spellingView = p => JSON.stringify({ points:p.points, spent:p.spent, streak:p.streak, lastDay:p.lastDay, badges:p.badges, best:p.best, words:p.words, owned:p.owned,
    days:Object.fromEntries(Object.entries(p.days||{}).map(([d,b]) => [d, Object.values(b).reduce((t,r) => ({sec:t.sec+(r.sec||0), ok:t.ok+(r.ok||0), bad:t.bad+(r.bad||0), n:t.n+(r.n||0), pts:t.pts+(r.pts||0)}), {sec:0,ok:0,bad:0,n:0,pts:0})]).filter(([d,t]) => t.sec||t.ok||t.bad||t.n||t.pts)) });
  async function answer(page, right){
    const st = await page.evaluate(() => ({ mode:sess.mode, stage:sess.stage, w:sess.q[sess.i].w, choices:sess.choices }));
    if(st.stage === 'mlearn'){ await page.click('[data-act="mgotit"]'); return; }
    if(st.mode === 'mclue'){ await page.fill('#answer', right ? st.w.replace('ñ','n') : 'zzz'); await page.press('#answer', 'Enter'); }
    else { const i = right ? st.choices.indexOf(st.w) : st.choices.findIndex(c => c !== st.w); await page.click(`[data-act="mpick"][data-i="${i}"]`); }
  }
  async function playRound(page, mode, wrongFirst){
    await home(page); await page.click('.tabs [data-v="games"]');
    await page.click(`[data-act="mgame"][data-mode="${mode}"]`);
    let n = 0, missed = false;
    while(await page.evaluate(() => sess && sess.stage !== 'done') && n++ < 60){
      const wrong = wrongFirst && !missed && (await page.evaluate(() => sess.stage)) === 'ask';
      await answer(page, !wrong); if(wrong) missed = true;
    }
    return page.evaluate(() => ({ right:sess.right, stars:sess.stars, missed:sess.missed.slice(), n:sess.q.filter(x => !x.retry).length }));
  }

  const A = await phone(legacy());
  await A.waitForSelector('.play-big');
  const before = spellingView(await prof(A));

  // no meanings yet: no meaning games, and starting one explains why
  await A.click('.tabs [data-v="games"]');
  ok(!(await A.isVisible('[data-mode="mmatch"]')), 'meaning games hidden without meanings');
  await A.evaluate(() => mStart('mmatch'));
  ok((await A.evaluate(() => V.msg)).includes('have meanings yet'), 'starting one without meanings explains why');

  // import with a bad line, a word in no list, and an accent-free spelling
  await openGrownups(A, 'lists');
  const imp = [
    'mango | a sweet tropical fruit with a big seed | She ate a mango at lunch.',
    'banana | a long yellow fruit | The monkey peeled a banana.',
    'cherry | a small round red fruit with a stone | He put a cherry on top.',
    'dragon | a make-believe animal that breathes fire | The dragon flew over the castle.',
    'eagle | a large bird that hunts | An eagle flew high above the hills.',
    'forest - a large area full of trees',
    'jalapeno | a small, hot green pepper | She added a jalapeño to the salsa.',
    'zebra | a striped animal | A zebra ran across the field.',
    'this line has no separator', '# a comment line'
  ].join('\n');
  await A.fill('#mean-import', imp); await A.click('[data-act="mpreview"]');
  const prev = await A.evaluate(() => V.mprev);
  ok(prev.rows.length === 8 && prev.match === 7 && prev.other.join() === 'zebra' && prev.bad.join() === '9', 'preview counts');
  ok(prev.rows.find(r => r.mean.startsWith('a small, hot')).w === 'jalapeño', 'accent-free line matches the accented word');
  await A.click('[data-act="msave"]');
  let s = await S(A);
  ok(s.fix.mango.mean.startsWith('a sweet tropical') && s.fix.cherry.say === 'cherree', 'meanings saved, pronunciation fix kept');
  ok(await A.isVisible('text=7 of 8'), 'coverage count');

  // play all three games with one miss each
  const r1 = await playRound(A, 'mmatch', true);
  ok(r1.missed.length === 1 && r1.n === 7 && r1.stars === r1.right, 'Meaning Match round');
  const r2 = await playRound(A, 'mclue', true);
  ok(r2.missed.length === 1 && r2.right === r2.n - 1, 'Clue Bee round');
  const r3 = await playRound(A, 'mfill', true);
  ok(r3.n === 6 && r3.missed.length === 1, 'Fill the Sentence uses only sentences that contain the word');
  const pA = await prof(A);
  ok(spellingView(pA) === before, 'spelling data unchanged by meaning games');
  ok(pA.stars === r1.stars + r2.stars + r3.stars && Object.keys(pA.mw).length === 7, 'meaning progress and stars recorded');

  // clue never shows the word; short words are not hidden inside longer ones
  await home(A); await A.click('.tabs [data-v="games"]'); await A.click('[data-act="mgame"][data-mode="mclue"]');
  const clue = await A.textContent('.clue'), cw = await A.evaluate(() => sess.q[0].w);
  ok(!clue.toLowerCase().includes(cw), 'clue hides the word');
  ok(await A.evaluate(() => hideWord('Grandma ran to the orange grove.', 'ran')) === 'Grandma _____ to the orange grove.', 'hiding matches whole words only');
  await A.click('[data-act="quit"]');

  // two phones: meanings and meaning progress sync both ways
  await openGrownups(A, 'sync'); await A.click('[data-act="syncon"]'); await A.waitForFunction(() => S.sync && S.sync.code);
  const B = await phone(null);
  await B.fill('#join-code', await A.evaluate(() => S.sync.code)); await B.click('[data-act="syncjoin"]');
  await B.waitForSelector('.play-big');
  ok((await S(B)).fix.dragon.mean.includes('breathes fire') && Object.keys((await S(B)).profiles[0].mw).length === 7, 'meanings and progress synced');
  const rB = await playRound(B, 'mmatch', false);
  await B.evaluate(() => syncNow()); await A.evaluate(() => syncNow());
  ok((await prof(A)).stars === pA.stars + rB.stars, 'stars merged back');
  await A.evaluate(() => { const old = JSON.parse(JSON.stringify(S)); for(const p of old.profiles){ delete p.mw; delete p.stars; p.t = Date.now() + 1000; } applyMerge(old); });
  ok(Object.keys((await prof(A)).mw).length === 7, 'sync from an older app version keeps meaning progress');

  // share with meanings; a friend gets them by list code
  await openGrownups(A, 'lists');
  await A.click('[data-act="sharelist"][data-id="L1"]'); await A.waitForFunction(() => S.lists.find(l => l.id === 'L1').code);
  const lcode = await A.evaluate(() => S.lists.find(l => l.id === 'L1').code);
  const doc = store.get('lists/' + lcode);
  ok(JSON.parse(doc.means.stringValue).forest[0] === 'a large area full of trees' && !('zebra' in JSON.parse(doc.means.stringValue)), 'shared list carries only its own words’ meanings');
  const C = await phone(null);
  await C.fill('#new-name', 'Friend'); await C.click('#add-player button[type="submit"]');
  await C.evaluate(c => addSharedList(c), lcode);
  ok(await C.evaluate(() => meaningOf('eagle')) === 'a large bird that hunts', 'friend gets meanings from the list code');

  // old rules still published: plain list shares, list with meanings explains
  cloud.rulesWithMeans = false;
  await A.evaluate(() => { S.lists.push({id:'L2', name:'Plain', kind:'own', t:Date.now(), words:['quokka']}); S.lists.push({id:'L3', name:'Meant', kind:'own', t:Date.now(), words:['mango']}); render(); });
  await A.click('[data-act="sharelist"][data-id="L2"]'); await A.waitForFunction(() => S.lists.find(l => l.id === 'L2').code);
  await A.click('[data-act="sharelist"][data-id="L3"]'); await A.waitForFunction(() => /updated Firebase rules/.test(V.msg));
  ok(true, 'old rules: clear message');
  cloud.rulesWithMeans = true;

  // erase progress clears meaning progress
  await A.click('[data-act="gsec"][data-s="sync"]');
  await A.click('[data-act="reset"]'); await A.click('[data-act="reset"]');
  ok(!(await prof(A)).stars && Object.keys((await prof(A)).mw).length === 0, 'reset clears meaning progress');

  for(const [n, pg] of [['A', A], ['B', B], ['C', C]]) ok(pg.errs.length === 0, `no page errors on ${n}: ${pg.errs.join(' | ')}`);
}
