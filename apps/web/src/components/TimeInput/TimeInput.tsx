import type { InputHTMLAttributes } from "react";

import { TextInput } from "@/components/TextInput/TextInput";

export function TimeInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  return <TextInput data-testid="time-input" type="time" {...props} />;
}
