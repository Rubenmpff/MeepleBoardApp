// Build documentation previews using existing app components. Never changes src or calls an API.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),cp=require('node:child_process');
const app=path.resolve(__dirname,'../../..'),here=path.join(app,'tools/visual-preview');
const out=path.join(here,'out/rankings-proposta');fs.mkdirSync(out,{recursive:true});
let src=fs.readFileSync(path.join(here,'bundle.cjs'),'utf8');
src=src.replace("const out = path.join(here, 'out');",`const out=${JSON.stringify(out)};`);
src=src.replace("const entry = path.join(here, 'app.tsx');",`const entry=${JSON.stringify(path.join(__dirname,'preview.tsx'))};`);
src=src.replace('routeTable();','');
src=src.replace("const appOverrides = {", "const appOverrides = { 'src/services/api.ts': '../../docs/mockups/rankings-amigos/offline.ts',");
src=src.replace("src = fs.readFileSync(file, 'utf8');",`src = fs.readFileSync(file, 'utf8');
 if(file.endsWith('/GameDetailsScreen.tsx')){
  src=src.replace('Button, Glyph, Section, Segmented','Button, Glyph, Section, Segmented, Card, Row');
  src=src.replace('    <GameDurationsSection', '    <Card><Row first title="Rankings entre amigos" onPress={() => {}} /></Card>\\n\\n    <GameDurationsSection');
 }`);
vm.runInNewContext(src,{require,__dirname:here,console,process,Buffer},{filename:path.join(here,'proposal-bundle.cjs')});
// Network blocked before any React module loads. No session.js, accounts, JWT or HTTP.
let html=fs.readFileSync(path.join(here,'harness.html'),'utf8').replace(/url\(\.\.\/\.\.\/node_modules\//g,'url(../../../../node_modules/');
html=html.replace('<script src="out/session.js"></script>','<script>window.fetch=()=>Promise.reject(new Error("Maqueta sem rede"));window.XMLHttpRequest=function(){throw new Error("Maqueta sem rede")};window.__session={};</script>');
html=html.replace('window.__ready=true;};','};');
html=html.replace('src="out/bundle.js"','src="bundle.js"');
const page=path.join(out,'preview.html');fs.writeFileSync(page,html);
const scenes=[
 {file:'phone-0.png',id:'jogo',label:'Página real do jogo · topo'},
 {file:'jogo-entrada.png',id:'jogo',entry:true,label:'Página real do jogo · acesso após A tua experiência'},
 {file:'phone-1.png',id:'desligado',label:'Adesão desligada'},
 {file:'phone-2.png',id:'visibilidade',label:'Visibilidade'},
 {file:'phone-3.png',id:'partidas',label:'Mais partidas'},
 {file:'phone-4.png',id:'vitorias',label:'Mais vitórias · empate'},
 {file:'phone-5.png',id:'vazio',label:'Sem amigos elegíveis'},
 {file:'phone-6.png',id:'confirmar',label:'Confirmar que joguei / o meu resultado'},
 {file:'phone-7.png',id:'contestado',label:'Resultado por resolver'},
 {file:'phone-8.png',id:'historico',label:'Histórico em lote'},
 {file:'texto-ampliado.png',id:'texto-grande',fontScale:1.35,label:'Texto ampliado · nomes completos'},
 {file:'texto-ampliado-continuacao.png',id:'texto-grande',fontScale:1.35,scroll:310,label:'Texto ampliado · continuação da mesma lista'},
];
fs.writeFileSync(path.join(__dirname,'phones.json'),JSON.stringify(scenes,null,2)+'\n');
if(process.argv.includes('--build-only'))process.exit(0);
for(const scene of scenes){const output=path.join(__dirname,scene.file);cp.execFileSync(path.join(here,'out/bin/shot'),[page,JSON.stringify(scene),output],{stdio:'inherit'});const report=JSON.parse(fs.readFileSync(output+'.json','utf8'));if(report.e||report.m?.error)throw new Error(JSON.stringify(report));fs.unlinkSync(output+'.json');}
const css='body{margin:0;background:#F6F2FA;color:#30283D;font:15px/1.5 -apple-system,BlinkMacSystemFont,sans-serif}main{max-width:1400px;margin:auto;padding:24px}.grid{display:flex;flex-wrap:wrap;gap:24px}figure{width:402px;margin:0 0 24px}img{width:402px;height:874px;display:block;box-shadow:0 4px 18px #30283d18}figcaption{padding:12px 0}a{color:#27594B}';
fs.writeFileSync(path.join(__dirname,'proposta.html'),'<!doctype html><html lang="pt-PT"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rankings entre amigos — proposta simplificada</title><style>'+css+'</style><main><h1>Rankings entre amigos por jogo</h1><p>Proposta sem implementação · componentes atuais da app · iPhone 402 × 874 pontos · dados fictícios locais, sem API ou contas. Texto ampliado a 1,35× é uma simulação WebKit, sem validação nativa.</p><div class="grid">'+scenes.map(s=>`<figure><img src="${s.file}" alt="${s.label}"><figcaption><b>${s.label}</b></figcaption></figure>`).join('')+'</div></main></html>');
console.log('Capturas da proposta geradas: '+scenes.length);
