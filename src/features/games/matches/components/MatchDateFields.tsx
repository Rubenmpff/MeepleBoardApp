import { themedStyles, palettes, useThemeScheme, space, strong, type } from "@/src/ui/theme";
import { View, Platform, useWindowDimensions, Keyboard } from "react-native";
import { Text } from "@/src/ui/Text";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useTranslation } from "react-i18next";
import Sheet from "@/src/ui/Sheet";
import { Button } from "@/src/ui/components";
import { withLocalDay, withLocalTime } from "../utils/registrationDate";
import { useState } from "react";

export type MatchDatePickerMode = "date" | "time" | null;

type Props = {
  value: Date;
  onChange: (value: Date) => void;
  picker: MatchDatePickerMode;
  onPickerChange: (mode: MatchDatePickerMode) => void;
  locale: string;
};

// Pairs the native picker's appearance with the app's own surface for the active theme.
export function nativePickerPalette(scheme: string | null | undefined) {
  const c = palettes[scheme === "dark" ? "dark" : "light"];
  return { theme: scheme === "dark" ? ("dark" as const) : ("light" as const), background: c.card, text: c.text, accent: c.primary };
}

export default function MatchDateFields({ value, onChange, picker, onPickerChange, locale }: Props) {
  useThemeScheme();
  const { t } = useTranslation("matches");
  const palette = nativePickerPalette(useThemeScheme());
  const { width, fontScale } = useWindowDimensions();
  const calendarFits = width >= 360 && fontScale <= 1.5;
  const [pendingValue, setPendingValue] = useState(value);
  const open = (mode: "date" | "time") => {
    Keyboard.dismiss(); setPendingValue(value); onPickerChange(mode);
  };
  const select = (chosen: Date) => picker === "date" ? withLocalDay(value, chosen) : withLocalTime(value, chosen);
  const close = () => onPickerChange(null);
  const finish = () => { onChange(select(pendingValue)); close(); };

  const row = (mode: "date" | "time", value_: string) => <View style={styles.row}>
    <View style={styles.description}>
      <Text style={type.caption}>{t(mode === "date" ? "form.date" : "form.time")}</Text>
      <Text style={[type.body, strong]}>{value_}</Text>
    </View>
    <Button size="sm" variant="plain" title={t(mode === "date" ? "form.changeDate" : "form.changeTime")} onPress={() => open(mode)} />
  </View>;

  return <View>
    {row("date", value.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }))}
    {row("time", value.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }))}
    {/* iOS: the native picker in the kit's sheet, applied only on «Concluir». */}
    {Platform.OS === "ios" && <Sheet visible={!!picker} title={t(picker === "time" ? "form.changeTime" : "form.changeDate")} onClose={close} closeLabel={t("form.cancel")}
      left={{ label: t("form.cancel"), onPress: close }} right={{ label: t("form.done"), bold: true, onPress: finish }}>
      {!!picker && <DateTimePicker value={pendingValue} mode={picker} display={picker === "date" && calendarFits ? "inline" : "spinner"}
        locale={locale} style={{ alignSelf: "stretch", minHeight: picker === "date" && calendarFits ? 320 : 216 }} maximumDate={picker === "date" ? new Date() : undefined}
        themeVariant={palette.theme} textColor={palette.text} accentColor={palette.accent}
        onChange={(_event, chosen) => { if (chosen) setPendingValue(chosen); }} />}
    </Sheet>}
    {picker && Platform.OS !== "ios" && <DateTimePicker value={value} mode={picker} display="default"
      maximumDate={picker === "date" ? new Date() : undefined}
      onChange={(event, chosen) => { if (event.type === "set" && chosen) onChange(select(chosen)); close(); }} />}
  </View>;
}

const styles = themedStyles(() => ({
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm, paddingVertical: 2 },
  description: { flexGrow: 1, flexShrink: 1, minWidth: 130 },
}));
