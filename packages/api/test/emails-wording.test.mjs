// The default texts, word for word. They are in English only.
import { it } from "node:test";
import assert from "node:assert/strict";
import { composeConfirmation } from "../src/modules/interviews/interviews.emails.mjs";
import { composeResultEmail } from "../src/modules/recruitment/results.emails.mjs";
import { DEFAULT_TEMPLATES } from "../src/modules/emails/emails.defaults.mjs";

const settings = { templates: DEFAULT_TEMPLATES, signature: { clubName: "", campus: "", address: "", links: [], officers: [] } };
const person = { fullName: "Demo Minh An", departments: ["tech", "hr"], interviewLink: "https://workspace.example.org/interview#abc.def", slotDeadlineAt: "2027-01-20T16:59:00Z", accepted: "marcom" };
const interview = { ...person, startsAt: "2027-01-25T02:00:00Z", endsAt: "2027-01-25T02:30:00Z", room: "2.4.11", isUpdate: false };

const EXPECTED = {
  cvPassed: {
    subject: "NEO Culture Tech: your CV passed",
    text: `Hi Demo Minh An,

Your CV passed for Tech / HR. Choose your interview time here:
https://workspace.example.org/interview#abc.def

You can choose or change it until Wednesday 20 January 2027, 23:59 (Vietnam time). This link is only for you, so please do not share it.`,
  },
  cvNotPassed: {
    subject: "NEO Culture Tech: your application result",
    text: `Hi Demo Minh An,

Thank you for applying. We cannot take your application further, so it ends here. Your personal data will be deleted after the recruitment round closes.`,
  },
  accepted: {
    subject: "NEO Culture Tech: welcome to the club",
    text: `Hi Demo Minh An,

Congratulations! You are accepted into Marcom. We will send your account details separately.`,
  },
  notAccepted: {
    subject: "NEO Culture Tech: your application result",
    text: `Hi Demo Minh An,

Thank you for interviewing with us. We cannot offer you a place this semester, so your application ends here. Your personal data will be deleted after the recruitment round closes.`,
  },
  interviewConfirmation: {
    subject: "NEO Culture Tech: your interview is confirmed",
    text: `Hi Demo Minh An,

Your interview with Tech / HR is confirmed:
- Date: Monday 25 January 2027
- Time: 09:00 to 09:30 (Vietnam time)
- Room: 2.4.11

If you need to change it, please contact the recruitment team.`,
  },
};

const NOW = {
  cvPassed: composeResultEmail({ round: "cv", outcome: "pass", ...person }, settings),
  cvNotPassed: composeResultEmail({ round: "cv", outcome: "reject", ...person }, settings),
  accepted: composeResultEmail({ round: "interview", outcome: "accept", ...person }, settings),
  notAccepted: composeResultEmail({ round: "interview", outcome: "reject", ...person }, settings),
  interviewConfirmation: composeConfirmation(interview, settings),
};

for (const key of Object.keys(EXPECTED))
  it(`${key}: the subject and the text`, () => {
    assert.equal(NOW[key].subject, EXPECTED[key].subject);
    assert.equal(NOW[key].text, EXPECTED[key].text + "\n"); // an empty signature adds nothing
  });
