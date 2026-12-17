import { createHmac } from "node:crypto";
const name = process.argv[2];
if (
  !process.env.APP_SECRET ||
  ![
    "admin",
    ...["tech", "hr", "marcom"].flatMap((d) => [d + "-manager", d + "-member"]),
  ].includes(name)
)
  throw Error("Set APP_SECRET privately and supply one seeded account name.");
console.log(
  createHmac("sha256", process.env.APP_SECRET)
    .update("staff\0" + name)
    .digest("hex")
    .slice(0, 32),
);
