const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm');
const {renderNative}=require('./helpers/renderNative.cjs');
const screen='src/features/games/friend-rankings/screens.tsx';
const moduleModel={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/games/friend-rankings/model.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module:moduleModel,exports:moduleModel.exports});const model=moduleModel.exports;
const review=(patch={})=>({matchId:'m',gameId:'g',gameName:'Um Jogo Muito Comprido — A Expedição dos Amigos',matchDate:'2026-10-18T19:00:00Z',gameMode:'COMPETITIVE',ownOutcome:'Win',result:'Win',sharedVictoryAllowed:false,players:[{userId:'me',name:'Tu',outcome:'Win'},{userId:'friend',name:'Maria Leonor de Albuquerque e Vasconcelos',outcome:'Loss'}],participationRevision:4,resultRevision:9,participationConfirmed:false,resultConfirmed:false,contested:false,contests:[],canCorrect:false,...patch});
const flush=async()=>{await new Promise(setImmediate);await new Promise(setImmediate)};
function render(name,states={},options={}){return renderNative(screen,name,{}, {states:{available:true,...states},params:{id:'g',name:'Wingspan'},...options})}
test('result confirmation needs explicit result and own participation; contests are never a timeout bypass',()=>{
 assert.equal(model.canConfirmResult(review(),false),false);assert.equal(model.canConfirmResult(review(),true),true);
 for(const patch of [{ownOutcome:'Undefined'},{contested:true}])assert.equal(model.canConfirmResult(review(patch),true),false);
 assert.equal(model.canConfirmResult(review({participationConfirmed:true}),false),true);
});
test('confirmation payload carries only exact reviewed revisions and explicit choices; counts separate cooperative/solo from competitive wins',()=>{
 const choices=[{review:review(),participation:true,result:true},{review:review({matchId:'solo',gameMode:'SOLO'}),participation:true,result:true},{review:review({matchId:'coop',gameMode:'COOPERATIVE'}),participation:true,result:true},{review:review({matchId:'draw',ownOutcome:'Draw'}),participation:true,result:true},{review:review({matchId:'unknown',ownOutcome:'Undefined'}),participation:true,result:false}];
 assert.equal(JSON.stringify(model.selectedCounts(choices)),JSON.stringify({participations:5,results:4,wins:1}));
 const payload=model.confirmation(choices[0]);assert.deepEqual(Object.keys(payload).sort(),['matchId','participationRevision','resultRevision','confirmParticipation','confirmResult'].sort());assert.equal(payload.resultRevision,9);assert.equal(payload.participationRevision,4);assert.doesNotMatch(JSON.stringify(payload),/players|name|notes|rating|photo/);
});
test('The gate hides the feature without fetching ranking data (no technical wording)',async()=>{
 const v=await render('FriendRankingsScreen',{available:false});assert.match(v.html,/ainda não estão disponíveis/);assert.doesNotMatch(v.html,/DeviceTests/);assert.equal(v.calls.some(c=>c[0]==='ranking'),false);
});
test('Off shows opt-in and never renders totals; cancellation never saves a visibility choice',async()=>{
 const data={visibility:'Off',items:[],myRow:null,total:0,empty:true};const v=await render('FriendRankingsScreen',{data:data,loading:false});assert.match(v.html,/rankings estão desligados/);assert.doesNotMatch(v.html,/4 pessoas/);await v.press('Escolher visibilidade');assert.equal(v.calls.some(c=>c[0]==='savePreference'),false);assert.ok(v.routes.some(r=>r.pathname==='/games/friend-rankings/visibility'));
});
test('Friends scope is concrete and visible before Save: all games, private matches, accepted friends, no publication',async()=>{
 const v=await render('FriendRankingsVisibilityScreen',{draft:'Friends',loading:false},{services:{savePreference:null}});assert.match(v.html,/todos os jogos/);assert.match(v.html,/partidas privadas/);assert.match(v.html,/Não abres os detalhes/);assert.match(v.html,/notas ou fotografias/);
 await Promise.all([v.press('Guardar'),v.press('Guardar')]);await flush();assert.deepEqual(v.calls.filter(c=>c[0]==='savePreference'),[['savePreference','Friends']]);assert.ok(v.updates.some(([i,value])=>i==='saved'&&value===true));
 const completed=await render('FriendRankingsVisibilityScreen',{draft:'Friends',loading:false,saved:true},{captureEffects:true});await completed.effects.at(-1)();assert.ok(completed.routes.includes('back'));
});
test('failed visibility write retains the draft and never navigates back',async()=>{
 const v=await render('FriendRankingsVisibilityScreen',{draft:'Private',loading:false},{services:{savePreference:new Error('offline')}});await v.press('Guardar');await flush();assert.equal(v.routes.includes('back'),false);assert.ok(v.updates.some(([index,value])=>index==='error'&&value===true));
});
test('server ranks and shared positions are retained; own line remains available outside the loaded page',async()=>{
 const own={userId:'me',name:'Tu',position:2,matches:12,results:10,wins:5,isMe:true};
 const data={visibility:'Private',items:[{...own,userId:'f',name:'Maria Leonor de Albuquerque e Vasconcelos',isMe:false}],myRow:own,total:5,empty:false,start:null,endExclusive:'2026-10-19T12:00:00Z'};
 const v=await render('FriendRankingsScreen',{metric:'wins',data:data,loading:false},{fontScale:1.35});assert.match(v.html,/Maria Leonor de Albuquerque e Vasconcelos/);assert.match(v.html,/A tua posição/);assert.match(v.html,/5 vitórias/);assert.match(v.html,/12 partidas/);assert.match(v.html,/10 com resultado/);
});
test('confirmation shows game/date/mode/players and own result but starts with no new choices',async()=>{
 const v=await render('FriendRankingsMatchScreen',{data:review(),loading:false});assert.match(v.html,/A Expedição dos Amigos/);assert.match(v.html,/Competitivo/);assert.match(v.html,/Maria Leonor/);assert.match(v.html,/O meu resultado: Vitória/);assert.match(v.html,/Não publica avaliações/);assert.ok(v.controls.find(c=>c.accessibilityLabel==='Confirmar').disabled);
 await v.press('Confirmar que joguei');assert.ok(v.updates.some(([i,value])=>i==='play'&&value===true));assert.equal(v.calls.some(c=>c[0]==='confirm'),false);
});
test('unknown result only allows participation; contested result stays disabled while participation is allowed',async()=>{
 for(const patch of [{ownOutcome:'Undefined'},{contested:true}]){const v=await render('FriendRankingsMatchScreen',{data:review(patch),loading:false,play:true});assert.ok(!v.controls.some(c=>c.accessibilityLabel==='Confirmar o meu resultado'));const button=v.controls.find(c=>c.accessibilityLabel==='Confirmar');assert.equal(button.disabled,false)}
});
test('explicit confirmation is submitted once with the data that was reviewed',async()=>{
 const r=review();const v=await render('FriendRankingsMatchScreen',{data:r,loading:false,play:true,result:true},{services:{confirm:null,review:r}});await Promise.all([v.press('Confirmar'),v.press('Confirmar')]);await flush();const calls=v.calls.filter(c=>c[0]==='confirm');assert.equal(calls.length,1);assert.equal(calls[0][1][0].review.resultRevision,9);assert.equal(calls[0][1][0].participation,true);assert.equal(calls[0][1][0].result,true);
});
test('history page starts unselected; explicit page selection includes only visible matches and leaves unknown/contested results unconfirmed',async()=>{
 const page=[review(),review({matchId:'unknown',ownOutcome:'Undefined'}),review({matchId:'dispute',contested:true})];const v=await render('FriendRankingsHistoryScreen',{page:page,total:100,loading:false});assert.ok(v.controls.find(c=>c.accessibilityLabel==='Rever 0 selecionadas').disabled);
 await v.press('Selecionar as 3 desta página');const selected=v.updates.filter(([i])=>i==='selected').at(-1)[1];assert.deepEqual(Object.keys(selected),['m','unknown','dispute']);assert.equal(selected.m.result,true);assert.equal(selected.unknown.result,false);assert.equal(selected.dispute.result,false);
});
test('batch review shows each selected concrete result and summary before it can write',async()=>{
 const selected={m:{review:review(),participation:true,result:true},unknown:{review:review({matchId:'unknown',ownOutcome:'Undefined'}),participation:true,result:false}};
 const v=await render('FriendRankingsHistoryScreen',{selected:selected,reviewing:true,loading:false},{services:{confirm:null,history:{items:[],total:0}}});assert.match(v.html,/Resultado não definido/);assert.match(v.html,/2 participações · 1 resultado · 1 vitória competitiva/);assert.match(v.html,/Se alguma partida mudou/);
 await v.press('Confirmar estas 2 partidas');await flush();assert.equal(v.calls.filter(c=>c[0]==='confirm').length,1);
});
test('a 409 batch conflict preserves untouched selections, returns to selection and requires a fresh review',async()=>{
 const stale=new Error('changed');stale.response={status:409,data:{affected:['m']}};
 const selected={m:{review:review(),participation:true,result:true},valid:{review:review({matchId:'valid'}),participation:true,result:true}};
 const v=await render('FriendRankingsHistoryScreen',{selected:selected,reviewing:true,loading:false},{services:{confirm:stale,history:{items:[],total:0}}});await v.press('Confirmar estas 2 partidas');await flush();assert.ok(v.updates.some(([i,value])=>i==='error'&&String(value).includes('Nenhuma confirmação')));assert.ok(v.updates.some(([i,value])=>i==='reviewing'&&value===false));assert.deepEqual(Object.keys(v.updates.filter(([i])=>i==='selected').at(-1)[1]),['valid']);assert.equal(v.calls.filter(c=>c[0]==='confirm').length,1);
});
test('English retains distinct participation/result controls and visibility scope; both locale key sets match',async()=>{
 const pt=JSON.parse(fs.readFileSync('src/i18n/locales/pt/friendRankings.json'));const en=JSON.parse(fs.readFileSync('src/i18n/locales/en/friendRankings.json'));assert.deepEqual(Object.keys(pt).sort(),Object.keys(en).sort());
 const v=await render('FriendRankingsMatchScreen',{data:review(),loading:false},{language:'en'});assert.match(v.html,/Confirm I played/);assert.match(v.html,/Confirm my result/);assert.match(v.html,/Does not publish ratings/);
});

