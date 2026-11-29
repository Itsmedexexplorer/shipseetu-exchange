# ShilpSetu design and UX

ShilpSetu keeps its original craft icon. Anek carries the wordmark, headings, and interface text across Latin, Devanagari, Tamil, Kannada, and Telugu. Hindi and Marathi share the Devanagari family.

| Color   | Use                                             |
| ------- | ----------------------------------------------- |
| Forest  | Wordmark, legible text, and the starting screen |
| Patina  | Quiet entry surfaces and selected navigation    |
| Ivory   | Browsing, inventory, and focused tasks          |
| Clay    | Primary actions and immediate feedback          |
| Saffron | A restrained accent for AI and selected details |

Dark mode uses deep forest surfaces, pale sage text, and warm clay accents. Product photos keep their original colors. Appearance follows the device by default and can be changed from the profile, sign-in page, or marketplace.

## Screen rules

- Give each screen one primary action. Use a visible label for its outcome, such as **Sign in**, **Add a photo**, or **Publish**.
- Keep field instructions in the field or next to it. Use focus, placement, and contrast to guide the next tap. Offer optional, short spoken guidance where it helps.
- Build in generous spacing, a visible keyboard focus state, and hit targets at least 44 px wide and tall for primary controls. Use round actions and flat sections.
- Use short press feedback and light state transitions. Respect reduced motion. Use the original craft icon in brand spots and product photos where they help someone decide.
- Give errors one clear description and a relevant recovery action. Keep user-facing details brief and retain the actual HTTP status.

## Entry flow

Start → introduction → language → role. Buyers and organisations can enter the public marketplace directly. Opening a private feature takes them through email or Google sign-in and returns them to the action. Artisans continue to private profile setup and the studio. Local development has an isolated guest preview for testing this journey.

## Device and listing flow

- **Phone.** Start with one large microphone control. Review or edit the transcript, add a photo, review the listing and price, then publish. Typing and using an original photo are available during the same flow.
- **Tablet.** Keep touch targets and the same order. Use extra width for wider previews, while the primary action stays easy to reach.
- **Desktop.** Lead with the marketplace. Give signed-in artisans an inventory with search and status filters. Offer file upload by default in the listing workflow. Keep account permissions consistent across devices.

## Further work

1. Validate recording and email or Google sign-in on actual Android and iOS devices. Review the Hindi guidance with artisans before extending local narration to the remaining languages.
2. Evaluate audio transcription with mixed-language craft terms, then test image edits against originals. Keep a review step before publishing.
3. Scope an account-owned staging environment for Google and email configuration, migration of existing ownership, and a full publish and inquiry test. Measure incomplete recordings, successful drafts, completed listings and recovery from failed AI calls.
