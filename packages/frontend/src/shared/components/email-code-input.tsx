import type { ComponentProps } from "react";
import { Input } from "@/shared/ui/input";

export function EmailCodeInput({ minLength = 6, maxLength = 6, ...props }: ComponentProps<"input">) {
  return <Input {...props} type="text" inputMode="numeric" autoComplete="one-time-code"
    required minLength={minLength} maxLength={maxLength} pattern={`[0-9]{${minLength},${maxLength}}`}
    className="h-12 tracking-[.25em] tabular-nums" />;
}
