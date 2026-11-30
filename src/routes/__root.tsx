import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  type ErrorComponentProps,
  Outlet,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useRef, type ReactNode } from "react";

import { toast, Toaster } from "sonner";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { publicConfigScript } from "@/integrations/supabase/public-config";

import appCss from "../styles.css?url";
import { ShilpProvider, useShilp, useShilpLanguage } from "../lib/shilp-store";
import { PhoneCanvas } from "../components/shilp/PhoneCanvas";

import { ErrorScreen } from "@/components/shilp/ErrorScreen";
import { AppearanceProvider } from "@/components/shilp/AppearanceProvider";
import { appearanceScript, useAppearance } from "@/lib/appearance";
import { httpErrorStatus } from "@/lib/http-errors";
import { useT } from "@/lib/i18n";

function NotFoundComponent() {
  const language = useShilpLanguage();
  return <ErrorScreen status={404} locale={language === "hi" ? "hi" : "en"} />;
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  const language = useShilpLanguage();
  const router = useRouter();
  return (
    <ErrorScreen
      status={httpErrorStatus(error)}
      locale={language === "hi" ? "hi" : "en"}
      onRetry={() => {
        void router.invalidate();
        reset();
      }}
    />
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "ShilpSetu — From Craft to Commerce in 60 Seconds" },
      {
        name: "description",
        content: "AI-powered catalog, fair pricing and buyer reach for Indian artisans.",
      },
      { property: "og:title", content: "ShilpSetu" },
      {
        property: "og:description",
        content: "From Craft to Commerce in 60 Seconds.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "ShilpSetu" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
  }),

  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: appearanceScript }} />
        <HeadContent />
        <script {...publicConfigScript()} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <AppearanceProvider>
        <ShilpProvider>
          <PhoneCanvas>
            {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
            <Outlet />
          </PhoneCanvas>
          <OrderActivityToasts />
          <ThemedToaster />
        </ShilpProvider>
      </AppearanceProvider>
    </QueryClientProvider>
  );
}

function OrderActivityToasts() {
  const { latestOrderEvents } = useShilp();
  const router = useRouter();
  const t = useT();
  const displayed = useRef(latestOrderEvents);
  useEffect(() => {
    if (displayed.current === latestOrderEvents) return;
    displayed.current = latestOrderEvents;
    if (!latestOrderEvents.length) {
      toast.dismiss("order-activity");
      return;
    }
    toast(t("orders.updates"), {
      id: "order-activity",
      description: latestOrderEvents.map((event) => t(`activity.${event}`)).join(" · "),
      action: {
        label: t("orders.open"),
        onClick: () => void router.navigate({ to: "/orders", search: {} }),
      },
    });
  }, [latestOrderEvents, router, t]);
  return null;
}

function ThemedToaster() {
  const { resolved } = useAppearance();
  return <Toaster position="top-center" richColors theme={resolved} />;
}
