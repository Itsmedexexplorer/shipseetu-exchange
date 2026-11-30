import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    scrollToTopSelectors: ["[data-workspace-scroll]"],
    defaultPreloadStaleTime: 0,
    defaultViewTransition: typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: no-preference)").matches && {
        types: ({ fromLocation, pathChanged }) =>
          fromLocation && pathChanged ? ["workspace-page"] : false,
      },
  });

  return router;
};
