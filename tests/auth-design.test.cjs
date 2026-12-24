const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { renderNative } = require('./helpers/renderNative.cjs');
const screen = name => `src/features/auth/screens/${name}/index.tsx`;
const hooks = ['useSignIn', 'useRegister', 'useForgotPassword', 'useResetPassword'].map(name => `src/features/auth/hooks/${name}.ts`);
const render = (name, options = {}) => renderNative(screen(name), 'default', {}, { stateModules: hooks, ...options });
const password = 'Example1!'; // Isolated test fixture, never submitted to a real API.
const signInStates = { email: ' TEST@example.org ', password, rememberMe: true };
const signUpStates = { username: ' Player ', email: ' TEST@example.org ', password, confirmPassword: password, acceptTerms: true };
const resetStates = { newPassword: password, confirmPassword: password };
const linkParams = { token: 'test+value', email: ' TEST@example.org ' }; // already decoded once by parseLinkParams (A05)
const flushEffects = async r => {
  const cleanups = r.effects.map(effect => effect()).filter(fn => typeof fn === 'function');
  await new Promise(resolve => setImmediate(resolve));
  return () => cleanups.forEach(fn => fn());
};

test('Welcome preserves logo and destinations; the legal documents come from the server, by version', async () => {
  const docs = [{ id: 't', kind: 'Terms', version: '1', title: 'Termos de utilização', url: 'https://example.invalid/t', requiresAcceptance: true }];
  for (const language of ['pt', 'en']) {
    const r = await render('welcome', { language, states: { legal: docs } , stateModules: [] });
    await r.press(language === 'pt' ? 'Entrar' : 'Log in');
    await r.press(language === 'pt' ? 'Criar conta' : 'Sign up');
    assert.deepEqual(r.routes, ['/signin', '/signup']);
    await r.press('Termos de utilização');
    assert.deepEqual(r.calls.filter(x => x[0] === 'openURL').map(x => x[1]), ['https://example.invalid/t']);
    assert.equal(r.images[0].accessibilityLabel, 'MeepleBoard');
  }
  const none = await render('welcome', { stateModules: [] });
  assert.doesNotMatch(none.html, /Documentos legais em vigor/, 'nothing before they are published');
});
test('All six screens render translated headings with shared keyboard scrolling at small sizes', async () => {
  for (const language of ['pt', 'en']) for (const name of ['welcome', 'signin', 'signup', 'confirm-email', 'forgot-password', 'reset-password']) {
    const r = await render(name, { language, width: 320, fontScale: 2 });
    assert.doesNotMatch(r.html, /auth:|signIn\.title|confirmEmail\.title/);
    assert.equal(r.images.length, 1); // Original logo retains a centered row with enlarged text.
    assert.equal(r.nativeViews.find(x => x[0] === 'scroll')[1].keyboardShouldPersistTaps, 'handled');
    assert.equal(r.nativeViews.find(x => x[0] === 'keyboard')[1].behavior, 'padding');
  }
  const android = await render('signup', { platform: 'android' });
  assert.equal(android.nativeViews.find(x => x[0] === 'keyboard')[1].behavior, 'height');
});
test('Sign-in preserves email normalization, raw password, remember flag and success navigation', async () => {
  const r = await render('signin', { states: { ...signInStates, password: ' Example1! ' }, services: { login: { success: true } } });
  await r.press('Entrar');
  assert.deepEqual(r.calls.find(x => x[0] === 'login'), ['login', { email: 'test@example.org', password: ' Example1! ' }, true]);
  assert.deepEqual(r.routes, [['replace', '/dashboard']]);
  assert.equal(r.inputs[0].keyboardType, 'email-address'); assert.equal(r.inputs[1].autoComplete, 'current-password');
});
test('Sign-in shows each field\'s problem at once and sends nothing (D1)', async () => {
  for (const [states, expected] of [[{}, ['email', 'password']], [{ email: 'invalid', password }, ['email']]]) {
    const r = await render('signin', { states }); await r.press('Entrar');
    const errors = r.updates.filter(x => x[0] === 'fieldErrors').at(-1)[1];
    assert.deepEqual(Object.keys(errors).filter(k => errors[k]).sort(), expected);
    assert.ok(!r.calls.some(x => x[0] === 'login'));
  }
});
test('Sign-in decides by the API\'s code (ERR01): unconfirmed offers the resend, wrong credentials are said', async () => {
  const unconfirmed = await render('signin', { states: signInStates, services: { login: { success: false, code: 'email_not_confirmed', message: 'any wording' } } });
  await unconfirmed.press('Entrar'); assert.ok(unconfirmed.updates.some(x => x[0] === 'showResend' && x[1] === true));
  const wrong = await render('signin', { states: signInStates, services: { login: { success: false, code: 'invalid_credentials', message: 'Please confirm your email' } } });
  await wrong.press('Entrar');
  assert.ok(!wrong.updates.some(x => x[0] === 'showResend' && x[1] === true), 'the wording no longer decides');
  assert.ok(wrong.updates.some(x => x[0] === 'errorMessage' && /inválidos/.test(x[1])));
  await wrong.press('Esqueceste-te da palavra-passe?'); assert.deepEqual(wrong.routes.at(-1), '/forgot-password');
  assert.ok(wrong.controls.some(c => c.accessibilityLabel === 'Mostrar palavra-passe'));
});
test('Busy sign-in and the resend cooldown prevent presses', async () => {
  const busy = await render('signin', { states: { ...signInStates, loading: true } });
  await assert.rejects(busy.press('Entrar'), /Disabled button/);
  const cooling = await render('signin', { states: { ...signInStates, showResend: true, resendCooldown: 42 } });
  assert.match(cooling.html, /42 s/);
});
test('Resend keeps the existing email and starts the 60 s cooldown', async () => {
  const r = await render('signin', { states: { ...signInStates, showResend: true }, services: { resendConfirmationEmail: { success: true } } });
  await r.press('Reenviar email de confirmação');
  assert.deepEqual(r.calls.find(x => x[0] === 'resendConfirmationEmail'), ['resendConfirmationEmail', 'test@example.org']);
  assert.ok(r.updates.some(x => x[0] === 'resendCooldown' && x[1] === 60));
});
test('A03: the daily limit is the server\'s: its too_many_requests answer is shown, with no local counter', async () => {
  const r = await render('signin', { states: { ...signInStates, showResend: true }, services: { resendConfirmationEmail: { success: false, code: 'too_many_requests', message: 'Já fizeste vários pedidos para este email.' } } });
  await r.press('Reenviar email de confirmação');
  assert.ok(r.updates.some(x => x[0] === 'resendMessage' && x[1].text === 'Já fizeste vários pedidos para este email.'));
  assert.ok(!r.updates.some(x => x[0] === 'resendCooldown' && x[1] === 60), 'no cooldown started');
});
test('A04: every unconfirmed-email answer offers the resend again', async () => {
  for (let i = 0; i < 2; i++) {
    const r = await render('signin', { states: signInStates, services: { login: { success: false, code: 'email_not_confirmed' } } });
    await r.press('Entrar'); assert.ok(r.updates.some(x => x[0] === 'showResend' && x[1] === true));
  }
});
test('Sign-in hardware back retains contextual return and listener cleanup', async () => {
  const r = await render('signin', { captureEffects: true });
  const cleanup = await flushEffects(r);
  assert.equal(r.calls.find(x => x[0] === 'backHandler')[2](), true);
  assert.deepEqual(r.routes, ['back']); cleanup();
  assert.ok(r.calls.some(x => x[0] === 'removeBackHandler'));
});
test('Registration keeps its payload and leads to «Confirma o teu email» (D2)', async () => {
  const r = await render('signup', { states: signUpStates, services: { register: { success: true } } });
  await r.press('Criar conta');
  assert.deepEqual(r.calls.find(x => x[0] === 'register'), ['register', { username: 'Player', email: 'test@example.org', password, isMobile: true }]);
  assert.deepEqual(r.routes, [['replace', { pathname: '/check-email', params: { email: 'test@example.org' } }]]);
  assert.equal(r.inputs[2].autoComplete, 'new-password');
  assert.doesNotMatch(r.html, /Google|Apple|Ou cria conta com/);
});
test('C12/D8: registration sends the exact current versions accepted; none published sends nothing', async () => {
  const docs = [{ id: 'terms-2', kind: 'Terms', version: '2', title: 'Termos', url: 'https://example.invalid/t', requiresAcceptance: true }, { id: 'privacy-1', kind: 'Privacy', version: '1', title: 'Privacidade', url: 'https://example.invalid/p', requiresAcceptance: false }];
  const r = await render('signup', { states: { ...signUpStates, legal: docs }, services: { register: { success: true } } });
  await r.press('Criar conta');
  assert.deepEqual(r.calls.find(x => x[0] === 'register')[1].acceptedLegalDocumentIds, ['terms-2'], 'only what requires acceptance');
});
test('Registration shows every problem at once under its field and sends nothing (D1)', async () => {
  const r = await render('signup', { states: { username: 'ab', email: 'invalid', password: 'weak', confirmPassword: 'other', legal: [{ id: 't', kind: 'Terms', version: '1', title: 'T', url: 'https://example.invalid', requiresAcceptance: true }] } });
  await r.press('Criar conta');
  const errors = r.updates.filter(x => x[0] === 'errors').at(-1)[1];
  assert.deepEqual(Object.keys(errors).sort(), ['confirmPassword', 'email', 'password', 'terms', 'username']);
  assert.ok(!r.calls.some(x => x[0] === 'register'));
});
test('Registration puts the API\'s refusal under its field by code (ERR01)', async () => {
  for (const [code, field] of [['email_taken', 'email'], ['username_taken', 'username'], ['content_filter', 'username'], ['password_rules', 'password']]) {
    const r = await render('signup', { states: signUpStates, services: { register: { success: false, code, message: 'whatever the API says' } } });
    await r.press('Criar conta');
    const errors = r.updates.filter(x => x[0] === 'errors').at(-1)[1];
    assert.ok(errors[field], code); assert.deepEqual(r.routes, []);
  }
});
test('Registration retains both visibility toggles, the acceptance switch row and back action', async () => {
  const r = await render('signup', { states: { legal: [{ id: 't', kind: 'Terms', version: '1', title: 'T', url: 'https://example.invalid', requiresAcceptance: true }] } });
  assert.ok(r.controls.some(c => c.accessibilityLabel === 'Mostrar palavra-passe') && r.controls.some(c => c.accessibilityLabel === 'Mostrar confirmação da palavra-passe'));
  const row = r.controls.find(c => c.accessibilityRole === 'switch');
  await row.onPress(); assert.ok(r.updates.some(x => x[0] === 'acceptTerms' && x[1] === true));
  await r.press('Voltar'); assert.deepEqual(r.routes, ['back']);
  const none = await render('signup');
  assert.ok(!none.controls.some(c => c.accessibilityRole === 'switch'), 'nothing to accept before publication');
});
test('Recovery checks the email in place, normalizes it and says the request on the same screen (D2)', async () => {
  for (const value of ['', 'invalid']) {
    const r = await render('forgot-password', { states: { email: value } });
    await r.press('Enviar ligação para recuperar a palavra-passe');
    assert.ok(!r.calls.some(x => x[0] === 'forgotPassword')); assert.ok(r.updates.some(x => x[0] === 'fieldError' && x[1]));
  }
  const r = await render('forgot-password', { states: { email: ' TEST@example.org ' }, services: { forgotPassword: { success: true } } });
  await r.press('Enviar ligação para recuperar a palavra-passe');
  assert.deepEqual(r.calls.find(x => x[0] === 'forgotPassword'), ['forgotPassword', 'test@example.org']);
  assert.ok(r.updates.some(x => x[0] === 'sentTo' && x[1] === 'test@example.org')); assert.deepEqual(r.routes, [], 'stays on the screen');
  const sent = await render('forgot-password', { states: { email: 'test@example.org', sentTo: 'test@example.org', cooldown: 30 } });
  assert.match(sent.html, /Se test@example.org tiver uma conta confirmada/);
  const failed = await render('forgot-password', { states: { email: 'test@example.org' }, services: { forgotPassword: { success: false, code: 'too_many_requests', message: 'Já fizeste vários pedidos para este email.' } } });
  await failed.press('Enviar ligação para recuperar a palavra-passe');
  assert.ok(failed.updates.some(x => x[0] === 'message' && x[1] === 'Já fizeste vários pedidos para este email.'));
});
test('Reset retains first array params and token handling, sends the password as typed (A01) and goes to sign in', async () => {
  const r = await render('reset-password', { params: { token: [linkParams.token, 'unused'], email: [linkParams.email, 'unused'] },
    states: { newPassword: ' Example1! ', confirmPassword: ' Example1! ' }, services: { resetPassword: { success: true }, takeDeletionResume: false, getAccessToken: 'token' } });
  await r.press('Submeter nova palavra-passe');
  assert.deepEqual(r.calls.find(x => x[0] === 'resetPassword'), ['resetPassword', {
    email: 'test@example.org', token: 'test+value', password: ' Example1! ', confirmPassword: ' Example1! ',
  }]);
  assert.deepEqual(r.routes, [['replace', '/signin']]);
});
test('Reset asked from «Eliminar conta» while signed in returns to that screen; otherwise to sign in', async () => {
  const resume = async (takeDeletionResume, getAccessToken) => {
    const r = await render('reset-password', { params: linkParams, states: { newPassword: password, confirmPassword: password }, services: { resetPassword: { success: true }, takeDeletionResume, getAccessToken } });
    await r.press('Submeter nova palavra-passe'); return r.routes;
  };
  assert.deepEqual(await resume(true, 'token'), [['replace', '/settings/delete-account']]);
  assert.deepEqual(await resume(true, null), [['replace', '/signin']], 'signed out: sign in as usual');
});
test('Reset keeps missing, mismatch and strength validation and expired-link recovery by code', async () => {
  for (const states of [{}, { newPassword: password, confirmPassword: 'Different1!' }, { newPassword: 'weak', confirmPassword: 'weak' }]) {
    const r = await render('reset-password', { params: linkParams, states }); await r.press('Submeter nova palavra-passe');
    assert.ok(!r.calls.some(x => x[0] === 'resetPassword')); assert.ok(r.calls.some(x => x[0] === 'toast'));
  }
  const r = await render('reset-password', { params: linkParams, states: resetStates, services: { resetPassword: { success: false, code: 'invalid_token', message: 'any wording' } } });
  await r.press('Submeter nova palavra-passe'); assert.deepEqual(r.routes, [['replace', '/forgot-password']]);
});
test('Reset missing link redirects through the existing effect; each password has its own visibility', async () => {
  const r = await render('reset-password', { params: {}, captureEffects: true }); await flushEffects(r);
  assert.deepEqual(r.routes, [['replace', '/forgot-password']]);
  assert.ok(r.controls.some(c => c.accessibilityLabel === 'Mostrar palavra-passe') && r.controls.some(c => c.accessibilityLabel === 'Mostrar confirmação da palavra-passe'));
});
test('Confirmation keeps email/token normalization and response handling', async () => {
  const r = await render('confirm-email', { params: linkParams, captureEffects: true, services: { confirmEmail: { success: true } } });
  await flushEffects(r);
  assert.deepEqual(r.calls.find(x => x[0] === 'confirmEmail'), ['confirmEmail', 'test+value', 'test@example.org']);
  assert.ok(r.updates.some(x => x[0] === 'success' && x[1] === true));
  const missing = await render('confirm-email', { params: {}, captureEffects: true }); await flushEffects(missing);
  assert.ok(!missing.calls.some(x => x[0] === 'confirmEmail'));
  assert.ok(missing.updates.some(x => x[0] === 'success' && x[1] === false));
});
test('Confirmation success and failure keep their destinations and truthful button labels', async () => {
  const success = await render('confirm-email', { states: { loading: false, success: true, message: 'Email confirmado' } });
  await success.press('Entrar agora'); assert.deepEqual(success.routes, [['replace', '/(auth)/signin']]);
  const failed = await render('confirm-email', { language: 'en', states: { loading: false, success: false, message: 'Server response' } });
  assert.match(failed.html, /Server response/); await failed.press('Back to welcome');
  assert.deepEqual(failed.routes, [['replace', '/welcome']]);
});
test('Registration, recovery and reset prevent duplicate button presses while busy', async () => {
  for (const [name, states, label] of [
    ['signup', { loading: true }, 'Criar conta'],
    ['forgot-password', { loading: true }, 'Enviar ligação para recuperar a palavra-passe'],
    ['reset-password', { loading: true }, 'Submeter nova palavra-passe'],
  ]) {
    const r = await render(name, { states }); await assert.rejects(r.press(label), /Disabled button/);
    assert.equal(r.controls.find(x => x.accessibilityLabel === label).accessibilityState.busy, true);
  }
});
test('Authentication translations have matching PT/EN keys', () => {
  const read = lang => JSON.parse(fs.readFileSync(`src/i18n/locales/${lang}/auth.json`, 'utf8'));
  const keys = (value, prefix = '') => Object.entries(value).flatMap(([key, child]) => typeof child === 'object' ? keys(child, prefix + key + '.') : [prefix + key]);
  assert.deepEqual(keys(read('pt')).sort(), keys(read('en')).sort());
});

