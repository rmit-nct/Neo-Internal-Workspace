"use client";

import { useEffect } from "react";
import { MemberSignIn } from "@/shared/components/member-sign-in";
import { getWorkspaceHome } from "../services/workspace";

/** A full page load, so that nothing remembered from before the sign-in is reused. */
const openWorkspace = () => getWorkspaceHome().then((home) => window.location.replace(home));

export function SignInCard() {
  useEffect(() => {
    openWorkspace().catch(() => {}); // nobody is signed in: the form stays
  }, []);
  return <MemberSignIn onSignedIn={() => void openWorkspace().catch(() => window.location.reload())} />;
}
