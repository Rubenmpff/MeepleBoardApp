// The app's SHA-256 must give exactly the hash the API stores for refresh tokens (base64 of SHA-256 of the UTF-8 text).
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const ts = require('typescript');

const source = ts.transpileModule(fs.readFileSync('src/services/tokenHash.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const loaded = { exports: {} };
new Function('module', 'exports', source)(loaded, loaded.exports);

test('refreshTokenHash equals base64(SHA-256(UTF-8)) for edge lengths, accents and real-looking tokens', () => {
  for (const text of ['', 'abc', 'Teste-çãé 🎲', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), 'x'.repeat(1000), crypto.randomBytes(64).toString('base64')]) {
    assert.equal(loaded.exports.refreshTokenHash(text), crypto.createHash('sha256').update(text, 'utf8').digest('base64'));
  }
});
