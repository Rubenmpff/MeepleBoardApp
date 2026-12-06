const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const expo = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo;
const exists = file => fs.existsSync(path.join(root, file));
const pngSize = file => { const b = fs.readFileSync(path.join(root, file)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('App icon and splash use the MeepleBoard brand on iOS and Android, light and dark', () => {
  assert.equal(expo.name, 'MeepleBoard');
  const B = './assets/brand/meepleboard/';
  assert.deepEqual(expo.ios.icon, { light: B + 'icon-ios-light.png', dark: B + 'icon-ios-dark.png', tinted: B + 'icon-ios-tinted.png' });
  assert.deepEqual(expo.android.adaptiveIcon, { foregroundImage: B + 'android-foreground.png', monochromeImage: B + 'android-monochrome.png', backgroundColor: '#C8461A' });
  const splash = expo.plugins.find(p => Array.isArray(p) && p[0] === 'expo-splash-screen')[1];
  assert.equal(splash.backgroundColor, '#F3F3F0'); assert.equal(splash.dark.backgroundColor, '#111215');
  const notifications = expo.plugins.find(p => Array.isArray(p) && p[0] === 'expo-notifications')[1];
  const files = [expo.icon, ...Object.values(expo.ios.icon), expo.android.adaptiveIcon.foregroundImage, expo.android.adaptiveIcon.monochromeImage, splash.image, splash.dark.image, expo.web.favicon, notifications.icon];
  for (const file of files) assert.ok(exists(file), file);
  for (const file of [...Object.values(expo.ios.icon), expo.android.adaptiveIcon.foregroundImage, splash.image]) assert.deepEqual(pngSize(file), [1024, 1024], file);
  assert.deepEqual(pngSize(notifications.icon), [96, 96]);
});

test('The old mascot and Expo placeholders are gone; vectors, generator and font licence are kept', () => {
  for (const old of ['assets/MeepleBoardLogo.png', 'assets/images/icon.png', 'assets/images/adaptive-icon.png', 'assets/images/splash-icon.png', 'assets/images/favicon.png'])
    assert.ok(!exists(old), old);
  const sources = [];
  const walk = d => { for (const n of fs.readdirSync(d)) { const f = path.join(d, n); if (fs.statSync(f).isDirectory()) walk(f); else if (/\.tsx?$/.test(n)) sources.push(fs.readFileSync(f, 'utf8')); } };
  walk(path.join(root, 'src'));
  assert.ok(!sources.some(s => /MeepleBoardLogo|assets\/images\//.test(s)));
  for (const svg of ['symbol', 'logo-light', 'logo-dark', 'logo-stacked-light', 'logo-stacked-dark', 'wordmark-light', 'wordmark-dark'])
    assert.match(fs.readFileSync(path.join(root, `assets/brand/meepleboard/${svg}.svg`), 'utf8'), /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.ok(exists('tools/brand/generate.py'));
  assert.match(fs.readFileSync(path.join(root, 'tools/brand/fonts/OFL-BricolageGrotesque.txt'), 'utf8'), /SIL OPEN FONT LICENSE Version 1\.1/);
});
