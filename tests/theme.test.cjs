const test = require('node:test'), assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');

const theme = async colorScheme => (await renderNative('src/ui/StartupState.tsx', 'default', {}, { colorScheme })).load('src/ui/theme.ts');
const luminance = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('Light and dark palettes have the same tokens and every colour is a valid value', async () => {
  const { palettes } = await theme('light');
  assert.deepEqual(Object.keys(palettes.dark).sort(), Object.keys(palettes.light).sort());
  for (const palette of Object.values(palettes)) for (const value of Object.values(palette)) assert.match(value, /^(#[0-9A-F]{6}|rgba\([\d., ]+\))$/);
});

test('Text, actions and states reach WCAG AA on every surface in light and dark', async () => {
  const { palettes, personPalettes } = await theme('light');
  for (const [scheme, c] of Object.entries(palettes)) {
    for (const surface of ['background', 'card', 'hero', 'band'])
      for (const ink of ['text', 'muted', 'primary', 'info', 'danger'])
        assert.ok(contrast(c[ink], c[surface]) >= 4.5, `${scheme}: ${ink} on ${surface} ${contrast(c[ink], c[surface]).toFixed(2)}`);
    for (const [ink, surface] of [['onPrimary', 'primary'], ['primaryText', 'primarySoft'], ['pendingText', 'pendingSoft'], ['danger', 'dangerSoft'], ['placeholder', 'card']])
      assert.ok(contrast(c[ink], c[surface]) >= 4.5, `${scheme}: ${ink} on ${surface}`);
    assert.ok(contrast(c.fieldStrong, c.card) >= 3, `${scheme}: control border`);
    for (const person of personPalettes[scheme]) {
      assert.ok(contrast(person.on, person.color) >= 4.5, `${scheme}: initials on ${person.color}`);
      assert.ok(contrast(person.color, c.background) >= 3, `${scheme}: ${person.color} as a mark`);
    }
  }
});

test('Icons reach 3:1 on every surface in light and dark', async () => {
  const { palettes } = await theme('light');
  for (const [scheme, c] of Object.entries(palettes)) {
    for (const surface of ['background', 'card', 'hero'])
      for (const ink of ['icon', 'chevron', 'placeholder', 'primary', 'info', 'danger', 'starOutline'])
        assert.ok(contrast(c[ink], c[surface]) >= 3, `${scheme}: ${ink} icon on ${surface} ${contrast(c[ink], c[surface]).toFixed(2)}`);
    for (const [ink, surface] of [['pendingIcon', 'pendingSoft'], ['primaryText', 'primarySoft'], ['info', 'infoSoft'], ['danger', 'dangerSoft'], ['text', 'track']])
      assert.ok(contrast(c[ink], c[surface]) >= 3, `${scheme}: ${ink} on ${surface}`);
  }
});

test('The active scheme switches every themed value without a restart', async () => {
  const dark = await theme('dark');
  assert.equal(dark.colors.background, '#111215');
  assert.equal(dark.type.body.color, dark.palettes.dark.text);
  const light = await theme('light');
  assert.equal(light.colors.background, '#F3F3F0');
  assert.equal(light.type.body.color, light.palettes.light.text);
});

test('Person colours are fixed by id and never repeat among up to six people on one screen', async () => {
  const { assignPersonColors, personColorIndex } = await theme('light');
  assert.equal(personColorIndex('friend-a'), personColorIndex('friend-a'));
  const ids = ['u-1', 'u-2', 'u-3', 'u-4', 'u-5', 'u-6'];
  const colours = assignPersonColors(ids);
  assert.equal(new Set(Object.values(colours)).size, 6);
  assert.deepEqual(assignPersonColors([...ids].reverse()), colours, 'order on screen does not change anyone’s colour');
  const alone = assignPersonColors(['u-4']);
  assert.equal(alone['u-4'], personColorIndex('u-4'));
});

test('A collision moves the later id to the next free colour; the earlier keeps its own', async () => {
  const { assignPersonColors, personColorIndex } = await theme('light');
  const ids = Array.from({ length: 40 }, (_, i) => `p-${i}`);
  const [first, second] = ids.filter(id => personColorIndex(id) === personColorIndex(ids[0])).sort();
  const colours = assignPersonColors([second, first]);
  assert.equal(colours[first], personColorIndex(first));
  assert.equal(colours[second], (personColorIndex(first) + 1) % 6);
});

test('With more than six people the colours repeat as little as possible', async () => {
  const { assignPersonColors } = await theme('light');
  for (const count of [7, 9, 12, 13]) {
    const uses = Object.values(assignPersonColors(Array.from({ length: count }, (_, i) => `member-${i}`))).reduce((n, c) => ({ ...n, [c]: (n[c] || 0) + 1 }), {});
    assert.ok(Math.max(...Object.values(uses)) <= Math.ceil(count / 6), `${count} people: ${JSON.stringify(uses)}`);
    if (count >= 6) assert.equal(Object.keys(uses).length, 6, 'every colour is used before any repeats');
  }
});

test('«Tu» always has the action colour and does not take one of the six', async () => {
  for (const scheme of ['light', 'dark']) {
    const { personTints, palettes, personPalettes } = await theme(scheme);
    const others = ['o-1', 'o-2', 'o-3', 'o-4', 'o-5', 'o-6'];
    const tint = personTints(['me', ...others, null], 'me');
    assert.deepEqual(tint('me'), [palettes[scheme].primary, palettes[scheme].onPrimary]);
    const colours = others.map(id => tint(id)[0]);
    assert.equal(new Set(colours).size, 6);
    assert.ok(colours.every(c => personPalettes[scheme].some(p => p.color === c)));
    assert.equal(tint(null), undefined);
  }
});
