// Development only: every kit component on one page, to check it on the phone in light, dark and large text.
// Reached through src/app/dev-kit.tsx, which leaves this file out of production builds. Texts are not translated.
import { useState } from "react";
import { View, useWindowDimensions } from "react-native";
import Toast from "react-native-toast-message";
import { Text } from "@/src/ui/Text";
import ScreenLayout from "@/src/ui/ScreenLayout";
import ScreenScroll from "@/src/ui/Screen";
import ScreenState from "@/src/ui/ScreenState";
import Sheet from "@/src/ui/Sheet";
import DialogSurface from "@/src/ui/DialogSurface";
import { ActiveFilters, FilterSheet, ListToolbar, NoResults, OptionGroup, SortSheet } from "@/src/ui/Filters";
import {
  Avatar, Badge, Button, Card, Chip, Disclosure, EmptyState, Field, FilterChips, Glyph, Hero, IconButton, LeadIcon, List, Note, Row, SearchField, Section, Segmented, icons,
} from "@/src/ui/components";
import { applyThemePreference, colors, getThemePreference, personTints, space, type, themedStyles, useThemeScheme, type ThemePreference } from "@/src/ui/theme";

const people = ["me", "p-ana", "p-rui", "p-ines", "p-joao", "p-marta", "p-tiago", "p-sara"];
const names: Record<string, string> = { me: "Tu", "p-ana": "Ana", "p-rui": "Rui", "p-ines": "Inês", "p-joao": "João", "p-marta": "Marta", "p-tiago": "Tiago", "p-sara": "Sara" };

