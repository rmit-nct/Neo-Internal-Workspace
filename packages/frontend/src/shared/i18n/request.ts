import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { defaultLocale, isLocale, localeCookie } from "./config";

// No locale in the address: the choice lives in a cookie, and a first visit is English
// whatever the browser language (the user's decision, 04/12/2026).
export default getRequestConfig(async () => {
  const store = await cookies();
  const saved = store.get(localeCookie)?.value;
  const locale = isLocale(saved) ? saved : defaultLocale;

  return {
    locale,
    messages: (await import(`./messages/${locale}.json`)).default,
  };
});
