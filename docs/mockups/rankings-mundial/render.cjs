// Build documentation previews using existing app components. Never changes src or calls an API.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),cp=require('node:child_process');
const app=path.resolve(__dirname,'../../..'),here=path.join(app,'tools/visual-preview');
const out=path.join(here,'out/rankings-mundial-proposta');fs.mkdirSync(out,{recursive:true});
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
const scenes=[{file:'amigos.png',id:'amigos',label:'Amigos · âmbito preservado'},{file:'mundial.png',id:'mundial',label:'Mundial · vitórias e empate'},{file:'bloqueios.png',id:'bloqueios',label:'Mundial · pessoas ocultas sem renumerar'},{file:'privado.png',id:'privado',label:'Só eu · resumo separado sem posição'},{file:'publico.png',id:'visibilidade',label:'Adesão pública explícita · antes de guardar'},{file:'texto-ampliado.png',id:'texto-grande',fontScale:1.35,label:'Mundial · texto ampliado'}];
fs.writeFileSync(path.join(__dirname,'phones.json'),JSON.stringify(scenes,null,2)+'\n');
if(process.argv.includes('--build-only'))process.exit(0);
for(const scene of scenes){const output=path.join(__dirname,scene.file);cp.execFileSync(path.join(here,'out/bin/shot'),[page,JSON.stringify(scene),output],{stdio:'inherit'});const report=JSON.parse(fs.readFileSync(output+'.json','utf8'));if(report.e||report.m?.error)throw new Error(JSON.stringify(report));fs.unlinkSync(output+'.json');}
const css='body{margin:0;background:#F6F2FA;color:#30283D;font:15px/1.5 -apple-system,BlinkMacSystemFont,sans-serif}main{max-width:1400px;margin:auto;padding:24px}.grid{display:flex;flex-wrap:wrap;gap:24px}figure{width:402px;margin:0 0 24px}img{width:402px;height:874px;display:block;box-shadow:0 4px 18px #30283d18}figcaption{padding:12px 0}a{color:#27594B}';
fs.writeFileSync(path.join(__dirname,'proposta.html'),'<!doctype html><html lang="pt-PT"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rankings — extensão Mundial</title><style>'+css+'</style><main><h1>Amigos e Mundial — proposta para avaliação</h1><p>Proposta sem implementação · componentes atuais da app · iPhone 402 × 874 pontos · dados fictícios locais, sem API ou contas. Texto ampliado a 1,35× é uma simulação WebKit, sem validação nativa.</p><div class="grid">'+scenes.map(s=>`<figure><img src="${s.file}" alt="${s.label}"><figcaption><b>${s.label}</b></figcaption></figure>`).join('')+'</div></main></html>');
console.log('Capturas da proposta geradas: '+scenes.length);
