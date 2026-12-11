import routes from "./portfolio-project-routes.json";

export function projectPath(id: number) {
  return (routes as Record<string, string>)[id] ?? `/project/${id}`;
}

export const deskCaseFrame = typeof window !== "undefined" && window.parent !== window
  && import.meta.env?.BASE_URL === "/portfolio/" && new URLSearchParams(location.search).get("desk") === "case";

export function closeDeskCase() {
  if (deskCaseFrame) window.parent.postMessage({ type: "desk:case-close" }, location.origin);
}

// Inside the desk's project window, keyboard focus sits in this frame, so the desk never sees
// Escape: close the window from here, unless a dialog of the page itself is open.
if (deskCaseFrame) {
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.repeat || event.defaultPrevented
      || document.querySelector('dialog[open],[role="dialog"][data-state="open"]')) return;
    event.preventDefault();
    closeDeskCase();
  });
}
