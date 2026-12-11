const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { renderNative } = require('./helpers/renderNative.cjs');
const screen = name => `src/features/auth/screens/${name}/index.tsx`;
const hooks = ['useSignIn', 'useRegister', 'useForgotPassword', 'useResetPassword'].map(name => `src/features/auth/hooks/${name}.ts`);
const render = (name, options = {}) => renderNative(screen(name), 'default', {}, { stateModules: hooks, ...options });
const password = 'Example1!'; // Isolated test fixture, never submitted to a real API.
const signInStates = { 0: ' TEST@example.org ', 1: password, 2: true };
const signUpStates = { 0: ' Player ', 1: ' TEST@example.org ', 2: password, 3: password, 4: true };
const resetStates = { 0: password, 1: password };
const linkParams = { token: 'test+value', email: ' TEST@example.org ' }; // already decoded once by parseLinkParams (A05)
const flushEffects = async r => {
  const cleanups = r.effects.map(effect => effect()).filter(fn => typeof fn === 'function');
  await new Promise(resolve => setImmediate(resolve));
  return () => cleanups.forEach(fn => fn());
};

test('Welcome preserves logo, existing destinations and legal URLs in PT/EN', async () => {
  for (const language of ['pt', 'en']) {
    const r = await render('welcome', { language });
    await r.press(language === 'pt' ? 'Entrar' : 'Log in');
    await r.press(language === 'pt' ? 'Criar conta' : 'Sign up');
    assert.deepEqual(r.routes, ['/signin', '/signup']);
    for (const key of ['terms', 'privacy', 'guidelines']) await r.press(r.i18n.t(`auth:welcome.${key}`));
    assert.deepEqual(r.calls.filter(x => x[0] === 'openURL').map(x => x[1]), [
      'https://meepleboard.com/terms', 'https://meepleboard.com/privacy', 'https://meepleboard.com/guidelines',
    ]);
    assert.equal(r.images[0].accessibilityLabel, 'MeepleBoard');
  }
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
  const r = await render('signin', { states: { ...signInStates, 1: ' Example1! ' }, services: { login: { success: true } } });
  await r.press('Entrar');
  assert.deepEqual(r.calls.find(x => x[0] === 'login'), ['login', { email: 'test@example.org', password: ' Example1! ' }, true]);
  assert.deepEqual(r.routes, [['replace', '/dashboard']]);
  assert.equal(r.inputs[0].keyboardType, 'email-address'); assert.equal(r.inputs[1].autoComplete, 'password');
});
test('Sign-in validation rejects blank fields and invalid emails without requests', async () => {
  for (const states of [{}, { 0: 'invalid', 1: password }]) {
    const r = await render('signin', { states }); await r.press('Entrar');
    assert.ok(r.updates.some(x => x[0] === 4 && x[1])); assert.ok(!r.calls.some(x => x[0] === 'login'));
  }
});
test('Sign-in retains failure classification, back navigation, recovery and password visibility', async () => {
  const r = await render('signin', { states: signInStates, services: { login: { success: false, message: 'Email not confirmed' } } });
  await r.press('Entrar'); assert.ok(r.updates.some(x => x[0] === 5 && x[1] === true));
  await r.press('Mostrar palavra-passe'); assert.deepEqual(r.updates.at(-1), [8, true]);
  await r.press('Esqueceste-te da palavra-passe?'); await r.press('Cancelar');
  assert.deepEqual(r.routes, ['/forgot-password', 'back']);
  const shown = await render('signin', { states: { ...signInStates, 8: true } });
  assert.equal(shown.inputs[1].secureTextEntry, false);
});
test('Busy sign-in and cooldown prevent presses and expose the existing message', async () => {
  const r = await render('signin', { states: { 3: true, 4: 'Mensagem real', 5: true, 7: 30 } });
  assert.match(r.html, /Mensagem real/); assert.match(r.html, /30 s/);
  await assert.rejects(r.press('Entrar'), /Disabled button/);
  await assert.rejects(r.press('Voltar a enviar email de confirmação'), /Disabled button/);
  assert.equal(r.controls.find(x => x.accessibilityLabel === 'Entrar').accessibilityState.busy, true);
});
test('Resend keeps the existing email and the 60 s cooldown', async () => {
  const r = await render('signin', { states: { 0: ' TEST@example.org ', 5: true }, captureEffects: true, services: { resendConfirmationEmail: { success: true } } });
  const cleanup = await flushEffects(r);
  try {
    await r.press('Voltar a enviar email de confirmação');
    assert.deepEqual(r.calls.find(x => x[0] === 'resendConfirmationEmail'), ['resendConfirmationEmail', 'test@example.org']);
    assert.ok(r.updates.some(x => x[0] === 7 && x[1] === 60));
  } finally { cleanup(); }
});
test('A03: the daily limit is the server\'s: its too_many_requests answer is shown, with no local counter', async () => {
  const limited = { success: false, code: 'too_many_requests', message: 'Já fizeste vários pedidos para este email.' };
  const r = await render('signin', { states: { 0: 'test@example.org', 5: true }, services: { resendConfirmationEmail: limited } });
  await r.press('Voltar a enviar email de confirmação');
  assert.ok(r.calls.some(x => x[0] === 'resendConfirmationEmail'), 'always asks the server');
  assert.equal(r.calls.find(x => x[0] === 'toast')[1].text2, limited.message);
});
test('A04: every unconfirmed-email answer offers the resend again', async () => {
  const r = await render('signin', { states: signInStates, services: { login: { success: false, message: 'Email not confirmed' } } });
  await r.press('Entrar'); await r.press('Entrar');
  assert.equal(r.updates.filter(x => x[0] === 5 && x[1] === true).length, 2);
});
test('Sign-in hardware back retains contextual return and listener cleanup', async () => {
  const r = await render('signin', { captureEffects: true });
  const cleanup = await flushEffects(r);
  assert.equal(r.calls.find(x => x[0] === 'backHandler')[2](), true);
  assert.deepEqual(r.routes, ['back']); cleanup();
  assert.ok(r.calls.some(x => x[0] === 'removeBackHandler'));
});
test('Registration keeps its existing payload, consent and sign-in destination', async () => {
  const r = await render('signup', { states: signUpStates, services: { register: { success: true } } });
  await r.press('Criar conta');
  assert.deepEqual(r.calls.find(x => x[0] === 'register'), ['register', { username: 'Player', email: 'test@example.org', password, isMobile: true }]);
  assert.deepEqual(r.routes, [['replace', '/signin']]);
  assert.equal(r.switches[0].value, true); assert.equal(r.inputs[2].autoComplete, 'new-password');
  assert.doesNotMatch(r.html, /Google|Apple|Ou cria conta com/);
});
test('C12/D8: registration sends the exact current versions accepted; none published sends nothing', async () => {
  const docs = [{ id: 'terms-2', kind: 'Terms', version: '2', title: 'Termos', url: 'https://example.invalid/t', requiresAcceptance: true }, { id: 'privacy-1', kind: 'Privacy', version: '1', title: 'Privacidade', url: 'https://example.invalid/p', requiresAcceptance: false }];
  const r = await render('signup', { states: { ...signUpStates, 6: docs }, services: { register: { success: true } } });
  await r.press('Criar conta');
  assert.deepEqual(r.calls.find(x => x[0] === 'register')[1].acceptedLegalDocumentIds, ['terms-2'], 'only what requires acceptance');
});
test('Registration retains all existing validations without API writes', async () => {
  for (const patch of [{ 0: '' }, { 1: 'invalid' }, { 2: 'weak', 3: 'weak' }, { 3: 'Different1!' }, { 4: false }]) {
    const r = await render('signup', { states: { ...signUpStates, ...patch } }); await r.press('Criar conta');
    assert.ok(r.calls.some(x => x[0] === 'toast' && x[1].type === 'error'));
    assert.ok(!r.calls.some(x => x[0] === 'register'));
  }
});
test('Registration retains both visibility toggles, consent editing and back action', async () => {
  const r = await render('signup');
  await r.press('Mostrar palavra-passe'); await r.press('Mostrar confirmação da palavra-passe');
  assert.deepEqual(r.updates.slice(-2), [[7, true], [8, true]]);
  r.switches[0].onValueChange(true); assert.deepEqual(r.updates.at(-1), [4, true]);
  await r.press('Voltar'); assert.deepEqual(r.routes, ['back']);
});
test('Recovery retains email validation, normalization, failure message and success navigation', async () => {
  for (const value of ['', 'invalid']) {
    const r = await render('forgot-password', { states: { 0: value } });
    await r.press('Enviar ligação para recuperar a palavra-passe');
    assert.ok(!r.calls.some(x => x[0] === 'forgotPassword'));
  }
  const r = await render('forgot-password', { states: { 0: ' TEST@example.org ' }, services: { forgotPassword: { success: true } } });
  await r.press('Enviar ligação para recuperar a palavra-passe');
  assert.deepEqual(r.calls.find(x => x[0] === 'forgotPassword'), ['forgotPassword', 'test@example.org']);
  assert.deepEqual(r.routes, [['replace', '/signin']]);
  // A refusal (here the request limit) shows the service's translated text; nothing says whether the account exists.
  const failed = await render('forgot-password', { states: { 0: 'test@example.org' }, services: { forgotPassword: { success: false, code: 'too_many_requests', message: 'Já fizeste vários pedidos para este email.' } } });
  await failed.press('Enviar ligação para recuperar a palavra-passe');
  const toast = failed.calls.find(x => x[0] === 'toast')[1];
  assert.equal(toast.text1, 'Não foi possível enviar');
  assert.equal(toast.text2, 'Já fizeste vários pedidos para este email.');
  assert.deepEqual(failed.routes, []);
});
test('Reset retains first array params and token handling, sends the password as typed (A01) and goes to sign in', async () => {
  const r = await render('reset-password', { params: { token: [linkParams.token, 'unused'], email: [linkParams.email, 'unused'] },
    states: { 0: ' Example1! ', 1: ' Example1! ' }, services: { resetPassword: { success: true }, takeDeletionResume: false, getAccessToken: 'token' } });
  await r.press('Submeter nova palavra-passe');
  assert.deepEqual(r.calls.find(x => x[0] === 'resetPassword'), ['resetPassword', {
    email: 'test@example.org', token: 'test+value', password: ' Example1! ', confirmPassword: ' Example1! ',
  }]);
  assert.deepEqual(r.routes, [['replace', '/signin']]);
});
test('Reset asked from «Eliminar conta» while signed in returns to that screen; otherwise to sign in', async () => {
  const resume = async (takeDeletionResume, getAccessToken) => {
    const r = await render('reset-password', { params: linkParams, states: { 0: password, 1: password }, services: { resetPassword: { success: true }, takeDeletionResume, getAccessToken } });
    await r.press('Submeter nova palavra-passe'); return r.routes;
  };
  assert.deepEqual(await resume(true, 'token'), [['replace', '/settings/delete-account']]);
  assert.deepEqual(await resume(true, null), [['replace', '/signin']], 'signed out: sign in as usual');
});
test('Reset keeps missing, mismatch and strength validation and expired-link recovery', async () => {
  for (const states of [{}, { 0: password, 1: 'Different1!' }, { 0: 'weak', 1: 'weak' }]) {
    const r = await render('reset-password', { params: linkParams, states }); await r.press('Submeter nova palavra-passe');
    assert.ok(!r.calls.some(x => x[0] === 'resetPassword')); assert.ok(r.calls.some(x => x[0] === 'toast'));
  }
  const r = await render('reset-password', { params: linkParams, states: resetStates, services: { resetPassword: { success: false, message: 'invalid token' } } });
  await r.press('Submeter nova palavra-passe'); assert.deepEqual(r.routes, [['replace', '/forgot-password']]);
});
test('Reset missing link redirects through the existing effect; password visibility remains independent', async () => {
  const r = await render('reset-password', { params: {}, captureEffects: true }); await flushEffects(r);
  assert.deepEqual(r.routes, [['replace', '/forgot-password']]);
  await r.press('Mostrar palavra-passe'); await r.press('Mostrar confirmação da palavra-passe');
  assert.deepEqual(r.updates.slice(-2), [[3, true], [4, true]]);
});
test('Confirmation keeps email/token normalization and response handling', async () => {
  const r = await render('confirm-email', { params: linkParams, captureEffects: true, services: { confirmEmail: { success: true } } });
  await flushEffects(r);
  assert.deepEqual(r.calls.find(x => x[0] === 'confirmEmail'), ['confirmEmail', 'test+value', 'test@example.org']);
  assert.ok(r.updates.some(x => x[0] === 1 && x[1] === true));
  const missing = await render('confirm-email', { params: {}, captureEffects: true }); await flushEffects(missing);
  assert.ok(!missing.calls.some(x => x[0] === 'confirmEmail'));
  assert.ok(missing.updates.some(x => x[0] === 1 && x[1] === false));
});
test('Confirmation success and failure keep their destinations and truthful button labels', async () => {
  const success = await render('confirm-email', { states: { 0: false, 1: true, 2: 'Email confirmado' } });
  await success.press('Entrar agora'); assert.deepEqual(success.routes, [['replace', '/(auth)/signin']]);
  const failed = await render('confirm-email', { language: 'en', states: { 0: false, 1: false, 2: 'Server response' } });
  assert.match(failed.html, /Server response/); await failed.press('Back to welcome');
  assert.deepEqual(failed.routes, [['replace', '/welcome']]);
});
test('Registration, recovery and reset prevent duplicate button presses while busy', async () => {
  for (const [name, states, label] of [
    ['signup', { 5: true }, 'Criar conta'],
    ['forgot-password', { 1: true }, 'Enviar ligação para recuperar a palavra-passe'],
    ['reset-password', { 2: true }, 'Submeter nova palavra-passe'],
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
  for (const options of [{ states: { 0: true } }, { height: 568, width: 320 }, { fontScale: 2 }]) {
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
  listeners[0][2](); assert.deepEqual(view.updates.at(-1), [0, true]);
  listeners[2][2](); assert.deepEqual(view.updates.at(-1), [0, false]);
  cleanup(); assert.equal(view.calls.filter(c => c[0] === 'removeKeyboardListener').length, 3);
});
test('Auth field keeps caller focus and blur handlers while updating its focus state', async () => {
  const events = [];
  const view = await renderNative('src/features/auth/components/AuthField.tsx', 'default', {
    label: 'Email', value: 'draft@example.org', keyboardType: 'email-address', onFocus: e => events.push(e), onBlur: e => events.push(e),
  }, { stateModules: ['src/ui/components.tsx'] });
  const event = { target: { measureLayout() {} } };
  view.inputs[0].onFocus(event); assert.deepEqual(view.updates.at(-1), [0, true]);
  view.inputs[0].onBlur(event); assert.deepEqual(view.updates.at(-1), [0, false]);
  assert.deepEqual(events, [event, event]); assert.equal(view.inputs[0].value, 'draft@example.org');
  assert.equal(view.inputs[0].accessibilityLabel, 'Email');
});
test('Authentication palette meets normal text and control contrast on its actual surfaces', async () => {
  const view = await renderNative('src/features/auth/components/AuthLayout.tsx', 'default', { title: 'Title' });
  const c = view.load('src/features/auth/styles/authTheme.ts').AUTH_COLORS;
  const luminance = hex => hex.match(/[0-9a-f]{2}/gi).map(v => parseInt(v,16)/255).map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4).reduce((sum,v,i) => sum+v*[.2126,.7152,.0722][i],0);
  const contrast = (a,b) => { const values=[luminance(a),luminance(b)].sort((x,y)=>y-x); return (values[0]+.05)/(values[1]+.05); };
  for (const surface of [c.background,c.hero,c.field,c.mint]) for (const ink of [c.text,c.muted,c.primary]) assert.ok(contrast(ink,surface)>=4.5, `${ink} on ${surface}`);
  assert.ok(contrast(c.onPrimary,c.primary)>=4.5); assert.ok(contrast(c.onPrimary,c.switchOff)>=4.5); assert.ok(contrast(c.border,c.field)>=3);
  assert.ok(contrast(c.error,c.errorSoft)>=4.5);
});

test('Back is truthful on empty forms and Cancel preserves the guard on changed forms in both languages', async () => {
  for (const language of ['pt', 'en']) for (const name of ['signin', 'signup', 'forgot-password', 'reset-password']) {
    const empty = await render(name, { language, params: linkParams });
    await empty.press(language === 'pt' ? 'Voltar' : 'Back');
    assert.deepEqual(empty.routes, ['back']);
    const dirty = await render(name, { language, params: linkParams, states: { 0: 'draft' } });
    await dirty.press(language === 'pt' ? 'Cancelar' : 'Cancel');
    assert.ok(dirty.guards.some(guard => guard.enabled));
  }
});
test('Sign-in offers registration without submitting or discarding the existing draft, and blocks it while busy', async () => {
  for (const language of ['pt', 'en']) {
    const r = await render('signin', { language, states: signInStates });
    assert.match(r.html, language === 'pt' ? /Ainda não tens conta/ : /Don.t have an account yet/);
    await r.press(r.i18n.t('auth:signIn.createAccount'));
    assert.deepEqual(r.routes, []);
    const prompt = r.calls.find(c => c[0] === 'alert');
    prompt[3].find(button => button.style === 'cancel').onPress();
    assert.deepEqual(r.routes, []);
    await r.press(r.i18n.t('auth:signIn.createAccount'));
    r.calls.filter(c => c[0] === 'alert').at(-1)[3].find(button => button.style === 'destructive').onPress();
    assert.deepEqual(r.routes, ['/signup']); assert.ok(!r.calls.some(c => c[0] === 'login'));
    const empty = await render('signin', { language });
    await empty.press(empty.i18n.t('auth:signIn.createAccount')); assert.deepEqual(empty.routes, ['/signup']);
    assert.equal(r.inputs[0].value, signInStates[0]); assert.equal(r.inputs[1].value, password);
    assert.ok(r.guards.some(g => g.enabled));
  }
  const busy = await render('signin', { states: { 3: true } });
  await assert.rejects(busy.press('Criar conta'), /Disabled button/);
});
test('Native switches expose checked state and an explicit iOS off track with contrasting thumbs', async () => {
  for (const name of ['signin', 'signup']) for (const value of [false, true]) {
    const states = name === 'signin' ? { 2: value } : { 4: value };
    const r = await render(name, { states }); const control = r.switches[0];
    assert.equal(control.value, value); assert.equal(control.accessibilityState.checked, value);
    assert.equal(control.ios_backgroundColor, control.trackColor.false);
    assert.notEqual(control.trackColor.false, control.trackColor.true);
    assert.equal(control.thumbColor, '#FFFFFF');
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
  for (const file of ['src/features/dashboard/screens/DashboardScreen.tsx', 'src/features/games/catalog/components/GameSelector.tsx']) assert.match(fs.readFileSync(file,'utf8'), /ghost.json/);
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
  const typing = await renderNative(source, 'default', { title: 'Entrar', children: 'FIELDS', onBack() {} }, { states: { 0: true } });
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
