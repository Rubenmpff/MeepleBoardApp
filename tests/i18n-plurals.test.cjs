// E8-04: Portuguese plurals follow pt-PT (only exactly 1 is singular), whatever the engine's Intl support.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const i18next = require('i18next');
const { loadTs } = require('./helpers/renderNative.cjs');
const { applyPortuguesePlurals } = loadTs('src/i18n/plurals.ts');
const friends = lang => JSON.parse(fs.readFileSync(path.join(__dirname, `../src/i18n/locales/${lang}/friends.json`), 'utf8'));

async function make(lng) {
  const i18n = i18next.createInstance();
  await i18n.init({ lng, resources: { pt: { friends: friends('pt'), x: { n_zero: 'nenhum', n_one: '{{count}} um', n_other: '{{count}} vários' } }, en: { friends: friends('en') } }, interpolation: { escapeValue: false } });
  applyPortuguesePlurals(i18n);
  return i18n;
}

test('Portuguese: zero and fractions are plural, only exactly one is singular', async () => {
  const i18n = await make('pt');
  const count = n => i18n.t('screen.count', { ns: 'friends', count: n });
  assert.equal(count(0), '0 amigos');
  assert.equal(count(1), '1 amigo');
  assert.equal(count(2), '2 amigos');
  assert.equal(i18n.t('n', { ns: 'x', count: 1.5 }), '1.5 vários');
  assert.equal(i18n.t('n', { ns: 'x', count: 0 }), 'nenhum', 'a _zero key still wins for 0');
});

test('the rule does not depend on Intl.PluralRules and leaves English unchanged', async () => {
  const original = Intl.PluralRules;
  try {
    Intl.PluralRules = function () { throw new TypeError('not supported'); };
    const pt = await make('pt');
    assert.equal(pt.t('screen.count', { ns: 'friends', count: 0 }), '0 amigos');
  } finally { Intl.PluralRules = original; }
  const en = await make('en');
  assert.equal(en.t('screen.count', { ns: 'friends', count: 0 }), '0 friends');
  assert.equal(en.t('screen.count', { ns: 'friends', count: 1 }), '1 friend');
});

test('applying twice is harmless', async () => {
  const i18n = await make('pt');
  applyPortuguesePlurals(i18n);
  assert.equal(i18n.t('screen.count', { ns: 'friends', count: 0 }), '0 amigos');
});
