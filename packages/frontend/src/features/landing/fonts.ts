import { Be_Vietnam_Pro } from "next/font/google";

// The app's font with one more weight: the landing page sets its largest words in 800.
export const landingFont = Be_Vietnam_Pro({
  subsets: ["vietnamese", "latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-landing",
  display: "swap",
});
