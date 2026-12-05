import { createContext, useContext, type ComponentProps, type ComponentRef } from "react";
import { Text as NativeText, TextInput as NativeTextInput } from "react-native";
import { fontOf, typeface, type FontInheritance } from "./fonts";

// The app's Text and TextInput: the same as React Native's (ref included), drawn with the app's typefaces (fonts.ts).
// Nested text inherits the family and weight of the text around it, as in React Native.
const Inherited = createContext<FontInheritance | undefined>(undefined);

export function Text({ style, ...props }: ComponentProps<typeof NativeText>) {
  const inherited = useContext(Inherited);
  return <Inherited.Provider value={fontOf(style, inherited)}>
    <NativeText {...props} style={typeface(style, inherited)} />
  </Inherited.Provider>;
}

export function TextInput({ style, ...props }: ComponentProps<typeof NativeTextInput>) {
  return <NativeTextInput {...props} style={typeface(style)} />;
}

export type Text = ComponentRef<typeof NativeText>;
export type TextInput = ComponentRef<typeof NativeTextInput>;
