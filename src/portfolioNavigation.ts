import routes from "./portfolio-project-routes.json";

export function projectPath(id: number) {
  return (routes as Record<string, string>)[id] ?? `/project/${id}`;
}

export const deskCaseFrame = typeof window !== "undefined" && window.parent !== window
  && import.meta.env?.BASE_URL === "/portfolio/" && new URLSearchParams(location.search).get("desk") === "case";

export function closeDeskCase() {
  if (deskCaseFrame) window.parent.postMessage({ type: "desk:case-close" }, location.origin);
}
