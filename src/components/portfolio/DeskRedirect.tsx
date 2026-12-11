import { useEffect } from "react";
import { closeDeskCase, deskCaseFrame } from "../../portfolioNavigation";

/** "Home" inside the project app: the 3D desk at the site root is the homepage. */
export function DeskRedirect() {
  useEffect(() => {
    if (deskCaseFrame) closeDeskCase();
    else window.location.replace("/");
  }, []);
  return null;
}
