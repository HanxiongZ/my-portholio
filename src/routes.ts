import { createBrowserRouter, createMemoryRouter, type RouteObject } from "react-router";
import React from "react";
import { Layout } from "./components/portfolio/Layout";
import { DeskRedirect } from "./components/portfolio/DeskRedirect";
import { deskCaseFrame } from "./portfolioNavigation";

// The 3D desk at "/" is the homepage. This app only serves the project pages,
// at /portfolio/project/:id (standalone) and inside the desk's project window.
const OppoAudioCover = React.lazy(() => import("./components/portfolio/OppoAudioCover").then((m) => ({ default: m.OppoAudioCover })));
const ProjectDetail = React.lazy(() => import("./components/portfolio/ProjectDetail").then((m) => ({ default: m.ProjectDetail })));

const routes: RouteObject[] = [
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: DeskRedirect },
      { path: "project/5", Component: OppoAudioCover },
      { path: "project/:id", Component: ProjectDetail },
      { path: "*", Component: DeskRedirect },
    ],
  },
];

const basename = import.meta.env.BASE_URL.replace(/\/$/, "") || "/";
export const router = deskCaseFrame
  ? createMemoryRouter(routes, { basename, initialEntries: [location.pathname] })
  : createBrowserRouter(routes, { basename });

if (deskCaseFrame) {
  let activePath = location.pathname;
  router.subscribe(({ location: current }) => {
    if (current.pathname === activePath) return;
    activePath = current.pathname;
    window.scrollTo({ top: 0, behavior: "instant" });
    window.parent.postMessage({ type: "desk:case-route", path: activePath }, location.origin);
  });
}
