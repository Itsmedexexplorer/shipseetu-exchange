import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Sparkles, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { AreaField, Btn, Field, Screen, Title, TopBar } from "@/components/shilp/ui";
import { useShilp } from "@/lib/shilp-store";
import { cleanText, hasListingDetails, LIMITS } from "@/lib/validate";

export const Route = createFileRoute("/_authenticated/edit")({
  head: () => ({
    meta: [
      { title: "Edit your listing — ShilpSetu" },
      {
        name: "description",
        content: "Change the title, story, category, material and tags before publishing.",
      },
      { property: "og:title", content: "Make it yours" },
      { property: "og:description", content: "You are always in control of the words." },
    ],
  }),
  component: EditScreen,
});

function EditScreen() {
  const { draft, patchDraft, guestPreview, ready } = useShilp();
  const navigate = useNavigate();
  const [tagInput, setTagInput] = useState("");
  const canSave = ready && hasListingDetails(draft.title, draft.description);

  const addTag = () => {
    const tag = cleanText(tagInput, LIMITS.tag).trim();
    if (!tag) return;
    if (draft.keywords.length >= 12) {
      toast.error("You can add up to 12 tags.");
      return;
    }
    if (draft.keywords.includes(tag)) {
      setTagInput("");
      return;
    }
    patchDraft({ keywords: [...draft.keywords, tag] });
    setTagInput("");
  };

  return (
    <Screen>
      <TopBar title="Listing" />
      <Title>Edit your draft</Title>
      <div className="px-5 pb-3">
        <Field
          label="Product origin"
          hint="Where was this piece made?"
          maxLength={LIMITS.location}
          value={draft.origin ?? ""}
          onChange={(event) => patchDraft({ origin: event.target.value })}
        />
      </div>

      <div className="space-y-5 px-5">
        <Field
          label="Title"
          required
          maxLength={LIMITS.title}
          value={draft.title}
          onChange={(e) => patchDraft({ title: e.target.value })}
        />
        <AreaField
          label="Description"
          required
          value={draft.description}
          onChange={(v) => patchDraft({ description: v })}
          rows={6}
          maxLength={LIMITS.description}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Category"
            maxLength={LIMITS.shortText}
            value={draft.category}
            onChange={(e) => patchDraft({ category: e.target.value })}
          />
          <Field
            label="Material"
            maxLength={LIMITS.shortText}
            value={draft.material}
            onChange={(e) => patchDraft({ material: e.target.value })}
          />
        </div>
        <Field
          label="Craft type"
          maxLength={LIMITS.craft}
          value={draft.craft}
          onChange={(e) => patchDraft({ craft: e.target.value })}
        />

        <div>
          <p className="text-sm font-semibold text-forest/80">Tags</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {draft.keywords.map((k) => (
              <span
                key={k}
                className="flex items-center gap-1.5 rounded-full bg-sage/25 px-3 py-1.5 text-sm font-bold text-forest"
              >
                {k}
                <button
                  aria-label={`Remove ${k}`}
                  onClick={() => patchDraft({ keywords: draft.keywords.filter((x) => x !== k) })}
                >
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <input
              value={tagInput}
              maxLength={LIMITS.tag}
              onChange={(e) => setTagInput(cleanText(e.target.value, LIMITS.tag))}
              onKeyDown={(e) => e.key === "Enter" && addTag()}
              placeholder="Add a tag"
              className="min-h-12 min-w-0 flex-1 rounded-xl border border-forest/25 bg-surface px-3.5 font-medium"
            />
            <button
              onClick={addTag}
              className="press rounded-2xl bg-forest px-5 font-bold text-ivory"
            >
              Add
            </button>
          </div>
        </div>

        {draft.photoId && draft.transcript.trim() && !guestPreview ? (
          <button
            type="button"
            onClick={() => void navigate({ to: "/processing" })}
            className="press flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-forest/25 text-sm font-bold"
          >
            <Sparkles size={16} aria-hidden="true" /> Rewrite from photo and story
          </button>
        ) : null}

        <p className="rounded-2xl bg-sand p-4 text-xs opacity-70">
          You're always in control. Review AI suggestions before publishing.
        </p>
      </div>

      <div className="mt-auto px-5 pt-8 pb-8">
        {!canSave && ready ? (
          <p id="draft-required" className="mb-2 text-sm text-forest/75">
            Add a title and description to continue.
          </p>
        ) : null}
        <Btn
          disabled={!canSave}
          aria-describedby={!canSave && ready ? "draft-required" : undefined}
          onClick={() => {
            if (!canSave) return;
            patchDraft({ title: draft.title.trim(), description: draft.description.trim() });
            toast.success("Changes saved");
            navigate({ to: "/costs" });
          }}
        >
          Save Changes
        </Btn>
      </div>
    </Screen>
  );
}
