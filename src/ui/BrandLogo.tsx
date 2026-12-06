import { Image } from "expo-image";
import { useThemeScheme, type Scheme } from "./theme";

// The MeepleBoard brand (direction C): vector files from assets/brand/meepleboard, made by tools/brand/generate.py.
// The symbol is the same in both themes; the wordmark is dark ink on light and light ink on dark.
const files = {
  symbol: { light: require("@/assets/brand/meepleboard/symbol.svg"), dark: require("@/assets/brand/meepleboard/symbol.svg"), ratio: 1 },
  horizontal: { light: require("@/assets/brand/meepleboard/logo-light.svg"), dark: require("@/assets/brand/meepleboard/logo-dark.svg"), ratio: 392.4 / 100 },
  stacked: { light: require("@/assets/brand/meepleboard/logo-stacked-light.svg"), dark: require("@/assets/brand/meepleboard/logo-stacked-dark.svg"), ratio: 268.4 / 157.9 },
} as const;

export type BrandVariant = keyof typeof files;

/** The logo at a given height. tone fixes the version for images that are always light (the share card). */
export default function BrandLogo({ variant = "horizontal", height, tone, onLoad }: { variant?: BrandVariant; height: number; tone?: Scheme; onLoad?: () => void }) {
  const scheme = useThemeScheme();
  const file = files[variant];
  return <Image source={file[tone ?? scheme]} style={{ height, width: height * file.ratio }} contentFit="contain" onLoad={onLoad}
    accessible accessibilityRole="image" accessibilityLabel="MeepleBoard" />;
}
