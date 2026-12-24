// src/features/library/components/PersonalTagsSheet.tsx
// 7.4: personal tags in the common sheet. For one game: tick tags, create one, «Guardar». Managing: rename or delete,
// with the confirmation inside the sheet. Private to the person; not the diary tags of a match.
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import Sheet from "@/src/ui/Sheet";
import { Button, Field, List, Note, Row } from "@/src/ui/components";
import { space, themedStyles, useThemeScheme } from "@/src/ui/theme";
import { PERSONAL_TAG_LIMITS, PersonalTag } from "../types/PersonalTag";

type Props = {
  visible: boolean;
  tags: PersonalTag[];
  /** The game whose tags are chosen; without it the sheet opens on managing the tags. */
  game?: { id: string; name: string } | null;
  onClose: () => void;
  onCreate: (name: string) => Promise<PersonalTag>;
  onRename: (id: string, name: string) => Promise<unknown>;
  onRemove: (id: string) => Promise<unknown>;
  onSaveGame: (gameId: string, tagIds: string[]) => Promise<unknown>;
};

const message = (error: any, fallback: string) => error?.response?.data?.message ?? fallback;

export function PersonalTagsSheet({ visible, tags, game, onClose, onCreate, onRename, onRemove, onSaveGame }: Props) {
  useThemeScheme();
  const { t } = useTranslation("library");
  const { t: tc } = useTranslation("common");
  const ticked = () => game ? tags.filter(tag => tag.gameIds.includes(game.id)).map(tag => tag.id) : [];
  const [page, setPage] = useState<"game" | "manage">(game ? "game" : "manage");
  const [selected, setSelected] = useState<string[]>(ticked);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState<PersonalTag | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setPage(game ? "game" : "manage"); setName(""); setEditing(null); setDeleting(null); setError(null);
    setSelected(ticked());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, game?.id]);

  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true); setError(null);
    try { await fn(); after?.(); } catch (e) { setError(message(e, t("ui.tagError"))); } finally { setBusy(false); }
  };
  const toggle = (id: string) => {
    setError(null);
    if (selected.includes(id)) setSelected(selected.filter(x => x !== id));
    else if (selected.length >= PERSONAL_TAG_LIMITS.perGame) setError(t("ui.tagGameLimit", { count: PERSONAL_TAG_LIMITS.perGame }));
    else setSelected([...selected, id]);
  };
  const create = () => run(async () => {
    const tag = await onCreate(name);
    if (page === "game" && selected.length < PERSONAL_TAG_LIMITS.perGame) setSelected(s => [...s, tag.id]);
  }, () => setName(""));
  const full = tags.length >= PERSONAL_TAG_LIMITS.perPerson;
  const sub = page === "manage" && !!game;

  const creator = full ? <Note inset>{t("ui.tagPersonLimit", { count: PERSONAL_TAG_LIMITS.perPerson })}</Note>
    : <View style={s.create}>
      <Field label={t("ui.newTag")} placeholder={t("ui.newTagPlaceholder")} value={name} maxLength={PERSONAL_TAG_LIMITS.length}
        onChangeText={text => { setName(text); setError(null); }} help={t("ui.tagNameHelp", { count: PERSONAL_TAG_LIMITS.length })} returnKeyType="done"
        onSubmitEditing={() => { if (name.trim()) void create(); }} />
      <Button title={t("ui.addTag")} onPress={create} disabled={!name.trim() || busy} />
    </View>;

  return <Sheet visible={visible} title={page === "game" && game ? game.name : t("ui.manageTags")} onClose={onClose} closeLabel={tc("filters.cancel")}
    left={sub ? { label: t("ui.tags"), back: true, onPress: () => setPage("game") } : { label: tc("filters.cancel"), onPress: onClose }}
    right={page === "game" && game ? { label: t("ui.save"), bold: true, onPress: () => run(() => onSaveGame(game.id, selected), onClose) } : undefined}>
    <View style={s.body}>
      {page === "game" && <>
        {tags.length === 0 ? <Note inset>{t("ui.noTags")}</Note>
          : <List>{tags.map((tag, index) => <Row key={tag.id} first={index === 0} title={tag.name} end="check" selected={selected.includes(tag.id)}
            accessibilityLabel={tag.name} onPress={() => toggle(tag.id)} />)}</List>}
        {creator}
        {tags.length > 0 && <Button variant="plain" size="sm" title={t("ui.manageTags")} onPress={() => { setError(null); setPage("manage"); }} />}
      </>}
      {page === "manage" && <>
        {tags.length === 0 && <Note inset>{t("ui.noTags")}</Note>}
        {deleting ? <View style={s.create}>
          <Note inset>{t("ui.deleteTagConfirm", { name: deleting.name, count: deleting.gameIds.length })}</Note>
          <Button variant="danger" title={t("ui.deleteTag")} loading={busy} onPress={() => run(() => onRemove(deleting.id), () => { setSelected(x => x.filter(id => id !== deleting.id)); setDeleting(null); })} />
          <Button variant="plain" title={t("ui.cancel")} onPress={() => setDeleting(null)} />
        </View>
        : editing ? <View style={s.create}>
          <Field label={t("ui.renameTag")} value={editing.name} maxLength={PERSONAL_TAG_LIMITS.length} onChangeText={text => { setEditing({ ...editing, name: text }); setError(null); }} />
          <Button variant="primary" title={t("ui.save")} loading={busy} disabled={!editing.name.trim()} onPress={() => run(() => onRename(editing.id, editing.name), () => setEditing(null))} />
          <Button variant="plain" title={t("ui.cancel")} onPress={() => setEditing(null)} />
        </View>
        : tags.length > 0 && <List>{tags.map((tag, index) => <Row key={tag.id} first={index === 0} title={tag.name} subtitle={t("ui.tagGames", { count: tag.gameIds.length })}
          end="none" detail={<View style={s.actions}>
            <Button size="sm" variant="plain" title={t("ui.renameTag")} accessibilityLabel={`${t("ui.renameTag")}: ${tag.name}`} onPress={() => setEditing({ id: tag.id, name: tag.name })} />
            <Button size="sm" variant="plain" title={t("ui.deleteTag")} accessibilityLabel={`${t("ui.deleteTag")}: ${tag.name}`} onPress={() => setDeleting(tag)} />
          </View>} />)}</List>}
        {!deleting && !editing && !game && creator}
      </>}
      {!!error && <Note inset>{error}</Note>}
      <Note inset>{t("ui.tagsPrivate")}</Note>
    </View>
  </Sheet>;
}

const s = themedStyles(() => ({
  body: { gap: space.md },
  create: { gap: space.sm, paddingHorizontal: space.lg },
  actions: { flexDirection: "row", gap: space.sm },
}));
