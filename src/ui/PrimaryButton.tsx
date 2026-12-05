import { ReactNode } from "react";
import { Button } from "./components";

type Props = {
  title: string; description?: string; icon?: ReactNode; onPress: () => void;
  variant?: "primary" | "secondary" | "danger"; loading?: boolean; disabled?: boolean;
  accessibilityLabel?: string;
};

// Older name for the kit's Button with the primary variant by default; callers move to Button.
export default function PrimaryButton({ variant = "primary", ...props }: Props) {
  return <Button variant={variant} {...props} />;
}
