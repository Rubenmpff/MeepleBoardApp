// Etapa 8, lotes 2 e 3: layout corrections checked in the source (the preview captures show them on screen).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('E8-05/E8-07/E8-08: header sides are symmetric and compact with large text; odd grid cards stay half width; carousel titles stay in the tile', () => {
  const read = file => fs.readFileSync(path.resolve(file), 'utf8');
  const header = read('src/ui/ScreenHeader.tsx');
  assert.match(header, /numberOfLines=\{1\} ellipsizeMode="tail"/);
  assert.match(header, /compact && mode === "back"/);
  assert.doesNotMatch(header, /sideLarge/);
  const library = read('src/features/library/screens/MyLibraryScreen.tsx');
  assert.match(library, /gridHalfStart: \{ flex: 0, width: "50%"/);
  const search = read('src/features/games/catalog/screens/GameSearchScreen.tsx');
  assert.match(search, /numberOfLines=\{2\}\s*ellipsizeMode="tail"/);
  assert.match(search, /width: "100%"/);
});
