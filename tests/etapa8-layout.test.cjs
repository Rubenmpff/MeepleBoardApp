// Etapa 8, lotes 2 e 3: layout corrections checked in the source (the preview captures show them on screen).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('E8-05/E8-07/E8-08: header sides are symmetric and compact with large text; odd grid cards stay half width; carousel titles stay in the tile', () => {
  const read = file => fs.readFileSync(path.resolve(file), 'utf8');
  const header = read('src/ui/ScreenHeader.tsx');
  assert.match(header, /numberOfLines=\{compact \? 1 : 2\} ellipsizeMode="tail"/);
  assert.match(header, /compact && mode === "back"/);
  assert.doesNotMatch(header, /sideLarge/);
  const library = read('src/features/library/screens/MyLibraryScreen.tsx');
  assert.match(library, /gridHalfStart: \{ flex: 0, width: "50%"/);
  const search = read('src/features/games/catalog/screens/GameSearchScreen.tsx');
  assert.match(search, /numberOfLines=\{2\}\s*ellipsizeMode="tail"/);
  assert.match(search, /width: "100%"/);
});

const read = file => fs.readFileSync(path.resolve(file), 'utf8');

test('E8-09: the legal status is asked once when the gate and the screen open together', async () => {
  const ts = require('typescript');
  const Module = require('node:module');
  const filename = path.resolve('src/features/legal/services/legalService.ts');
  let gets = 0, answer;
  const module = new Module(filename);
  module.require = id => { if (id === '@/src/services/api') return { __esModule: true, default: { get: () => { gets++; return new Promise(r => { answer = r; }); } } }; throw new Error(id); };
  module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, filename);
  const service = module.exports.default;
  const a = service.mine(), b = service.mine();
  answer({ data: { documents: [], pending: false } });
  assert.deepEqual(await a, await b);
  assert.equal(gets, 1);
  const c = service.mine(); answer({ data: { documents: [], pending: true } });
  assert.equal((await c).pending, true, 'a later call asks again');
  assert.equal(gets, 2);
});

test('E8-09/QuickRegister: expansions are fetched per game, not again when the library arrives; a late session answer uses the current draft', () => {
  const quick = read('src/features/games/matches/components/QuickRegister.tsx');
  assert.match(quick, /\}, \[expansionsFor\]\);/);
  assert.doesNotMatch(quick, /\}, \[draft\.game\?\.id, library\]\);/);
  assert.match(quick, /onExpand\(currentDraft\.current\)/);
  assert.doesNotMatch(quick, /if \(on\) onExpand\(draft\)/);
  const profile = read('src/features/users/screens/ProfileHomeScreen.tsx');
  assert.doesNotMatch(profile, /useEffect\(loadRequests/);
});

test('E8-10 to E8-17: section action on the title line, one journal notice, duration texts, first match, Ver todos, notifications note, short example', () => {
  assert.match(read('src/features/games/matches/components/QuickRegister.tsx'), /<Section title=\{t\("quick\.game"\)\} action=/);
  const journal = read('src/features/games/journal/screens/MatchJournalScreen.tsx');
  assert.match(journal, /<RatingControl untitled /);
  assert.equal((journal.match(/diary\.(ruleNote|closesOnSave)/g) || []).length, 1);
  const pt = file => JSON.parse(read(`src/i18n/locales/pt/${file}.json`));
  assert.equal(pt('games').durations?.excludedZero ?? JSON.stringify(pt('games')).match(/"excludedZero":"([^"]*)"/)[1], '{{count}} com 0 min');
  assert.match(read('src/features/games/durations/screens/GameDurationsScreen.tsx'), /name \? d\("screenTitle", \{ game: name \}\) : d\("screenTitleShort"\)/);
  for (const file of ['StatisticsScreen.tsx', 'YearScreen.tsx']) assert.match(read('src/features/statistics/screens/' + file), /neverPlayed\s*\?\s*<NeverPlayed\s*\/>/);
  assert.match(read('src/features/dashboard/screens/DashboardScreen.tsx'), /sessionsTab: "Invites"/);
  assert.match(read('src/features/settings/screens/NotificationsScreen.tsx'), /permission === "denied" && <Note>/);
  assert.doesNotMatch(JSON.stringify(pt('matches')), /Ruben/);
});