test('Club layout collapses decoration for keyboard, small screens and larger text, keeping title and content', async () => {
  const source = 'src/features/auth/components/AuthLayout.tsx';
  const normal = await renderNative(source, 'default', { title: 'A tua próxima jogada.', subtitle: 'Entra na MeepleBoard.', children: 'FORM_CONTENT' }, { captureIllustrations: true });
  assert.ok(!normal.calls.some(c => c[0] === 'lottie'));
  assert.equal(normal.images[0].accessibilityLabel, 'MeepleBoard');
  assert.match(normal.html, /A tua próxima jogada/); assert.match(normal.html, /Entra na MeepleBoard/); assert.match(normal.html, /FORM_CONTENT/);
  for (const options of [{ states: { keyboardOpen: true } }, { height: 568, width: 320 }, { fontScale: 2 }]) {
    const view = await renderNative(source, 'default', { title: 'Criar conta', subtitle: 'HELP', children: 'FORM_CONTENT' }, { ...options, captureIllustrations: true });
    assert.match(view.html, /Criar conta/); assert.match(view.html, /FORM_CONTENT/);
    assert.ok(!view.calls.some(c => c[0] === 'lottie'));
    assert.equal(view.images.length, options.states ? 0 : 1);
    assert.ok(!view.calls.some(c => c[0] === 'statusBar'), 'the status bar follows the theme from the root layout');
    if (options.states) assert.doesNotMatch(view.html, /HELP/);
    assert.equal(view.nativeViews.find(x => x[0] === 'scroll')[1].keyboardShouldPersistTaps, 'handled');
  }
});
test('Keyboard listeners compact the hero, follow focus and clean up on exit', async () => {
  const view = await renderNative('src/features/auth/components/AuthLayout.tsx', 'default', { title: 'Criar conta', children: 'FORM' }, { captureEffects: true });
  const cleanup = await flushEffects(view);
  const listeners = view.calls.filter(c => c[0] === 'keyboardListener');
  assert.deepEqual(listeners.map(c => c[1]), ['keyboardWillShow', 'keyboardDidShow', 'keyboardWillHide']);
  listeners[0][2](); assert.deepEqual(view.updates.at(-1), ['keyboardOpen', true]);
  listeners[2][2](); assert.deepEqual(view.updates.at(-1), ['keyboardOpen', false]);
  cleanup(); assert.equal(view.calls.filter(c => c[0] === 'removeKeyboardListener').length, 3);
});
test('Auth field keeps caller focus and blur handlers while updating its focus state', async () => {
  const events = [];
  const view = await renderNative('src/features/auth/components/AuthField.tsx', 'default', {
    label: 'Email', value: 'draft@example.org', keyboardType: 'email-address', onFocus: e => events.push(e), onBlur: e => events.push(e),
  }, { stateModules: ['src/ui/components.tsx'] });
  const event = { target: { measureLayout() {} } };
  view.inputs[0].onFocus(event); assert.deepEqual(view.updates.at(-1), ['focused', true]);
  view.inputs[0].onBlur(event); assert.deepEqual(view.updates.at(-1), ['focused', false]);
  assert.deepEqual(events, [event, event]); assert.equal(view.inputs[0].value, 'draft@example.org');
  assert.equal(view.inputs[0].accessibilityLabel, 'Email');
});
test('Authentication uses the app palette, with normal text and control contrast on its surfaces', async () => {
  const source = fs.readFileSync('src/features/auth/components/AuthLayout.tsx', 'utf8');
  assert.doesNotMatch(source, /authTheme|AUTH_COLORS/); assert.ok(!fs.existsSync('src/features/auth/styles/authTheme.ts'));
  const view = await renderNative('src/features/auth/components/AuthLayout.tsx', 'default', { title: 'Title' });
  const c = view.load('src/ui/theme.ts').colors;
  const luminance = hex => hex.match(/[0-9a-f]{2}/gi).map(v => parseInt(v,16)/255).map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4).reduce((sum,v,i) => sum+v*[.2126,.7152,.0722][i],0);
  const contrast = (a,b) => { const values=[luminance(a),luminance(b)].sort((x,y)=>y-x); return (values[0]+.05)/(values[1]+.05); };
  for (const surface of [c.background, c.card]) for (const ink of [c.text, c.muted, c.primary]) assert.ok(contrast(ink, surface) >= 4.5, `${ink} on ${surface}`);
  assert.ok(contrast(c.onPrimary, c.primary) >= 4.5); assert.ok(contrast(c.danger, c.dangerSoft) >= 4.5);
});
test('Back is truthful; Entrar and recovery leave without asking (D3); registration and reset keep the guard when changed', async () => {
  for (const language of ['pt', 'en']) {
    for (const name of ['signin', 'forgot-password']) {
      const dirty = await render(name, { language, states: { email: 'draft' } });
      await dirty.press(language === 'pt' ? 'Voltar' : 'Back');
      assert.deepEqual(dirty.routes, ['back'], name);
    }
    for (const name of ['signup', 'reset-password']) {
      const empty = await render(name, { language, params: linkParams });
      await empty.press(language === 'pt' ? 'Voltar' : 'Back'); assert.deepEqual(empty.routes, ['back']);
      const dirty = await render(name, { language, params: linkParams, states: { [name === 'signup' ? 'username' : 'newPassword']: 'draft' } });
      await dirty.press(language === 'pt' ? 'Cancelar' : 'Cancel'); assert.ok(dirty.guards.some(guard => guard.enabled));
    }
  }
});
test('Sign-in offers registration as a row, without submitting', async () => {
  for (const language of ['pt', 'en']) {
    const r = await render('signin', { language, states: signInStates });
    await r.press(r.i18n.t('auth:signIn.createAccountRow'));
    assert.deepEqual(r.routes, [['replace', '/signup']]); assert.ok(!r.calls.some(c => c[0] === 'login'));
  }
});
test('Switch rows expose their checked state and the whole row is the target', async () => {
  for (const value of [false, true]) {
    const r = await render('signin', { states: { rememberMe: value } });
    const row = r.controls.find(c => c.accessibilityRole === 'switch');
    assert.equal(row.accessibilityLabel, 'Manter sessão iniciada'); assert.equal(row.accessibilityState.checked, value);
  }
});
test('Welcome describes existing features without promising messages and auth never uses the placeholder', async () => {
  for (const language of ['pt','en']) {
    const r = await render('welcome', { language, captureIllustrations: true });
    assert.doesNotMatch(r.html, /conversa|chat|message|mensage/i);
    assert.ok(!r.calls.some(c => c[0] === 'lottie'));
  }
  const layout = fs.readFileSync('src/features/auth/components/AuthLayout.tsx', 'utf8');
  assert.doesNotMatch(layout, /ghost.json|LottieView/);
  for (const file of ['src/features/games/catalog/components/GameSelector.tsx']) assert.match(fs.readFileSync(file,'utf8'), /ghost.json/);
});

