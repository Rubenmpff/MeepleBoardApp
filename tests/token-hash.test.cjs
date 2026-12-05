// The app hashes refresh tokens with expo-crypto exactly as the API stores them: base64 of SHA-256 of the UTF-8 text.
// expo-crypto's documented contract (algorithm, text, encoding) is reproduced here with Node's crypto.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const filename = path.resolve('src/services/tokenHash.ts');
const loaded = new Module(filename);
const calls = [];
loaded.require = id => {
  if (id !== 'expo-crypto') throw new Error('Unexpected dependency: ' + id);
  return {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    CryptoEncoding: { BASE64: 'base64', HEX: 'hex' },
    digestStringAsync: async (algorithm, data, options) => {
      calls.push([algorithm, options]);
      return crypto.createHash(algorithm.replace('-', '').toLowerCase()).update(data, 'utf8').digest(options?.encoding ?? 'hex');
    },
  };
};
loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText, filename);

test('refreshTokenHash asks expo-crypto for SHA-256 in base64, the hash the API stores', async () => {
  for (const text of ['', 'abc', 'Teste-çãé 🎲', crypto.randomBytes(64).toString('base64')]) {
    assert.equal(await loaded.exports.refreshTokenHash(text), crypto.createHash('sha256').update(text, 'utf8').digest('base64'));
  }
  assert.ok(calls.every(([algorithm, options]) => algorithm === 'SHA-256' && options.encoding === 'base64'));
});
