# SpellHive

A free, open-source spelling bee trainer. Paste a word list, and SpellHive reads each word aloud, checks the spelling, teaches missed words, and brings them back until they stick.

No accounts and no tracking. Everything runs in the browser, and progress stays on the device unless a family turns on sync.

## Features

- **Hears the word for you**: dictionary audio when available, browser text-to-speech otherwise. Slow replay, definition, example sentence and origin on request.
- **Teaches on a miss**: letter-by-letter comparison, the word broken into chunks, then cover-and-retype. The word returns later in the same session.
- **Adaptive review** (Leitner boxes): missed words come first, then words due for review, then new ones. A word is mastered after three first-try correct answers on three different days.
- **Training ladder**: every word climbs three levels inside the one Play button. **Learn** (typing, fixes allowed) → **Bee Rules** (letters lock as you type, you can only start over, a timer runs) → **Say it** (spell out loud). A right answer only moves a word up when it was clean: no fixing, no long pause, no start-over, not out of time. A miss drops a word one level.
- **Say it**: spell out loud the way a real bee works (say the word, spell it, say it again). The phone listens and checks the letters; when rhyming letters like B, D, E and P make it unsure, it says so and asks again instead of marking a miss. A word spelled out loud correctly on two different days is **stage-ready**.
- **Grown-up judge**: a grown-up holds the phone, sees the spelling (and what the microphone heard), and taps Right or Wrong. Their tap decides.
- **Bee Rehearsal**: a practice bee with one try per word, out on a miss, words getting harder each round, judged by the microphone, a grown-up or Bee Rules typing, with optional crowd sounds.
- **Practice modes**: Practice, Trouble words and Bee Rehearsal.
- **Several lists at once**: tick any number of word lists; words in two lists count once. Choose words per round (5, 10, 20, 30, all or any number; default 10) and Bee Rehearsal length.
- **Games unlock as you practise**: a new player starts with three games and earns more every two rounds. Grown-ups can show every game at once.
- **Solo games**: Beat the Clock (60 seconds), Survival (3 hearts), Unscramble (letter tiles), Daily Honey (the same 5 words for everyone on the same lists, once a day), Boss Word (your most-missed word; hit it on 3 days to beat it). Games pick hard words first, and a miss in a game makes the word a trouble word again.
- **Play with friends**: Pass-and-Play Bee on one phone (a miss is out, unless everyone misses), Live Bee Battle (same words at the same time on each phone, with a live scoreboard), and Team League (kids join with a code, pick a team, and their honey for the week adds up for the team).
- **Gamified**: honey, daily goal ring, streak, levels, badges, a honey shop for hats and new looks (spending never lowers levels or team scores), sounds and celebrations, and a hive that fills as words are mastered.
- **Learn the meaning**: Meaning Match (pick what a word means), Clue Bee (hear a meaning, spell the word) and Fill the Sentence (pick the word that fits). Meaning progress and ⭐ stars are kept apart from spelling: they never change honey, levels, streaks, goals, mastery or team scores.
- **Grown-ups lock**: settings, reports, list deletion and judging sit behind a quick multiplication question.
- **Grown-ups area**: add word lists, see hardest words and actual misspellings, fix pronunciations ("Say it as"), override chunks, add word meanings (one at a time or many at once as `word | meaning | example sentence`), back up and restore progress.
- **Multiple players** per device.
- **Shared lists**: share a list you created and get a list code (or link). Other families enter the code to practice the same words. Shared lists cannot be edited after sharing.
- **Sync across phones** (optional): turn on sync to get a family code, then enter it on another phone. Players, lists and progress merge per word, and practice works offline.

## Run it

Open `index.html` in a browser. There is no build step.

## Deploy on GitHub Pages

Every push to `main` runs a syntax check and deploys the app with GitHub Actions.

One-time setup: go to **Settings → Pages** and set **Source** to **GitHub Actions**. The app then goes live at `https://raghavakattamudi.github.io/SpellHive/`.

## Contributing

Report bugs with the bug report issue template.

Pull requests run a syntax check and the browser tests automatically. To run the tests yourself:

```
npm install --no-save playwright
npx playwright install chromium
node tests/run.mjs
```

The tests use made-up words, a fake Firestore and a fake microphone, so they need no network or accounts.

## Microphone and privacy

The microphone is off until a grown-up turns it on in **Grown-ups → Training**, separately on each phone. Listening uses the browser's speech recognition (Chrome on Android, Safari on iPhone). On most phones the browser sends the sound to Apple or Google to turn speech into text. SpellHive keeps only the letters it heard, never a recording. Without the microphone, Say it works with a grown-up judge.

## Sync, sharing and privacy

Sync and list sharing use a Firebase Firestore database through its REST API. There is no login.

- A **family code** (`HIVE-XXXX-XXXX`) stores first names, word lists, pronunciation fixes, word meanings, and spelling and meaning results. Anyone with the code can read and change that data, so keep it private.
- A **list code** (`LIST-XXXX-XXXX`) stores a list name, its words and any meanings added before sharing. Anyone with the code can read it.
- Word meanings are entered in the app. None are bundled in this repository.
- A **team code** (`TEAM-XXXX-XXXX`) stores the league name, team names, and for each member a first name, avatar, team and honey totals.
- A **battle code** (5 characters) stores the battle words and each player's first name, avatar and score.
- Families that never turn on sync or share a list send nothing to the database.
- The hosted app at `raghavakattamudi.github.io/SpellHive` stores this data in the maintainer's Firebase project.

### Running your own copy

1. Create a Firebase project and a Firestore database in production mode.
2. Publish the rules in `firestore.rules` (Firestore → Rules).
3. Put your project's `apiKey` and `projectId` in the `FB` constant near the top of the script in `index.html`. Leave both empty to turn the cloud features off.

## Notes and limits

- **Pronunciation**: text-to-speech can mispronounce rare words. Use "Say it as" in the grown-ups area to correct a word.
- **Chunks** are split by a simple rule, not a dictionary. Override them per word when they look wrong.
- **Progress is per browser**. Use backup and restore to move it to another device.
- **Word lists**: official competition lists are copyrighted, so none are bundled. Paste your own.
- Definitions and audio come from the free [Dictionary API](https://dictionaryapi.dev/). The app works without it.

## Roadmap

- Recorded parent pronunciations
- Installable offline app (PWA)
- Countdown to competition day

## License

MIT
