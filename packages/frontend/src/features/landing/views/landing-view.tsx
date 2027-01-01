import { BeforeYouApply } from "../components/before-you-apply";
import { Closing } from "../components/closing";
import { Departments } from "../components/departments";
import { ForMembers } from "../components/for-members";
import { Hero } from "../components/hero";
import { HowItWorks } from "../components/how-it-works";
import { KeyNumbers } from "../components/key-numbers";
import { MarqueeBand } from "../components/marquee-band";
import { MovingWords } from "../components/moving-words";
import { OneWorkspace } from "../components/one-workspace";
import { Questions } from "../components/questions";
import { SectionDots } from "../components/section-dots";
import { TechSemester } from "../components/tech-semester";
import { YourData } from "../components/your-data";
import { LandingShell } from "./landing-shell";

export function LandingView() {
  return (
    <LandingShell home>
      <Hero />
      <div className="after">
        <MarqueeBand />
        <KeyNumbers />
        <MovingWords />
        <Departments />
        <HowItWorks />
        <TechSemester />
        <BeforeYouApply />
        <ForMembers />
        <YourData />
        <OneWorkspace />
        <Questions />
        <Closing />
      </div>
      <SectionDots />
    </LandingShell>
  );
}
