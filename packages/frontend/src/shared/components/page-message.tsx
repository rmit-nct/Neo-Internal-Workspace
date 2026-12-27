import type { Icon } from "@phosphor-icons/react";

// One message in place of a page's content: no access, not found, could not load, nothing yet.
export function PageMessage({
  Icon,
  title,
  hint,
  heading: Heading = "p",
  role = "status",
  children,
}: {
  Icon: Icon;
  title: string;
  hint: string;
  /** "h1" when the message is the whole page, "p" when it sits below the page's own title. */
  heading?: "h1" | "p";
  role?: "alert" | "status";
  children?: React.ReactNode;
}) {
  return (
    <div role={role} className="flex flex-col items-center gap-3 rounded-box border bg-card px-4 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-accent text-link">
        <Icon className="size-7" weight="fill" aria-hidden />
      </span>
      <Heading className="text-lg font-semibold">{title}</Heading>
      <p className="max-w-[48ch] text-base text-muted-foreground">{hint}</p>
      {children}
    </div>
  );
}