test('Brand header: no decorations or curve; the symbol on the welcome page, the logo above the forms', async () => {
  const source = 'src/features/auth/components/AuthLayout.tsx';
  const fs = require('node:fs');
  const layout = fs.readFileSync(source, 'utf8');
  assert.doesNotMatch(layout, /AuthPlayfulDetails|auth-header-curve|MeepleBoardLogo/);
  const welcome = await renderNative(source, 'default', { title: 'Entrada', children: 'FIELDS' }, { captureDecoration: true });
  assert.equal(welcome.calls.filter(c => c[0] === 'authDecoration').length, 0);
  assert.equal(welcome.images.length, 1); assert.equal(welcome.images[0].accessibilityLabel, 'MeepleBoard');
  assert.equal(welcome.images[0].style.height, 56); assert.equal(welcome.images[0].style.width, 56);
  const form = await renderNative(source, 'default', { title: 'Entrar', children: 'FIELDS', onBack() {} });
  assert.equal(form.images[0].style.height, 40); assert.ok(form.images[0].style.width > 150, 'horizontal logo');
  const typing = await renderNative(source, 'default', { title: 'Entrar', children: 'FIELDS', onBack() {} }, { states: { keyboardOpen: true } });
  assert.equal(typing.images.length, 0); assert.match(typing.html, /FIELDS/);
});

