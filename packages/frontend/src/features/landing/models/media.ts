// STAND-INS, to replace before the page goes public. Everything the landing page loads from other sites is listed here.
// - Photos: random grey pictures. Replace with real club photos, portrait or square, at least 1000 x 1200.
// - Videos: free background clips on another site's address. Check the licence, then host a copy or remove them.
// The page looks complete without any of them: a colour stands behind each one.
export const PHOTOS = {
  marcom: "https://picsum.photos/seed/nct-marcom-studio/1000/1200?grayscale",
  tech: "https://picsum.photos/seed/nct-tech-team/1000/1200?grayscale",
  hr: "https://picsum.photos/seed/nct-hr-community/1000/1200?grayscale",
} as const;

const CLIPS = "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/";
export const VIDEOS = {
  members: CLIPS + "hf_20260423_084718_72a17915-4964-4059-afcd-22d59399b72e.mp4",
  closing: CLIPS + "hf_20260702_135039_b04d00db-6ee2-4e2a-a7f5-b2dfd3d24fd2.mp4",
} as const;