export default function KitCatalog() {
  useThemeScheme();
  const { fontScale } = useWindowDimensions();
  const [theme, setTheme] = useState<ThemePreference>(getThemePreference());
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [chip, setChip] = useState("all");
  const [segment, setSegment] = useState("a");
  const [players, setPlayers] = useState<number[]>([4]);
  const [selected, setSelected] = useState("recent");
  const [sheet, setSheet] = useState<"none" | "sheet" | "filters" | "sort" | "dialog">("none");
  const tint = personTints(people, "me");
  const chooseTheme = (next: ThemePreference) => { setTheme(next); applyThemePreference(next); };

  return <ScreenLayout title="Catálogo do kit">
    <ScreenScroll>
      <Section title="Tema e texto" note={`Texto a ${Math.round(fontScale * 100)} %`}>
        <Segmented role="button" value={theme} onChange={chooseTheme}
          items={[{ key: "system", label: "Automático" }, { key: "light", label: "Claro" }, { key: "dark", label: "Escuro" }]} />
        <Note>Só nesta sessão. Para texto grande: Centro de Controlo › Tamanho do texto › Só Expo Go.</Note>
      </Section>

      <Section title="Botões e ações">
        <Button variant="primary" title="Registar partida" icon="plus" onPress={() => {}} />
        <Button title="Ver estatísticas" icon="chart-bar" onPress={() => {}} />
        <Button variant="primary" title="Avaliar agora" description="Fica no teu diário; podes mudar depois." onPress={() => {}} />
        <View style={s.wrap}>
          <Button size="sm" variant="primary" title="Guardar" onPress={() => {}} />
          <Button size="sm" title="Cancelar" onPress={() => {}} />
          <Button size="sm" variant="plain" title="Ver todos" iconEnd="chevron-right" onPress={() => {}} />
          <Button size="sm" variant="danger" title="Remover" onPress={() => {}} />
        </View>
        <View style={s.wrap}>
          <Button size="sm" variant="primary" title="A enviar" loading onPress={() => {}} />
          <Button size="sm" title="Indisponível" disabled onPress={() => {}} />
          <IconButton icon="plus" accessibilityLabel="Adicionar" onPress={() => {}} />
          <IconButton icon="bell-outline" accessibilityLabel="Notificações, 3" count={3} onPress={() => {}} />
          <IconButton icon="dots-horizontal" accessibilityLabel="Mais ações" plain onPress={() => {}} />
        </View>
      </Section>

      <Section title="Campos de formulário">
        <Field label="Nome da campanha" help="Até 60 caracteres." value={name} onChangeText={setName} placeholder="Ex.: Gloomhaven às sextas" />
        <Field label="Email" error="Escreve um email válido." value="ana@" onChangeText={() => {}} keyboardType="email-address" autoCapitalize="none" />
      </Section>

      <Section title="Pesquisa e filtros">
        <SearchField value={query} onChangeText={setQuery} placeholder="Pesquisar na biblioteca" />
        <FilterChips value={chip} onChange={setChip} items={[{ key: "all", label: "Todos", count: 42 }, { key: "own", label: "Tenho", count: 30 }, { key: "want", label: "Quero", count: 8 }, { key: "played", label: "Já joguei", count: 25 }]} />
        <Segmented value={segment} onChange={setSegment} items={[{ key: "a", label: "Sessões" }, { key: "b", label: "Campanhas" }, { key: "c", label: "Partidas" }]} />
        <ListToolbar count="42 jogos" filterCount={2} onFilters={() => setSheet("filters")} sortLabel="Nome A–Z" onSort={() => setSheet("sort")} />
        <ActiveFilters onClearAll={() => {}} items={[{ key: "p", label: "4 jogadores", onRemove: () => {} }, { key: "d", label: "Até 60 min", onRemove: () => {} }]} />
      </Section>

      <Section title="Chips e indicadores de estado">
        <View style={s.wrap}>
          <Chip label="Cooperativo" selected onPress={() => {}} />
          <Chip label="Competitivo" onPress={() => {}} />
          <Chip label="Solo" icon="account-outline" onPress={() => {}} />
        </View>
        <View style={s.wrap}>
          <Badge label="Tenho" tone="primary" />
          <Badge label="Por avaliar" tone="pending" />
          <Badge label="Agendada" tone="info" />
          <Badge label="Cancelada" tone="danger" />
          <Badge label="Terminada" />
        </View>
      </Section>

      <Section title="Listas" note="Sobre a página">
        <List>
          <Row first inset={68} lead={<LeadIcon name="star-outline" tone="pending" />} strongTitle title="13 partidas por avaliar" subtitle="Deixa a tua avaliação e notas." onPress={() => {}} />
          <Row inset={68} lead={<LeadIcon name="cog-outline" />} title="Definições" subtitle="Idioma e privacidade" onPress={() => {}} />
          <Row inset={68} lead={<LeadIcon name="account-remove-outline" tone="danger" />} title="Remover amigo" tone="danger" end="none" onPress={() => {}} />
          <Row title="Partidas" value="162" />
          <Row title="Duração média" value="1 h 05 min" />
          <Row title="Recentes" end="check" selected={selected === "recent"} onPress={() => setSelected("recent")} />
          <Row title="Mais jogados" end="check" selected={selected === "most"} onPress={() => setSelected("most")} />
          <Disclosure title="Como é calculado">
            <Note>Conta só partidas com resultado conhecido.</Note>
          </Disclosure>
        </List>
      </Section>

      <Section title="Cartões" note="Só com finalidade própria">
        <Hero>
          <Text style={type.head}>O teu ano à mesa</Text>
          <View style={s.numbers}>
            {[["162", "partidas"], ["2", "jogos"], ["30", "vitórias"]].map(([value, label]) =>
              <View key={label} style={s.flex}><Text style={type.display}>{value}</Text><Text style={type.caption}>{label}</Text></View>)}
          </View>
        </Hero>
        <Card padded><Text style={type.body}>Verificação: 12–9</Text><Note inset>Notas dentro de um cartão alinham com o texto.</Note></Card>
      </Section>

      <Section title="Avatares e jogadores" note="Cor pelo ID; tu em tijolo">
        <View style={s.wrap}>
          {people.map(id => <View key={id} style={s.person}><Avatar name={names[id]} size={44} tint={tint(id)} /><Text style={type.micro}>{names[id]}</Text></View>)}
        </View>
        <View style={s.wrap}>
          <Avatar name="Sem ID" size={32} />
          <Avatar name="Foto indisponível" size={64} uri="https://invalid.example/photo.jpg" userId="p-ana" />
        </View>
      </Section>

      <Section title="Ícones" note="Uma função, um ícone">
        <View style={s.wrap}>
          {[16, 20, 24].map(size => <View key={size} style={s.size}><Glyph name={icons.game} size={size} color={colors.icon} /><Text style={type.micro}>{size} pt</Text></View>)}
        </View>
        <View style={s.icons}>
          {Object.entries(icons).map(([key, name]) => <View key={key} style={s.icon} accessible accessibilityLabel={`${key}: ${name}`}>
            <Glyph name={name} size={22} color={colors.text} />
            <Text style={type.micro} numberOfLines={1}>{key}</Text>
          </View>)}
        </View>
      </Section>

      <Section title="Menus, folhas e janelas">
        <View style={s.wrap}>
          <Button size="sm" title="Folha" onPress={() => setSheet("sheet")} />
          <Button size="sm" title="Filtros" onPress={() => setSheet("filters")} />
          <Button size="sm" title="Ordenar" onPress={() => setSheet("sort")} />
          <Button size="sm" title="Diálogo" onPress={() => setSheet("dialog")} />
          <Button size="sm" title="Aviso" onPress={() => Toast.show({ type: "success", text1: "Partida registada", text2: "Já está no teu diário." })} />
        </View>
      </Section>

      <Section title="Carregamento, erro e vazio">
        <Card><ScreenState loading message="A carregar as partidas…" /></Card>
        <Card><ScreenState error message="Não foi possível carregar." onRetry={() => {}} retryLabel="Tentar de novo" /></Card>
        <EmptyState title="Ainda não há partidas" message="Regista a primeira para começares o teu diário." action={<Button size="sm" variant="primary" title="Registar partida" onPress={() => {}} />} />
        <NoResults detail="4 jogadores · Até 60 min" onAdjust={() => setSheet("filters")} onClear={() => {}} />
      </Section>
    </ScreenScroll>

    <Sheet visible={sheet === "sheet"} title="Novo" onClose={() => setSheet("none")} closeLabel="Fechar" left={{ label: "Fechar", onPress: () => setSheet("none") }}
      footer={<Button variant="primary" title="Continuar" onPress={() => setSheet("none")} />}>
      <List>
        <Row first inset={68} lead={<LeadIcon name="dice-multiple-outline" tone="primary" />} strongTitle title="Registar partida" subtitle="O que jogaram e quem ganhou" onPress={() => setSheet("none")} />
        <Row inset={68} lead={<LeadIcon name="calendar-outline" />} strongTitle title="Combinar sessão" subtitle="Quando e com quem" onPress={() => setSheet("none")} />
      </List>
    </Sheet>
    <FilterSheet visible={sheet === "filters"} value={players} empty={[]} onApply={setPlayers} onClose={() => setSheet("none")} activeCount={d => d.length} resultCount={d => (d.length ? 12 : 42)}>
      {(draft, setDraft) => <OptionGroup title="Vamos ser" multi options={[1, 2, 3, 4, 5].map(n => ({ key: n, label: n === 5 ? "5+" : String(n) }))} selected={draft} onChange={setDraft} />}
    </FilterSheet>
    <SortSheet visible={sheet === "sort"} value={selected} onSelect={setSelected} onClose={() => setSheet("none")}
      options={[{ key: "recent", label: "Recentes" }, { key: "most", label: "Mais jogados" }, { key: "name", label: "Nome A–Z" }]} />
    <DialogSurface visible={sheet === "dialog"} onRequestClose={() => setSheet("none")}>
      <Text style={type.head}>Remover da biblioteca?</Text>
      <Text style={type.body}>As partidas registadas mantêm-se.</Text>
      <Button variant="danger" title="Remover" onPress={() => setSheet("none")} />
      <Button title="Cancelar" onPress={() => setSheet("none")} />
    </DialogSurface>
  </ScreenLayout>;
}

const s = themedStyles(() => ({
  flex: { flex: 1, minWidth: 0 },
  wrap: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
  numbers: { flexDirection: "row", gap: space.md },
  person: { alignItems: "center", gap: 4, minWidth: 48 },
  size: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 32 },
  icons: { flexDirection: "row", flexWrap: "wrap" },
  icon: { width: "25%", alignItems: "center", gap: 4, paddingVertical: space.sm },
}));
