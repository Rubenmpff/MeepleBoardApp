const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { renderNative } = require('./helpers/renderNative.cjs');

const root = path.join(__dirname, '..');
const fontsModule = async () => (await renderNative('src/ui/StartupState.tsx', 'default', {})).load('src/ui/fonts.ts');
const last = style => Array.isArray(style) ? style.at(-1) : style;

test('Each family and weight is drawn with its own bundled face, without a separate bold', async () => {
  const fonts = await fontsModule();
  const body = { fontSize: 16 };
  assert.equal(fonts.typeface(body), body, 'before the fonts are ready, styles pass through');
  fonts.setFontsState('ready');
  const face = (style, inherited) => last(fonts.typeface(style, inherited));
  assert.deepEqual(face(body), { fontFamily: 'Figtree-Regular', fontWeight: undefined, fontStyle: undefined });
  for (const [weight, name] of [['500', 'Medium'], ['600', 'SemiBold'], ['700', 'Bold'], ['bold', 'Bold'], ['800', 'ExtraBold'], ['900', 'ExtraBold']])
    assert.equal(face([body, { fontWeight: weight }]).fontFamily, `Figtree-${name}`, weight);
  assert.equal(face({ fontFamily: 'Bricolage Grotesque', fontWeight: '600' }).fontFamily, 'BricolageGrotesque-ExtraBold');
  assert.equal(face({ fontStyle: 'italic' }).fontFamily, 'Figtree-Italic');
  assert.equal(face([{}], { fontFamily: 'Bricolage Grotesque' }).fontFamily, 'BricolageGrotesque-ExtraBold', 'nested text inherits the title face');
  assert.equal(face({ fontWeight: '700' }, { fontFamily: 'Bricolage Grotesque' }).fontFamily, 'BricolageGrotesque-ExtraBold');
  const mono = { fontFamily: 'Menlo' };
  assert.equal(fonts.typeface(mono), mono, 'other families are left alone');
  fonts.setFontsState('failed');
  assert.deepEqual(last(fonts.typeface({ fontFamily: 'Figtree', fontWeight: '700' })), { fontFamily: undefined }, 'if loading fails, the system font is used');
});

test('The kit scale follows prototype C: Bricolage for titles and figures, Figtree for text, tabular figures', async () => {
  const { type, fonts } = (await renderNative('src/ui/StartupState.tsx', 'default', {})).load('src/ui/theme.ts');
  for (const key of ['display', 'title', 'head']) assert.equal(type[key].fontFamily, fonts.display, key);
  for (const key of ['body', 'caption', 'micro']) assert.equal(type[key].fontFamily, undefined, key);
  assert.deepEqual([type.display.fontSize, type.title.fontSize, type.head.fontSize, type.body.fontSize, type.caption.fontSize], [32, 25, 18, 16, 14]);
  for (const key of Object.keys(type)) assert.ok(type[key].lineHeight >= type[key].fontSize * 1.1, `${key} keeps room for accents`);
  assert.deepEqual(type.display.fontVariant, ['tabular-nums']);
});

test('Fonts are local files with their licences, embedded in builds, and every text goes through the app’s Text', () => {
  const faces = ['Figtree-Regular', 'Figtree-Medium', 'Figtree-SemiBold', 'Figtree-Bold', 'Figtree-ExtraBold', 'Figtree-Italic', 'BricolageGrotesque-ExtraBold'];
  const plugin = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo.plugins.find(p => Array.isArray(p) && p[0] === 'expo-font');
  assert.deepEqual(plugin[1].fonts, faces.map(f => `./assets/fonts/${f}.ttf`));
  const files = fs.readFileSync(path.join(root, 'src/ui/fontFiles.ts'), 'utf8');
  for (const f of faces) { assert.ok(fs.existsSync(path.join(root, `assets/fonts/${f}.ttf`)), f); assert.match(files, new RegExp(`"${f}": require\\("@/assets/fonts/${f}\\.ttf"\\)`)); }
  for (const licence of ['OFL-Figtree.txt', 'OFL-BricolageGrotesque.txt']) assert.match(fs.readFileSync(path.join(root, 'assets/fonts', licence), 'utf8'), /SIL OPEN FONT LICENSE Version 1\.1/);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'src/ui/fontFiles.ts'), 'utf8'), /https?:/);
  const direct = [];
  const walk = d => { for (const n of fs.readdirSync(d)) { const f = path.join(d, n); if (fs.statSync(f).isDirectory()) walk(f); else if (/\.tsx?$/.test(n) && !f.endsWith(path.join('ui', 'Text.tsx'))) { const s = fs.readFileSync(f, 'utf8'); for (const m of s.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]react-native['"]/g)) if (/(^|[\s,])(Text|TextInput)\s*(,|$)/.test(m[1])) direct.push(path.relative(root, f)); } } };
  walk(path.join(root, 'src'));
  assert.deepEqual(direct, []);
});
