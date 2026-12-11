import { ReactNode } from "react";
import { TextInputProps } from "react-native";
import { Field } from "@/src/ui/components";
import { useAuthFieldFocus } from "./AuthLayout";

type Props = TextInputProps & { label: string; help?: string; error?: string; children?: ReactNode };

// The kit's Field, keeping the focused field visible above the keyboard on the authentication pages.
export default function AuthField({ onFocus, ...props }: Props) {
  const reveal = useAuthFieldFocus();
  return <Field {...props} onFocus={event => { reveal(event.target); onFocus?.(event); }} />;
}
