// The address of the web app, for the links in emails: APP_URL, such as https://workspace.example.org

import { live } from "./database.mjs";

/**
 * The address without a slash at the end, or null when no link can be made. As soon as the email or the
 * database is a real one, APP_URL must be set and start with https. Otherwise the default is this computer.
 */
export function appUrl() {
  const real = live || Boolean(process.env.RESEND_API_KEY);
  const address = process.env.APP_URL || (real ? "" : "http://localhost:3000");
  if (!URL.canParse(address)) return null;
  const { protocol, origin, pathname } = new URL(address);
  if (protocol !== "https:" && (real || protocol !== "http:")) return null;
  return origin + pathname.replace(/\/+$/, "");
}
