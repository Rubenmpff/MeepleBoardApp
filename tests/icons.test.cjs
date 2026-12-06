const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { renderNative } = require('./helpers/renderNative.cjs');

const root = path.join(__dirname, '..');
const sources = [];
const walk = d => { for (const n of fs.readdirSync(d)) { const f = path.join(d, n); if (fs.statSync(f).isDirectory()) walk(f); else if (/\.tsx?$/.test(n)) sources.push([path.relative(root, f), fs.readFileSync(f, 'utf8')]); } };
walk(path.join(root, 'src'));
// Decorative drawings (not functional icons): the dice and pawn scattered on the year card and the sign-in header.
const decorations = ['src/features/statistics/components/YearDecoration.tsx', 'src/features/auth/components/AuthPlayfulDetails.tsx'];
const registry = async () => (await renderNative('src/ui/StartupState.tsx', 'default', {})).load('src/ui/icons.ts');

test('One icon family, drawn through Glyph (hidden from screen readers) except for decorations', () => {
  const other = sources.filter(([, s]) => /\b(Ionicons|MaterialIcons|Feather|AntDesign|FontAwesome5?|Entypo|Octicons)\b/.test(s)).map(([f]) => f);
  assert.deepEqual(other, []);
  const direct = sources.filter(([f, s]) => /<MaterialCommunityIcons\b/.test(s) && f !== 'src/ui/components.tsx' && !decorations.includes(f)).map(([f]) => f);
  assert.deepEqual(direct, []);
});

test('Retired icons stay out: a game is a box, never a die; the same function keeps one icon', async () => {
  const { retiredIcons } = await registry();
  const hits = [];
  for (const [f, s] of sources) if (!decorations.includes(f) && f !== 'src/ui/icons.ts')
    for (const name of retiredIcons) if (new RegExp(`["']${name}["']`).test(s)) hits.push(`${f}: ${name}`);
  assert.deepEqual(hits, []);
});

test('Different functions never share an icon (only true synonyms do)', async () => {
  const { icons } = await registry();
  const synonyms = [['games', 'game'], ['play', 'session'], ['person', 'solo']];
  const owner = {};
  for (const [key, name] of Object.entries(icons)) (owner[name] ??= []).push(key);
  for (const keys of Object.values(owner).filter(k => k.length > 1))
    assert.ok(synonyms.some(pair => keys.every(k => pair.includes(k))), `shared icon: ${keys.join(', ')}`);
});

test('Modes, results and campaigns use their registry icons on every screen', () => {
  const text = Object.fromEntries(sources);
  for (const f of ['src/features/games/matches/components/RegisterMatchForm.tsx', 'src/features/games/campaigns/screens/CreateCampaignEncounterScreen.tsx'])
    for (const name of ['account-outline', 'sword-cross', 'handshake-outline']) assert.match(text[f], new RegExp(`"${name}"`), `${f}: ${name}`);
  for (const f of ['src/features/statistics/screens/StatisticsScreen.tsx', 'src/features/statistics/screens/CompanyScreen.tsx', 'src/features/statistics/screens/ExploreScreen.tsx'])
    for (const name of ['trophy-outline', 'close-thick', 'scale-balance']) assert.match(text[f], new RegExp(`["']${name}["']`), `${f}: ${name}`);
  for (const f of ['src/features/navigation/components/NewSheet.tsx', 'src/features/games/catalog/components/GameExperience.tsx', 'src/features/games/campaigns/screens/CreateCampaignScreen.tsx'])
    assert.match(text[f], /"hexagon-outline"/, `${f}: campaign`);
});
