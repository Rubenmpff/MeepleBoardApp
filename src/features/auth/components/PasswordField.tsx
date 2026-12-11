// A password field with «Mostrar / Ocultar», the same on every authentication page.
import { useState } from "react";
import { TextInputProps } from "react-native";
import { useTranslation } from "react-i18next";
import { IconButton } from "@/src/ui/components";
import { colors } from "@/src/ui/theme";
import AuthField from "./AuthField";

type Props = TextInputProps & { label: string; help?: string; error?: string; showLabel: string; hideLabel: string };

export default function PasswordField({ showLabel, hideLabel, ...props }: Props) {
  useTranslation("auth");
  const [visible, setVisible] = useState(false);
  return <AuthField {...props} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false}>
    <IconButton plain icon={visible ? "eye-off-outline" : "eye-outline"} color={colors.muted} accessibilityLabel={visible ? hideLabel : showLabel} onPress={() => setVisible(v => !v)} />
  </AuthField>;
}
