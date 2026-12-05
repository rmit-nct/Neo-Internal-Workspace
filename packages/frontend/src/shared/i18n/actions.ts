"use server";

import { cookies } from "next/headers";
import { isLocale, localeCookie, type Locale } from "./config";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export async function setLocale(locale: Locale) {
  if (!isLocale(locale)) return;
  const store = await cookies();
  store.set(localeCookie, locale, { path: "/", maxAge: ONE_YEAR_SECONDS, sameSite: "lax" });
}
