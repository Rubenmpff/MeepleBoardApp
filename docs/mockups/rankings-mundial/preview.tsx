// Proposal only: real shared components with local display data and inert actions.
import * as React from 'react';
// @ts-expect-error Browser-only documentation renderer; react-dom has no declarations in the native app.
import {createRoot} from 'react-dom/client';
import {Provider} from 'react-redux';
import {View,Text,TouchableOpacity} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import ScreenHeader from '@/src/ui/ScreenHeader';
import ScreenScroll from '@/src/ui/Screen';
import PrimaryButton from '@/src/ui/PrimaryButton';
import {Card,Row,Section,Segmented,FilterChips,Glyph,Disclosure} from '@/src/ui/components';
import {colors,type,space,isLarge} from '@/src/ui/theme';
import GameDetailsScreen from '@/src/features/games/catalog/screens/GameDetailsScreen';
import '@/src/i18n';
import i18next from 'i18next';
import {store} from '@/src/store/store';
import {setUser} from '@/src/features/auth/store/authSlice';
const W=window as any;
const sc=JSON.parse(decodeURIComponent(location.hash.slice(1)||'{}'));
W.__fontScale=sc.fontScale||1;
W.__params={id:'proposal-game'};W.__pathname='/games/details/proposal-game';
W.__history=[{},{}];W.__navigate=()=>{};
store.dispatch(setUser({id:'proposal-me',userName:'Tu'}));
i18next.changeLanguage('pt');
const noop=()=>{};
const P=({children}:any)=><Text style={type.body}>{children}</Text>;
const C=({children}:any)=><Text style={type.caption}>{children}</Text>;
const pick=(title:string,on:boolean)=> <Row key={title} title={title} first end="check" selected={on} onPress={noop}/>;
const title=sc.id==='visibilidade'?'Visibilidade':'Rankings';
function Lists(){
 const friends=sc.id==='amigos', privateMe=sc.id==='privado', blocked=sc.id==='bloqueios';
 const wins=!friends&&sc.id!=='texto-grande', large=W.__fontScale>1.25;
 const names=privateMe?['Leonor','Miguel','Rita']:large?['Maria Leonor de Albuquerque e Vasconcelos','Francisco Miguel de Oliveira e Sá','Tu','Rita Alexandra de Mendonça e Costa']:['Leonor','Miguel','Tu','Rita'];
 const positions=privateMe?['1','2','3']:blocked?['1','3','3','5']:wins?['1','2','2','4']:['1','2','3','4'];
 const counts=privateMe?[8,5,0]:wins?[8,5,5,0]:[24,18,12,7];
 const details=privateMe?['20 partidas · 18 com resultado','15 partidas · 12 com resultado','6 partidas · 4 com resultado']:['20 partidas · 18 com resultado','15 partidas · 12 com resultado','12 partidas · 10 com resultado','6 partidas · 4 com resultado'];
 return <>
  <View style={{gap:space.sm}}><Text style={type.title}>Wingspan</Text><C>Totais declarados pelos utilizadores. Não medem habilidade. <Text style={{color:colors.primary}}>Como funciona</Text></C><Segmented items={[{key:'amigos',label:'Amigos'},{key:'mundial',label:'Mundial'}]} value={friends?'amigos':'mundial'} onChange={noop}/></View>
  <View style={{gap:space.sm}}><Segmented items={[{key:'partidas',label:'Mais partidas'},{key:'vitorias',label:'Mais vitórias'}]} value={wins?'vitorias':'partidas'} onChange={noop}/><FilterChips items={[{key:'30',label:'30 dias'},{key:'ano',label:'Este ano'},{key:'sempre',label:'Sempre'}]} value="ano" onChange={noop}/></View>
  <Section note={wins?'Só competitivo':'Todos os modos'} title={friends?'Entre amigos':'Posição mundial'}><Card>{names.map((name,i)=><View key={name} style={name==='Tu'?{backgroundColor:colors.primarySoft,borderRadius:12}:{}}><Row first={i===0} title={name} strongTitle={name==='Tu'} end="none" lead={<Text style={[type.head,{width:24,color:name==='Tu'?colors.primary:colors.friend,textAlign:'center'}]}>{positions[i]}</Text>} value={large?undefined:String(counts[i])} subtitle={large?`${counts[i]} partidas`:wins?details[i]:undefined}/></View>)}</Card></Section>
  {privateMe&&<Card padded><Text style={type.head}>Só para ti · fora do Mundial</Text><P>Tu · 5 vitórias</P><C>12 partidas competitivas · 10 com resultado</C><C>Sem posição mundial. A tua visibilidade é Só eu.</C></Card>}
  <Card><Row first title="Visibilidade" value={privateMe?'Só eu':'Público'} onPress={noop}/><Row title="Rever partidas antigas" onPress={noop}/></Card>
 </>;
}
function Content(){
 if(['amigos','mundial','bloqueios','privado','texto-grande'].includes(sc.id))return <Lists/>;
 if(sc.id==='desligado')return <><Text style={type.title}>Wingspan</Text><View style={{backgroundColor:colors.hero,borderRadius:16,padding:16,gap:12}}><Glyph name="podium" size={32} color={colors.friend}/><Text style={type.title}>Os rankings estão desligados</Text><P>Compara partidas e vitórias com os teus amigos, se quiseres.</P></View><P>Resultados declarados pelos próprios. Não medem habilidade.</P><PrimaryButton title="Escolher visibilidade" onPress={noop}/><Card><Disclosure title="Como funciona" first><P>Comparas-te com os teus amigos aceites que partilham totais. Cada pessoa vê a sua própria comparação. Partidas privadas não ficam acessíveis.</P></Disclosure></Card></>;
 if(sc.id==='visibilidade')return <><C>Uma escolha para todos os jogos.</C><Card>{pick('Desligado',false)}{pick('Só eu',false)}{pick('Amigos',false)}{pick('Público',true)}</Card><Card padded><Text style={type.head}>Visível a todas as pessoas na app</Text><P>Partilhas totais de todos os jogos, incluindo partidas privadas, por período.</P><P>O teu nome de apresentação fica visível no Mundial, mesmo a quem não é teu amigo.</P></Card><C>Não publica a imagem de perfil nem abre partidas, participantes, avaliações, notas ou fotografias. Quem vê os totais pode copiá-los.</C><PrimaryButton title="Guardar como Público" onPress={noop}/></>;
 if(sc.id==='confirmar')return <><Text style={type.title}>Wingspan</Text><Card padded><Text style={type.head}>18/10/2026 · 20:00</Text><C>Europe/Lisbon · Competitivo</C><P>Tu, Leonor e Miguel</P><P>O meu resultado: <Text style={{fontWeight:'600'}}>Vitória</Text></P></Card><Card>{pick('Confirmar que joguei',true)}{pick('Confirmar o meu resultado',true)}</Card><C>Não publica avaliações, notas ou fotografias, nem abre a partida privada. Os totais seguem a tua visibilidade.</C><PrimaryButton title="Confirmar" onPress={noop}/><Card><Row first title="Não joguei" onPress={noop}/><Row title="Contestar resultado" onPress={noop}/></Card></>;
 if(sc.id==='contestado')return <><Text style={type.title}>Wingspan</Text><C>18/10/2026 · 20:00 · Europe/Lisbon</C><View style={{backgroundColor:colors.pendingSoft,borderRadius:14,padding:16,gap:8}}><Text style={type.head}>Resultado por resolver</Text><P>A participação conta. O resultado fica fora de «Mais vitórias» até correção e resolução explícita.</P></View><Card><Row first title="Rever correção" subtitle="Ver o que mudou" onPress={noop}/><Row title="A correção resolveu o problema" onPress={noop}/><Row title="O problema mantém-se" onPress={noop}/><Row title="Retirar a minha contestação" subtitle="Se contestei por engano" onPress={noop}/></Card><C>Só participantes podem contestar. Cada pessoa resolve ou retira a sua própria objeção. Não há prazo nem arbitragem pela administração.</C><C>Sem resolução, a vitória pode continuar fora do ranking.</C></>;
 if(sc.id==='historico')return <><Text style={type.title}>Rever 2 selecionadas</Text><C>Wingspan · Europe/Lisbon</C><Card><Row first title="5/09/2025 · 19:30" subtitle="Competitivo · Tu, Leonor e Miguel" detail={<><P>O meu resultado: Vitória</P><C>Confirmar que joguei + o meu resultado</C></>} end="check" selected onPress={noop}/><Row title="12/09/2025 · 20:00" subtitle="Competitivo · Tu e Rita" detail={<><P>Resultado não definido</P><C>Só confirmar que joguei</C></>} end="check" selected onPress={noop}/></Card><P>2 participações · 1 resultado · 1 vitória</P><PrimaryButton title="Confirmar estas 2 partidas" onPress={noop}/><C>Seleção explícita. Se uma partida mudou entretanto, pede-se nova revisão antes de confirmar.</C></>;
 return null;
}
function Status(){return <div style={{position:'absolute',zIndex:90,top:0,left:0,right:0,height:54,pointerEvents:'none',display:'flex',justifyContent:'space-between',padding:'22px 28px',font:'600 16px -apple-system',color:colors.text}}><span>9:41</span><span>● ▰</span></div>}
function Root(){return <Provider store={store}><Status/>{sc.id==='jogo'?<GameDetailsScreen/>:<SafeAreaView style={{flex:1,backgroundColor:colors.background}} edges={['top','left','right']}><View style={{paddingHorizontal:16}}><ScreenHeader title={title} mode="back" rightIcon="information-outline" onRightPress={noop}/></View><ScreenScroll><Content/></ScreenScroll></SafeAreaView>}</Provider>}
class Boundary extends React.Component<any,any>{state={error:null};static getDerivedStateFromError(e:any){return {error:e}};componentDidCatch(e:any){W.__error=String(e?.stack||e);W.__ready=true};render(){return this.state.error?<pre>{String(this.state.error)}</pre>:this.props.children}}
createRoot(document.getElementById('app')!).render(<Boundary><Root/></Boundary>);
setTimeout(async()=>{
 await document.fonts.ready;
 const scrolls=[...document.querySelectorAll<HTMLElement>('[data-scroll="v"]')];
 const scroll=scrolls.sort((a,b)=>b.scrollHeight-a.scrollHeight)[0];
 if(sc.entry&&scroll){const el=[...document.querySelectorAll<HTMLElement>('[data-hit]')].find(e=>e.textContent?.includes('Rankings entre amigos'));if(el){scroll.scrollTop+=el.getBoundingClientRect().top-500;scroll.dispatchEvent(new Event('scroll'));}}
 if(sc.scroll&&scroll){scroll.scrollTop=sc.scroll;scroll.dispatchEvent(new Event('scroll'));}
 setTimeout(()=>{W.__metrics={fixture:'local-only',fontScale:W.__fontScale,scrollHeight:scroll?.scrollHeight,networkRequests:W.__requests||[],error:W.__error||null};W.__ready=true},500);
},900);
