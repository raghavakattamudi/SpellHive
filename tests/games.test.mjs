// Smoke tests for every older game, so changes to shared scoring don't break them.
export async function run(h){
  const { phone, S, prof, ok, home, legacy, store } = h;
  const typeEnter = async (page, text) => { await page.fill('#answer', ''); await page.click('#answer'); await page.keyboard.type(text); await page.keyboard.press('Enter'); };
  const cur = page => page.evaluate(() => sess.q[sess.i].w);
  const A = await phone(legacy());
  await A.waitForSelector('.play-big');

  // Beat the Clock: a right answer scores and moves on
  await home(A); await A.click('.tabs [data-v="games"]'); await A.click('[data-act="game"][data-mode="clock"]');
  await typeEnter(A, await cur(A));
  ok(await A.evaluate(() => sess.right === 1 && sess.stage === 'ask'), 'Beat the Clock scores a right answer');
  await A.click('[data-act="quit"]');

  // Survival: three misses end the game
  await A.click('[data-act="game"][data-mode="survival"]');
  for(let k = 0; k < 3; k++){ await typeEnter(A, 'zzzz'); await A.click('[data-act="gotit"]'); }
  ok(await A.evaluate(() => sess.stage === 'done'), 'Survival ends after three misses');
  await A.click('[data-act="go"][data-v="games"]');

  // Unscramble: tapping the tiles in order spells the word
  await A.click('[data-act="game"][data-mode="unscramble"]');
  const order = await A.evaluate(() => { const T = sess.tiles, w = sess.q[sess.i].w, used = [], out = []; for(const c of w){ const i = T.letters.findIndex((x, k) => x === c && !used.includes(k)); used.push(i); out.push(i); } return out; });
  for(const i of order) await A.click(`[data-act="tile"][data-i="${i}"]`);
  await A.click('.tiles ~ .row [data-act="check"]');
  ok(await A.evaluate(() => sess.right === 1), 'Unscramble accepts the right order');
  await A.click('[data-act="quit"]');

  // Daily Honey: five words, then it waits until tomorrow
  await A.click('[data-act="game"][data-mode="daily"]');
  for(let k = 0; k < 5; k++) await typeEnter(A, await cur(A));
  ok(await A.evaluate(() => sess.stage === 'done' && prof().daily && prof().daily.s === 5), 'Daily Honey finished with 5 right');
  await A.click('[data-act="go"][data-v="games"]'); await A.click('[data-act="game"][data-mode="daily"]');
  ok((await A.evaluate(() => V.msg)).includes('already played'), 'Daily Honey only once a day');

  // Boss Word: a clean answer is a hit
  await A.click('[data-act="game"][data-mode="boss"]');
  await typeEnter(A, await cur(A));
  ok(await A.evaluate(() => prof().boss.hits.length === 1), 'Boss Word hit counted');
  await home(A);

  // Pass-and-Play: two spellers take turns until one is left
  await A.click('.tabs [data-v="games"]'); await A.click('[data-act="go"][data-v="passsetup"]');
  await A.fill('#guest-name', 'Guest'); await A.click('[data-act="passadd"]'); await A.click('[data-act="passstart"]');
  for(let k = 0; k < 12 && await A.evaluate(() => sess.stage !== 'done'); k++){
    const st = await A.evaluate(() => sess.stage);
    if(st === 'pass') await A.click('[data-act="passready"]');
    else if(st === 'ask'){ const guest = await A.evaluate(() => !passPlayer().pid); await typeEnter(A, guest ? 'zzzz' : await A.evaluate(() => passWord())); }
    else if(st === 'verdict') await A.click('[data-act="passnext"]');
  }
  ok(await A.evaluate(() => sess.stage === 'done' && sess.winners.length === 1 && sess.winners[0].name === 'Kid'), 'Pass-and-Play ends with a winner');
  await home(A);

  // Team League: create, pick a team, a second phone joins the other team
  await A.click('.tabs [data-v="team"]');
  await A.evaluate(() => leagueCreate());
  await A.waitForFunction(() => V.pickTeam && V.pickTeam.code);
  const lcode = await A.evaluate(() => V.pickTeam.code);
  await A.evaluate(() => pickTeam(0)); await A.waitForFunction(() => prof().league && prof().league.team === 0);
  const B = await phone(null);
  await B.fill('#new-name', 'Friend'); await B.click('#add-player button[type="submit"]');
  await B.evaluate(c => leagueJoin(c), lcode); await B.waitForFunction(() => V.pickTeam);
  await B.evaluate(() => pickTeam(1)); await B.waitForFunction(() => prof().league && prof().league.team === 1);
  ok(Object.keys(store.get('leagues/' + lcode)).filter(k => k.startsWith('m_')).length === 2, 'Team League has both members');

  // Live Bee Battle: host creates, friend joins, both play
  await home(A); await A.evaluate(() => roomNew()); await A.waitForFunction(() => V.room && V.room.code);
  const room = await A.evaluate(() => V.room.code);
  await B.evaluate(c => roomJoin(c), room); await B.waitForFunction(() => V.room && V.room.code);
  await A.evaluate(() => roomStart());
  await A.waitForFunction(() => sess && sess.mode === 'battle', null, { timeout: 15000 });
  await typeEnter(A, await cur(A));
  ok(await A.evaluate(() => sess.score > 0), 'Live Bee Battle scores a right answer');
  await A.click('[data-act="quit"]');
  await B.evaluate(() => { stopRoom(); V.room = null; });

  for(const [n, pg] of [['A', A], ['B', B]]) ok(pg.errs.length === 0, `no page errors on ${n}: ${pg.errs.join(' | ')}`);
}
