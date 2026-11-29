import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { useState } from "react";
import { Btn, Motif, Screen, TopBar } from "@/components/shilp/ui";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { endGuestPreview } from "@/lib/guest-preview.functions";
import { useT } from "@/lib/i18n";
import { useShilp } from "@/lib/shilp-store";

export const Route = createFileRoute("/logout")({
  head: () => ({
    meta: [
      { title: "Log out — ShipSeetu Exchange" },
      {
        name: "description",
        content: "Sign out of ShipSeetu Exchange and clear this device's saved craft data.",
      },
      { property: "og:title", content: "Log out of ShipSeetu Exchange" },
      { property: "og:description", content: "Sign out safely from this device." },
    ],
  }),
  component: LogoutScreen,
});

function LogoutScreen() {
  const { signOut, artisanName, guestPreview } = useShilp();
  const t = useT();
  const navigate = useNavigate();
  const [done, setDone] = useState(false);

  const confirm = async () => {
    if (guestPreview) {
      await endGuestPreview();
      signOut();
      window.location.replace("/");
      return;
    }
    if (isSupabaseConfigured()) await supabase.auth.signOut();
    signOut();
    setDone(true);
  };

  return (
    <Screen className="px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {!done ? <TopBar /> : null}

      <div className="animate-rise flex flex-1 flex-col justify-center py-10">
        <div className="grid h-16 w-16 place-items-center rounded-3xl bg-terracotta/12 text-terracotta">
          <LogOut size={28} />
        </div>
        <Motif className="mt-6" />
        <h1 className="mt-4 text-[2.1rem] leading-tight font-extrabold">
          {done ? t("logout.done") : t("logout.title")}
        </h1>
        <p className="mt-3 max-w-[20rem] text-[0.98rem] opacity-70">
          {done ? t("logout.doneBody") : t("logout.body")}
        </p>
        {!done ? <p className="mt-4 text-sm font-bold text-forest">{artisanName} ji</p> : null}
      </div>

      <div className="space-y-2 pb-8">
        {done ? (
          <Btn variant="forest" onClick={() => navigate({ to: "/", replace: true })}>
            {t("logout.back")}
          </Btn>
        ) : (
          <>
            <Btn onClick={confirm}>{t("logout.confirm")}</Btn>
            <Btn variant="outline" onClick={() => navigate({ to: "/profile" })}>
              {t("logout.stay")}
            </Btn>
          </>
        )}
      </div>
    </Screen>
  );
}
