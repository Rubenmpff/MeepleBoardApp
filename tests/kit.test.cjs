const test = require('node:test'), assert = require('node:assert/strict');
const { renderNative } = require('./helpers/renderNative.cjs');

const kit = (name, props, options) => renderNative('src/ui/components.tsx', name, props, options);
const flat = style => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));

test('Buttons: one component, 52 pt actions and 44 pt small ones, busy and disabled states announced', async () => {
  const calls = [];
  const primary = await kit('Button', { title: 'Guardar', variant: 'primary', onPress: () => calls.push('save') });
  const { palettes } = primary.load('src/ui/theme.ts');
  assert.equal(flat(primary.controls[0].style).minHeight, 52);
  assert.equal(flat(primary.controls[0].style).backgroundColor, palettes.light.primary);
  await primary.press('Guardar'); assert.deepEqual(calls, ['save']);
  const small = await kit('Button', { title: 'Tentar de novo', size: 'sm', onPress() {} });
  assert.ok(flat(small.controls[0].style).minHeight >= 44);
  const busy = await kit('Button', { title: 'Enviar', loading: true, onPress() {} });
  assert.deepEqual(busy.controls[0].accessibilityState, { disabled: true, busy: true });
  const fs = require('node:fs'), path = require('node:path');
  for (const gone of ['src/ui/PrimaryButton.tsx', 'src/features/auth/components/AuthButton.tsx']) assert.ok(!fs.existsSync(path.join(__dirname, '..', gone)), `${gone} was merged into Button`);
});

test('Chips and segmented controls keep a 44 pt touch area and say what is selected', async () => {
  const chip = await kit('Chip', { label: 'Tenho', selected: true, onPress() {} });
  assert.ok(flat(chip.controls[0].style).minHeight >= 44);
  assert.deepEqual(chip.controls[0].accessibilityState, { selected: true });
  const removable = await kit('Chip', { label: '2 jogadores', selected: true, removable: true, onPress() {}, accessibilityLabel: 'Remover 2 jogadores' });
  assert.equal(removable.controls[0].accessibilityLabel, 'Remover 2 jogadores');
  const seg = await kit('Segmented', { items: [{ key: 'a', label: 'Todos' }, { key: 'b', label: 'Recentes' }], value: 'b', onChange() {} });
  for (const c of seg.controls) assert.ok(flat(c.style).minHeight >= 44, c.accessibilityLabel);
  assert.deepEqual(seg.controls.map(c => c.accessibilityState.selected), [false, true]);
});

test('Fields and search share one anatomy: visible label, 52 pt box, theme keyboard, error announced', async () => {
  const search = await kit('SearchField', { value: '', onChangeText() {}, placeholder: 'Procurar jogo' }, { stateModules: ['src/ui/components.tsx'], colorScheme: 'dark' });
  assert.equal(search.inputs[0].accessibilityLabel, 'Procurar jogo');
  assert.equal(search.inputs[0].keyboardAppearance, 'dark');
  const field = await kit('Field', { label: 'Nome', error: 'Escreve um nome.', value: '', onChangeText() {} }, { stateModules: ['src/ui/components.tsx'] });
  assert.equal(field.inputs[0].accessibilityLabel, 'Nome');
  assert.match(field.html, /Escreve um nome\./);
});

test('Empty, loading and error states are short and useful, without generic illustrations', async () => {
  const empty = await kit('EmptyState', { title: 'Ainda não há partidas', message: 'Regista a primeira.' });
  assert.doesNotMatch(JSON.stringify(empty.calls), /dice/);
  assert.match(empty.html, /Ainda não há partidas/);
  let retried = false;
  const error = await renderNative('src/ui/ScreenState.tsx', 'default', { message: 'Não foi possível carregar.', error: true, onRetry: () => { retried = true; }, retryLabel: 'Tentar de novo' });
  await error.press('Tentar de novo'); assert.ok(retried);
});
