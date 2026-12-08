/**
 * OnlineDot.tsx
 *
 * Pontinho verde no canto do avatar a indicar "online agora". É só um
 * indicador visual — a lógica de "o que conta como online" vive no backend
 * (LastActiveMiddleware + IsOnline nos DTOs), aqui só desenhamos o resultado.
 */

import { colors, themedStyles, useThemeScheme } from "@/src/ui/theme";
import React from "react";
import { View } from "react-native";

export default function OnlineDot({ size = 13 }: { size?: number }) {
  useThemeScheme();
  return <View style={[styles.dot, { width: size, height: size, borderRadius: size / 2 }]} />;
}

const styles = themedStyles(() => ({
  dot: {
    position: "absolute",
    right: -1,
    bottom: -1,
    backgroundColor: colors.online,
    borderWidth: 2,
    borderColor: colors.background,
  },
}));