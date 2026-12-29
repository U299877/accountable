# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

- **Surfaces:** dark mode keeps the brand skill's page `#04232E` and Sea Mist `#CDD8DB` ink, but not its black panels. Clarity and good contrast come ahead of strict adherence to the brand colors, so panels and cards are a step lighter than the page, and dialogs, picker lists, chart tooltips and messages a step lighter again. The plan gives the exact colors, with their contrast.
- **Won:** in dark mode, Won becomes a Sea Mist block with Midnight text, because Midnight can't be seen on the dark page. This is the one exception to "a stage keeps its color everywhere", and the spec says so. The revenue line and the deals-won bars stay green.
- **Toggle:** a small round icon button at the bottom of the sidebar, which is on every page. It shows a moon in light mode and a sun in dark mode, with a label for screen readers.
- **Remembering the choice:** saved in the browser's own storage, not the database. No backend change, and the page opens in the right mode with no flash of light first. Another browser starts in light mode, and `npm run seed` and `npm run seed:empty` leave the choice alone.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works, is remembered after a reload, and that the page opens in dark mode with no flash of light.
3. The accessibility checks pass in dark mode on every screen, with its forms, dialogs and messages.
4. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