test('a failed preference read cannot overwrite visibility with the initial Off draft',async()=>{
 const v=await render('FriendRankingsVisibilityScreen',{loading:false,loadFailed:true});assert.match(v.html,/Não foi possível carregar/);assert.equal(v.controls.some(c=>c.accessibilityLabel==='Guardar'),false);
});
test('legacy correction requires an explicit mode; no winner or mode is inferred from old records',async()=>{
 const r=review({gameMode:null,result:'Undefined',ownOutcome:'Undefined',canCorrect:true});
 const v=await render('FriendRankingsMatchScreen',{data:r,loading:false,correction:true,newMode:''});assert.ok(v.controls.some(c=>c.accessibilityLabel==='Corrigir resultado'));assert.ok(v.controls.some(c=>c.accessibilityLabel==='Competitivo'));assert.ok(v.controls.find(c=>c.accessibilityLabel==='Guardar correção').disabled);
});

test('a stale individual correction closes its draft and reloads the concrete current data before retry',async()=>{
 const stale=new Error('changed');stale.response={status:409,data:{message:'A partida mudou.'}};
 const r=review({canCorrect:true});const v=await render('FriendRankingsMatchScreen',{data:r,loading:false,play:true,result:true,correction:true,newMode:'COMPETITIVE'},{services:{confirm:stale,review:review({resultRevision:10})}});
 await v.press('Confirmar');await flush();assert.ok(v.updates.some(([i,value])=>i==='correction'&&value===false));assert.ok(v.updates.some(([i,value])=>i==='data'&&value?.resultRevision===10));assert.equal(v.calls.filter(c=>c[0]==='confirm').length,1);
});
test('Public opt-in explains concrete all-game and profile scope before its explicit Save, without auto-saving',async()=>{
 const v=await render('FriendRankingsVisibilityScreen',{draft:'Public',loading:false},{services:{savePreference:null}});
 assert.match(v.html,/TODOS os jogos/);assert.match(v.html,/partidas privadas/);assert.match(v.html,/nome de apresentação/);assert.match(v.html,/desconhecidos/);assert.match(v.html,/Não publicas a imagem de perfil/);assert.match(v.html,/inferir atividade/);
 assert.equal(v.calls.some(c=>c[0]==='savePreference'),false);await v.press('Guardar como Público');await flush();assert.deepEqual(v.calls.filter(c=>c[0]==='savePreference'),[['savePreference','Public']]);
});
test('World keeps server gaps and ties, never shows a global person count, and separates an unranked private summary',async()=>{
 const own={userId:'me',name:'Tu',position:null,matches:12,results:10,wins:5,isMe:true};
 const data={scope:'world',visibility:'Private',items:[{...own,userId:'f',name:'Maria Leonor de Albuquerque e Vasconcelos',isMe:false,position:3}],myRow:own,total:null,empty:false,nextCursor:'opaque',start:null,endExclusive:'2026-10-19T12:00:00Z'};
 const v=await render('FriendRankingsScreen',{metric:'wins',data:data,loading:false,scope:'world'},{fontScale:1.35});
 assert.match(v.html,/Só para ti · fora do Mundial/);assert.match(v.html,/Sem posição/);assert.match(v.html,/Posição mundial/);assert.match(v.html,/Maria Leonor de Albuquerque e Vasconcelos/);assert.doesNotMatch(v.html,/null pessoas|0 pessoas/);assert.match(v.html,/Totais declarados pelos utilizadores/);
});
test('scope starts at Friends, and changing scope does not save or upgrade visibility',async()=>{
 const own={userId:'me',name:'Tu',position:1,matches:12,results:10,wins:5,isMe:true};const data={visibility:'Friends',items:[own],myRow:own,total:1,empty:false,start:null,endExclusive:'2026-10-19T12:00:00Z'};
 const v=await render('FriendRankingsScreen',{data:data,loading:false});await v.press('Mundial');assert.ok(v.updates.some(([i,value])=>i==='scope'&&value==='world'));assert.equal(v.calls.some(c=>c[0]==='savePreference'),false);
});
test('service sends consent only for explicit Public saves and uses opaque world continuation instead of offsets',async()=>{
 const calls=[],mod={exports:{}};const api={get:async(path,options)=>{calls.push(['get',path,options]);return {data:{items:[]}}},put:async(path,body)=>calls.push(['put',path,body])};
 const js=ts.transpileModule(fs.readFileSync('src/features/games/friend-rankings/service.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 vm.runInNewContext(js,{module:mod,exports:mod.exports,URL,require:id=>id.includes('/services/api')?{__esModule:true,default:api}:model});
 await mod.exports.default.savePreference('Friends');await mod.exports.default.savePreference('Public');await mod.exports.default.ranking('g','wins','all','UTC',3,'world','opaque');
 assert.deepEqual(JSON.parse(JSON.stringify(calls[0][2])),{visibility:'Friends'});assert.deepEqual(JSON.parse(JSON.stringify(calls[1][2])),{visibility:'Public',consentVersion:'public-v1'});
 assert.equal(calls[2][2].params.offset,0);assert.equal(calls[2][2].params.cursor,'opaque');assert.equal(calls[2][2].params.scope,'world');
});
