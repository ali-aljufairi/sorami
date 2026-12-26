# Sorami · 空見

The cloud kitten Mochi is the face of Sorami. The sky connects the wordmark, cloud silhouette, bell and paper plane. The experience starts with a real Japanese sound or word and gives learners a clear next step.

## Use the existing artwork

Use Mochi’s face for the navigation mark, browser icon and Apple touch icon. Use the full Mochi illustration to welcome a learner, offer help or celebrate an answer. The hello, think and cheer poses live in [public/mochi](lang-portal/frontend/public/mochi). Include meaningful alt text only where the picture adds information. Mochi respects reduced motion.

Reserve large blue fields and yellow actions for high-priority moments. In a session the Japanese text, audio button and response controls take priority. Keep illustrations clear of text, even on a narrow phone.

## Layout and type

Use the shared [tokens](lang-portal/frontend/styles/globals.css) for sky blue, sun yellow, text, background, status, borders, focus and spacing. Pick semantic colors for surfaces and text, including in dark mode. Outfit is self-hosted. Mark Japanese content with lang="ja" for Japanese fonts and pronunciation.

The header stays in place. Scroll the content below it. Navigation and command search open in the layout. Show selection with color and an underline. Never change the weight or fill, or add a rule at the side. Use a visible outline for keyboard focus and two-pixel corners for controls. Show each count once, inside the row or action it belongs to. Use text and icons alongside color for grading, warnings and access states.

Keep Today, Study and Review in the collapsible desktop sidebar. Practice, Tutor & tools, Library, Pinned and Recent start closed, including on deep links. Put the Mochi logo at the top of the sidebar, followed by the name and the width toggle. When collapsed, keep just Mochi and one icon per top-level link or group. Hovering or focusing the rail temporarily reveals the full panel over the lesson. Clicking a group reveals its links in place. Moving away restores the narrow rail. Only the width toggle changes the saved layout. Use sky-blue dividers in both themes. Study gives access to all ten activities. Offer up to three pins and three other recently opened activities in the sidebar and on the phone Study screen. Keep search, theme, sound and account controls in the header. Mochi floats in the lower-right corner with a speech bubble and opens a movable floating window for chat, navigation and outfit customization. Never resize the study surface when opening Mochi. Leave clearance for actions underneath, especially when reordering. On phones, use a persistent bottom dock with icons and short labels. Give Mochi a dedicated space at the right edge so the launcher leaves all lesson controls accessible. Keep the dock visible during chat and preserve the learner’s draft when switching. Avoid hamburger menus.

Keep the learner’s chosen accessories consistent across study screens. Show the next unlock and let learners preview locked items. Unlocks are permanent, and changing outfits costs no points.

Give Chat with Mochi the full workspace beside the sidebar, and hide the floating Mochi there. Keep the conversation, suggestions and composer in one readable column. Scroll the conversation independently so the message field stays within reach. Past chats open in a docked panel on the right, or over the conversation on a phone.

Use distinct cues for correct answers, wrong answers, retries and completion. A missed answer gets a short descending sound. A repeated mistake in the same introduction gets a gentler retry cue. Keep spoken Japanese audible and show the result in text even with the sound off.

## Copy and restraint

- Write labels that work alone. Leave out sublabels, eyebrows, slogans and explanatory strips. Put an optional explanation in a tooltip. Show helper text for errors, and keep consent, privacy, price and destructive-action wording visible.
- Use sentence case. Join facts with words or a comma, or give each its own column. Leave out separator dots and padded numbers.
- Use the same name for an activity in the sidebar, search, headings and settings.
- Use one filled button per view. Other actions are outlined or text buttons.
- Separate content with spacing and one divider. Leave out stat tiles, nested borders, colored side borders, shadows, gradients, pills and badges for the usual case.
- Make the whole row clickable when it leads somewhere.
- Keep tabs, filters and view choices in the URL so a reload or shared link restores them.
- Use a modal for a destructive confirmation or a short required input. Never open one modal from another. Notifications open below the header without blocking the page.

## Workflows to protect

- Visitors can listen and finish a full introductory lesson before creating an account. Make beginner and JLPT entry points visible.
- Onboarding should preserve earlier preferences. Save only changed fields. After a failed save keep the draft intact.
- The dashboard prioritizes reviews a learner can open. Leave real progress visible even if a plan expires.
- Practice should keep the same questions through a failed submission. Explanations, retries and the exit path must remain reachable on a phone.
- Provide keyboard access to navigation and activities through Command-K or Control-K. Name icon controls for assistive technology. Check at 320px, 390px and desktop widths.