test('Logo centers against the full header above the forms (symbol on welcome), with separate controls on narrow screens', async () => {
  for (const name of ['welcome', 'signin', 'signup', 'forgot-password', 'reset-password', 'confirm-email']) {
    for (const options of [{width:390}, {width:320}, {width:320,fontScale:2}]) {
      const r=await render(name,{...options,captureLayout:true});
      const logo=r.calls.find(c=>c[0]==='headerLayout'&&c[1].testID==='authentication-logo')[1];
      assert.equal(r.images.length,1);
      // Pages without a back control (welcome, email confirmation) show the symbol on the left.
      if (!Array.isArray(logo.style)) { assert.ok(['welcome','confirm-email'].includes(name), name); assert.equal(logo.style.alignItems,'flex-start'); continue; }
      assert.equal(logo.style[0].left,0); assert.equal(logo.style[0].right,0); assert.equal(logo.style[0].alignItems,'center');
      const header=r.calls.find(c=>c[0]==='headerLayout'&&c[1].testID==='authentication-header')[1];
      if(options.width===320 && ['signin','signup','forgot-password','reset-password'].includes(name)) assert.equal(header.style[2].paddingTop,52);
    }
  }
});
test('«Confirma o teu email» says where the link went, resends it with a 60 s wait and leads to Entrar (D2)', async () => {
  const r = await renderNative('src/features/auth/screens/check-email/index.tsx', 'default', {}, { params: { email: 'test@example.org' }, services: { resendConfirmationEmail: { success: true } } });
  assert.match(r.html, /Enviámos uma ligação para test@example.org/);
  await r.press('Reenviar email');
  assert.deepEqual(r.calls.find(x => x[0] === 'resendConfirmationEmail'), ['resendConfirmationEmail', 'test@example.org']);
  assert.ok(r.updates.some(x => x[0] === 'cooldown' && x[1] === 60));
  await r.press('Já confirmei. Entrar'); assert.deepEqual(r.routes.at(-1), ['replace', '/signin']);
});
