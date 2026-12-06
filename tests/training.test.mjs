// Training ladder, Bee Rules, Say it, grown-up judge, Bee Rehearsal, game unlocks, badges and grown-ups sections.
export async function run(h){
  const { phone, S, prof, ok, openGrownups, answerGate, home, legacy, spellingTotals, store } = h;
  const typeWord = async (page, text) => { await page.click('#answer'); await page.keyboard.type(text); };
  const practise = (page, words) => page.evaluate(ws => begin('practice', ws), words);
  const word = async (page, w) => (await prof(page)).words[w];

  // ---------- 1. listening: letters heard from speech ----------
  const A = await phone(legacy());
  const yesterday = await A.evaluate(() => today(-1));   // the app's own local date, not UTC
  const J = (texts, w) => A.evaluate(([t, w]) => judgeSpoken(t, w), [texts, w]);
  ok((await J(['mango m a n g o mango'], 'mango')).res === 'ok', 'word, letters, word');
  ok((await J(['M A N G O'], 'mango')).res === 'ok', 'letters only');
  ok((await J(['mango em ay en gee oh mango'], 'mango')).res === 'ok', 'letter names heard as words');
  ok((await J(['j-a-l-a-p-e-n-o'], 'jalapeño')).res === 'ok', 'accented word spelled with plain letters');
  ok((await J(['ice cream i c e c r e a m ice cream'], 'ice cream')).res === 'ok', 'two-word entry');
  ok((await J(['double you a l l'], 'wall')).res === 'ok', '"double you" is W');
  ok((await J(['b a double l'], 'ball')).res === 'ok', '"double l" is LL');
  ok((await J(['m a g o'], 'mango')).res === 'bad', 'a missing letter is a miss');
  ok((await J(['b r a g o n'], 'dragon')).res === 'unclear', 'a rhyming letter (B for D) is unclear, not a miss');
  ok((await J(['mango'], 'mango')).res === 'unclear', 'the word without letters is unclear');
  ok((await J(['m a n g o pizza'], 'mango')).res === 'unclear', 'other words heard make it unclear');
  ok((await J(['b r a g o n', 'd r a g o n'], 'dragon')).res === 'ok', 'a second transcript can match');

  // ---------- 2. existing data loads unchanged; ladder starts from past progress ----------
  const before = spellingTotals(await prof(A));
  for(const v of ['games', 'hive', 'team', 'home']) await A.click(`.tabs [data-v="${v}"]`);
  await openGrownups(A);
  for(const s of ['progress', 'lists', 'training', 'sync']) await A.click(`[data-act="gsec"][data-s="${s}"]`);
  await home(A);
  ok(spellingTotals(await prof(A)) === before, 'opening every screen changes no spelling data');
  ok(!('lvl' in (await word(A, 'mango'))), 'levels are not written until a word is practised');
  const ladder = await A.textContent('.ladder');
  ok(/7.*Learn/.test(ladder) && /1.*Bee Rules/.test(ladder) && /0.*Say it/.test(ladder), 'home ladder counts: ' + ladder);
  ok(await A.isVisible('text=Bee Rehearsal') && !(await A.isVisible('text=Mock Bee')), 'Mock Bee is now Bee Rehearsal');

  // ---------- 3. Learn: a fixed answer is right but does not move up ----------
  await practise(A, ['cherry']);
  ok(await A.isVisible('.lvl-learn'), 'new word starts at Learn');
  await typeWord(A, 'cherri'); await A.keyboard.press('Backspace'); await A.keyboard.type('y'); await A.keyboard.press('Enter');
  let r = await word(A, 'cherry');
  ok(r.shaky === 1 && r.box === 1 && !r.lvl && r.ok === 1, 'fixed answer: right, counted as fixed, not promoted ' + JSON.stringify(r));
  ok(await A.isVisible('text=You fixed it'), 'right screen explains why it stays');
  await practise(A, ['dragon']);
  await typeWord(A, 'dragon'); await A.keyboard.press('Enter');
  r = await word(A, 'dragon');
  ok(r.lvl === 1 && r.box === 2 && !r.shaky, 'clean answer moves up to Bee Rules');

  // ---------- 4. Bee Rules: letters lock, start over is not clean ----------
  await practise(A, ['dragon']);
  ok(await A.isVisible('.lvl-rules') && (await A.getAttribute('#answer', 'placeholder')).includes('lock'), 'Bee Rules screen');
  await typeWord(A, 'drag'); await A.keyboard.press('Backspace');
  ok(await A.inputValue('#answer') === 'drag', 'backspace does nothing in Bee Rules');
  ok((await A.textContent('#locknote')).includes('locked'), 'lock message shown');
  await A.click('[data-act="restart"]'); await typeWord(A, 'dragon'); await A.keyboard.press('Enter');
  r = await word(A, 'dragon');
  ok(r.lvl === 1 && r.shaky === 1, 'start over: right but stays at Bee Rules');
  await practise(A, ['dragon']); await typeWord(A, 'dragon'); await A.keyboard.press('Enter');
  r = await word(A, 'dragon');
  ok(r.lvl === 2, 'clean Bee Rules answer moves up to Say it');

  // timer runs out: the word is checked as it stands and drops a level
  await A.evaluate(() => { const p = prof(); p.words.eagle = {box:3, due:'', att:2, ok:2, bad:0, miss:[], lvl:1, ts:1}; });
  await openGrownups(A, 'training'); await A.click('[data-act="settimer"][data-n="20"]');
  ok((await prof(A)).train.timer === 20, 'timer setting saved');
  await practise(A, ['eagle']);
  ok(await A.isVisible('#wtimer'), 'timer shown in Bee Rules');
  await A.evaluate(() => { sess.wordAt = Date.now() - 25000; });
  await A.waitForFunction(() => sess.stage === 'study');
  r = await word(A, 'eagle');
  ok(r.lvl === 0 && r.bad === 1, 'out of time with nothing typed is a miss and drops a level');

  // ---------- 5. Say it with the microphone ----------
  await practise(A, ['dragon']);
  ok(await A.isVisible('.lvl-rules'), 'with the microphone off, a Say it word is practised with Bee Rules');
  await home(A);
  ok(await A.isVisible('text=ready to say out loud'), 'home suggests turning on the microphone or a judge');
  await openGrownups(A, 'training'); await A.click('[data-act="micset"]');
  ok((await S(A)).mic === true, 'microphone turned on for this phone');
  await A.evaluate(y => { prof().words.dragon.said = [y]; }, yesterday);
  await practise(A, ['dragon']);
  ok(await A.isVisible('text=Hear an example'), 'first Say it shows the how-to');
  await A.click('[data-act="introgo"]'); await A.click('[data-act="mic"]');
  await A.waitForFunction(() => (prof() || {}).sayIntro === true);
  await A.evaluate(() => window.__speak(['dragon d r a g o n dragon']));
  await A.click('[data-act="micdone"]', { force: true });
  await A.waitForFunction(() => sess.stage === 'right');
  r = await word(A, 'dragon');
  ok(r.said.length === 2 && await A.evaluate(() => stageReady(prof().words.dragon)), 'said out loud on a second day: stage-ready ' + JSON.stringify(r) + ' y=' + yesterday);
  ok(await A.isVisible('text=Stage-ready!'), 'stage-ready message');

  await practise(A, ['dragon']);
  ok(!(await A.isVisible('text=Hear an example')), 'how-to only shown once');
  await A.click('[data-act="mic"]'); await A.evaluate(() => window.__speak(['b r a g o n'])); await A.click('[data-act="micdone"]', { force: true });
  await A.waitForFunction(() => sess.micNote);
  const att = (await word(A, 'dragon')).att;
  ok(await A.evaluate(() => sess.stage) === 'ask' && (await A.textContent('.note')).includes('couldn’t tell'), 'unclear: ask again, nothing counted');
  await A.click('[data-act="mic"]'); await A.evaluate(() => window.__speak(['d r a g n'])); await A.click('[data-act="micdone"]', { force: true });
  await A.waitForFunction(() => sess.stage === 'study');
  r = await word(A, 'dragon');
  ok(r.att === att + 1 && r.lvl === 1 && r.miss.includes('dragn'), 'clear wrong spelling: a miss, drops to Bee Rules');
  ok(await A.isVisible('text=You said'), 'miss screen shows what was heard');
  await home(A);

  // microphone blocked, and a browser that cannot listen
  const B = await phone(legacy({ mic: true }), { speech: 'deny' });
  await B.evaluate(() => { const p = prof(); p.words.forest = {box:3, due:'', att:3, ok:3, bad:0, miss:[], lvl:2, ts:1}; p.sayIntro = true; });
  await practise(B, ['forest']); await B.click('[data-act="mic"]');
  await B.waitForFunction(() => sess.noMic);
  ok((await B.textContent('.note')).includes('blocked'), 'blocked microphone explained');
  await B.evaluate(() => render());
  ok(await B.isVisible('.lvl-rules'), 'blocked microphone falls back to Bee Rules');
  const C = await phone(legacy(), { speech: 'none' });
  await openGrownups(C, 'training');
  ok(await C.isVisible('text=This browser can’t listen'), 'browser without listening explained');

  // ---------- 6. grown-up judge ----------
  await practise(B, ['garden']);
  await B.click('[data-act="judge"]');
  ok(await B.isVisible('#gate-n'), 'judging asks the grown-up question');
  await answerGate(B);
  ok(await B.isVisible('.judge-word') && (await B.textContent('.judge-word')) === 'GARDEN', 'judge sees the spelling');
  await B.click('[data-act="judgeok"][data-ok="1"]');
  r = await word(B, 'garden');
  ok(r.lvl === 2 && r.said.length === 1, 'judged right: counts as said out loud');
  await B.click('[data-act="next"]');

  // ---------- 7. Bee Rehearsal ----------
  await home(A); await A.click('[data-act="go"][data-v="rehearsal"]');
  ok(await A.isVisible('text=Who checks the spelling?'), 'rehearsal setup');
  await A.click('[data-act="rehjudge"][data-j="type"]'); await A.click('[data-act="rehstart"]');
  ok(await A.isVisible('text=Stand up tall'), 'stand-up prompt');
  await A.click('[data-act="rehgo"]');
  ok(await A.isVisible('text=Round 1') && await A.isVisible('.lvl-rules'), 'round label and locked typing');
  await typeWord(A, 'zzz'); await A.keyboard.press('Enter');
  ok(await A.evaluate(() => sess.stage === 'study' && sess.out), 'one miss ends the rehearsal');
  await A.click('[data-act="cover"]').catch(() => {});
  await A.evaluate(() => finish());
  ok(!(await prof(A)).badges.includes('crown'), 'no crown after a miss');

  const D = await phone(legacy());
  await D.click('[data-act="go"][data-v="rehearsal"]');
  await D.click('[data-act="rehjudge"][data-j="grownup"]'); await answerGate(D);
  ok(await D.evaluate(() => V.reh.judge) === 'grownup', 'grown-up judge chosen after the question');
  await D.click('[data-act="rehstart"]'); await D.click('[data-act="rehgo"]');
  for(let i = 0; i < 20 && await D.evaluate(() => sess && sess.stage !== 'done'); i++){
    if(await D.evaluate(() => sess.stage === 'ask')) await D.click('[data-act="judgeok"][data-ok="1"]');
    else await D.click('[data-act="next"]');
  }
  ok((await prof(D)).badges.includes('crown'), 'judged rehearsal with no misses earns the crown');
  ok((await S(D)).profiles[0].words.eagle.said.length === 1, 'judged rehearsal words count as said out loud');

  // ---------- 7b. a miss in a rehearsal: practise the word, then keep going or end ----------
  const G = await phone(legacy({ mic: true }));
  await G.evaluate(() => { prof().sayIntro = true; });
  const rehearse = async (page, judge) => { await home(page); await page.click('[data-act="go"][data-v="rehearsal"]'); await page.click(`[data-act="rehjudge"][data-j="${judge}"]`); if(judge === 'grownup' && await page.isVisible('#gate-n')) await answerGate(page); await page.click('[data-act="rehstart"]'); await page.click('[data-act="rehgo"]'); };
  // typing rehearsal
  await rehearse(G, 'type');
  await typeWord(G, 'zzz'); await G.keyboard.press('Enter');
  ok(!(await G.isVisible('[data-act="coversay"]')) && await G.isVisible('[data-act="cover"]'), 'typing rehearsal: practise the missed word by typing');
  await G.click('[data-act="cover"]'); await typeWord(G, await G.evaluate(() => sess.q[sess.i].w)); await G.keyboard.press('Enter');
  ok(await G.evaluate(() => sess.stage === 'cont') && (await G.textContent('main')).includes('end your turn at word 1'), 'after practising, asks whether to keep going');
  await G.click('[data-act="contgo"]');
  ok(await G.evaluate(() => sess.stage === 'ask' && sess.i === 1 && !sess.out), 'keep going: next word');
  for(let k = 0; k < 20 && await G.evaluate(() => sess.stage !== 'done'); k++){ await typeWord(G, await G.evaluate(() => sess.q[sess.i].w)); await G.keyboard.press('Enter'); if(await G.evaluate(() => sess.stage === 'right')) await G.click('[data-act="next"]'); }
  ok((await G.textContent('main')).includes('out at word 1') && !(await prof(G)).badges.includes('crown'), 'summary says where the real bee would have ended; no crown');
  // end the bee from the choice
  await rehearse(G, 'type');
  await typeWord(G, 'zzz'); await G.keyboard.press('Enter');
  await G.click('[data-act="contend"]');
  ok(await G.evaluate(() => sess.stage === 'done') && (await G.textContent('main')).includes('before a miss'), 'end the bee straight from the miss screen');
  // spoken rehearsal: spell the missed word out loud
  await rehearse(G, 'mic');
  await G.click('[data-act="mic"]'); await G.evaluate(() => window.__speak(['z z z'])); await G.click('[data-act="micdone"]', { force: true });
  await G.waitForFunction(() => sess.stage === 'study');
  ok(await G.isVisible('[data-act="coversay"]') && await G.isVisible('[data-act="cover"]'), 'spoken rehearsal: spell it out loud or type it');
  await G.click('[data-act="coversay"]');
  ok(await G.isVisible('text=Now spell it out loud from memory'), 'out-loud practice screen');
  const gw = await G.evaluate(() => sess.q[sess.i].w.replace('ñ', 'n').split('').join(' '));
  await G.click('[data-act="mic"]'); await G.evaluate(t => window.__speak([t]), 'd r a g n x'); await G.click('[data-act="micdone"]', { force: true });
  await G.waitForFunction(() => sess.stage === 'study' && sess.coverFail);
  ok(await G.isVisible('text=Almost. Look once more.'), 'wrong out-loud practice goes back to the spelling');
  await G.click('[data-act="coversay"]'); await G.click('[data-act="mic"]'); await G.evaluate(t => window.__speak([t]), gw); await G.click('[data-act="micdone"]', { force: true });
  await G.waitForFunction(() => sess.stage === 'cont');
  ok(true, 'right out-loud practice leads to the keep-going choice');
  await G.click('[data-act="contgo"]');
  ok(await G.evaluate(() => sess.stage === 'ask' && sess.i === 1), 'spoken rehearsal continues');
  // judged rehearsal
  await rehearse(G, 'grownup');
  await G.click('[data-act="judgeok"][data-ok="0"]');
  await G.click('[data-act="coversay"]');
  ok(await G.isVisible('.judge-word') && await G.isVisible('[data-act="coverjudge"]'), 'judge checks the out-loud practice');
  await G.click('[data-act="coverjudge"][data-ok="1"]');
  ok(await G.evaluate(() => sess.stage === 'cont'), 'judged practice leads to the keep-going choice');
  await G.click('[data-act="contend"]');
  // practice mode: a missed Say it word can be practised out loud, then the round goes on
  await G.evaluate(() => { const p = prof(); p.words.forest = {box:3, due:'', att:3, ok:3, bad:0, miss:[], lvl:2, ts:1}; });
  await G.evaluate(() => begin('practice', ['forest', 'garden']));
  await G.click('[data-act="mic"]'); await G.evaluate(() => window.__speak(['f o r s t'])); await G.click('[data-act="micdone"]', { force: true });
  await G.waitForFunction(() => sess.stage === 'study');
  await G.click('[data-act="coversay"]'); await G.click('[data-act="mic"]'); await G.evaluate(() => window.__speak(['f o r e s t'])); await G.click('[data-act="micdone"]', { force: true });
  await G.waitForFunction(() => sess.stage === 'ask' && sess.i === 1);
  ok(true, 'practice: out-loud practice of a miss moves to the next word');
  ok(G.errs.length === 0, 'no page errors on G: ' + G.errs.join(' | '));

  // ---------- 8. games unlock as a new player practises ----------
  const E = await phone(null);
  await E.fill('#new-name', 'Newbie'); await E.click('#add-player button[type="submit"]');
  await E.click('.tabs [data-v="games"]');
  let names = await E.$$eval('.game:not(.locked) b', els => els.map(e => e.textContent.trim()));
  ok(names.length === 3 && names.includes('Beat the Clock') && names.includes('Pass-and-Play Bee') && names.includes('Survival'), 'new player starts with 3 games: ' + names);
  ok(await E.isVisible('.game.locked') && (await E.textContent('.game.locked')).includes('Unscramble'), 'locked teaser names the next game');
  ok(!(await E.isVisible('text=Learn the meaning')), 'meaning games hidden without meanings');
  for(let k = 0; k < 2; k++){ await E.evaluate(() => begin('practice', ['necessary'])); await E.evaluate(() => finish()); }
  ok((await E.textContent('main')).includes('New game unlocked: Unscramble'), 'done screen announces the unlock');
  await E.click('[data-act="go"][data-v="home"]'); await E.click('.tabs [data-v="games"]');
  ok(await E.isVisible('.newtag'), 'new game marked NEW');
  await E.click('[data-act="game"][data-mode="unscramble"]'); await home(E); await E.click('.tabs [data-v="games"]');
  ok(!(await E.isVisible('.newtag')), 'NEW mark goes after playing');
  await openGrownups(E, 'training'); await E.click('[data-act="settrain"][data-k="allGames"]');
  await home(E); await E.click('.tabs [data-v="games"]');
  ok(!(await E.isVisible('.game.locked')), 'grown-up can show every game');
  await A.click('.tabs [data-v="games"]').catch(async () => { await home(A); await A.click('.tabs [data-v="games"]'); });
  ok(!(await A.isVisible('.game.locked')), 'a player who already practised a lot sees every game');

  // typed game: a fixed answer does not promote the word
  await E.evaluate(() => { begin('clock', ['necessary','necessary']); sess.endAt = Date.now() + 60000; });
  await typeWord(E, 'necessari'); await E.keyboard.press('Backspace'); await E.keyboard.type('y'); await E.keyboard.press('Enter');
  r = await word(E, 'necessary');
  ok(r.shaky === 1 && r.box === 1, 'fixed answer in a game counted as fixed, not promoted');
  await E.evaluate(() => { stopClock(); }); await home(E);

  // ---------- 9. badges grid and grown-ups sections ----------
  await A.evaluate(() => { quiet(); sess = null; V.view = 'hive'; render(); });
  ok((await A.$$('.bgrid button')).length === 14, 'badge grid shows every badge');
  await A.click('[data-act="badge"][data-id="first"]');
  ok((await A.textContent('.panel')).includes('You earned this one'), 'tapping a badge explains it');
  await openGrownups(A, 'progress');
  ok(await A.isVisible('text=Training ladder') && await A.isVisible('th:has-text("Training level")') && await A.isVisible('th:has-text("Right after fixing")'), 'progress section');
  ok((await A.textContent('.wordchips')).includes('cherry'), 'study list shows the fixed word');
  await A.click('[data-act="gsec"][data-s="lists"]'); ok(await A.isVisible('h3:has-text("Word meanings")') && !(await A.isVisible('text=Practice report')), 'lists section');
  await A.click('[data-act="gsec"][data-s="training"]'); ok(await A.isVisible('text=Microphone on this phone'), 'training section');
  await A.click('[data-act="gsec"][data-s="sync"]'); ok(await A.isVisible('text=Backup and move'), 'sync section');

  // ---------- 10. sync carries levels, not this phone's microphone setting ----------
  await A.click('[data-act="syncon"]'); await A.waitForFunction(() => S.sync && S.sync.code);
  const code = await A.evaluate(() => S.sync.code);
  const F = await phone(null);
  await F.fill('#join-code', code); await F.click('[data-act="syncjoin"]');
  await F.waitForSelector('.play-big');
  const fs = await S(F);
  ok(fs.profiles[0].words.dragon.lvl === 1 && fs.profiles[0].words.dragon.said.length === 2 && fs.profiles[0].words.cherry.shaky === 1, 'levels, said-aloud days and fixes sync');
  ok(!fs.mic, 'microphone setting stays on its own phone');

  for(const [n, pg] of [['A', A], ['B', B], ['C', C], ['D', D], ['E', E], ['F', F]]) ok(pg.errs.length === 0, `no page errors on ${n}: ${pg.errs.join(' | ')}`);
}
