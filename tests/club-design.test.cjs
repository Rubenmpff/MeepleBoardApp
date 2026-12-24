const {test}=require('node:test');
const assert=require('node:assert/strict');
const {renderNative}=require('./helpers/renderNative.cjs');
test('Game covers preserve proportions and render a neutral fallback for missing or failed images',async()=>{
 const source='src/ui/GameCover.tsx';
 const loaded=await renderNative(source,'default',{uri:'https://example.invalid/test-cover.png'});
 assert.equal(loaded.images[0].resizeMode,'contain');loaded.images[0].onError();assert.deepEqual(loaded.updates.at(-1),['failed',true]);
 const failed=await renderNative(source,'default',{uri:'https://example.invalid/test-cover.png'},{states:{failed:true}});
 assert.equal(failed.images.length,0);
 const missing=await renderNative(source,'default',{});assert.equal(missing.images.length,0);
});
