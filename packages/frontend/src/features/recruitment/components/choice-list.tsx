"use client";

import { useTranslations } from "next-intl";
import { positionDepartment, type Applicant, type Position } from "../sample-applicants";

// First choice on line one, second choice (quieter) on line two. Order and tone carry the meaning, and
// screen readers hear "First choice:" and "Second choice:". The department is shown only when it
// adds information ("Technology Tech" or "HR HR" would say the same thing twice).
// `inline` renders spans instead of a list, for use inside a <button> (phone rows).
export function ChoiceList({
  applicant,
  inline = false,
}: {
  applicant: Pick<Applicant, "choice1" | "choice2">;
  inline?: boolean;
}) {
  const t = useTranslations("applicants.table");
  const lines = (
    <>
      <ChoiceLine position={applicant.choice1} label={t("firstChoice")} inline={inline} />
      {applicant.choice2 && <ChoiceLine position={applicant.choice2} label={t("secondChoice")} inline={inline} second />}
    </>
  );
  return inline ? <span className="flex flex-col">{lines}</span> : <ul className="flex flex-col">{lines}</ul>;
}

function ChoiceLine({
  position,
  label,
  inline,
  second = false,
}: {
  position: Position;
  label: string;
  inline: boolean;
  second?: boolean;
}) {
  const tPos = useTranslations("position");
  const tDept = useTranslations("department");
  const name = tPos(position);
  const department = tDept(positionDepartment[position]);
  // Only Marcom has several positions (BR-10), so only there does the position not say its department.
  const showDepartment = positionDepartment[position] === "marcom";
  const Line = inline ? "span" : "li";
  return (
    <Line className={second ? "text-sm whitespace-nowrap text-muted-foreground" : "whitespace-nowrap"}>
      <span className="sr-only">{label}: </span>
      <span translate="no">
        {name}
        {showDepartment && <span className="text-muted-foreground"> {department}</span>}
      </span>
    </Line>
  );
}
