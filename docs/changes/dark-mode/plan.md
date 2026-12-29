# Plan: dark mode

How to build `intent.md`. One attribute on `<html>`, `data-theme="dark"`, swaps the values of the color tokens in `theme.css`. Components name a color's role and never the mode. No new dependencies and no backend change.

**Status:** future work, planned on Dec 29, 2026. No code has been written.

## Agreed on top of the intent

- Pipeline cards are lighter than their column, not the page color.
- The sidebar stays Midnight in both modes.
- Switching mode in one tab switches every open tab in that browser.
- The brand skill's dark mode line is updated to the new surfaces.

## Files that change

**New**

- `frontend/src/lib/theme.ts` and `theme.test.ts`: reading, saving and applying the mode
- `frontend/src/components/ThemeToggle.tsx`: the button
- `e2e/theme.spec.ts`: the toggle, remembering the choice, and no flash
- Four screenshots in this folder: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`

**Changed**

- `frontend/src/theme.css`: tokens named by role, and one block of dark values
- `frontend/index.html`: sets the mode and loads the stylesheet before the first paint
- `frontend/src/main.tsx`: no longer loads the stylesheet
- `frontend/src/components/Sidebar.tsx`: holds the toggle
- About 20 other components and pages: color class names only, such as `bg-white` to `bg-panel`
- `frontend/src/app.test.tsx` and `e2e/accessibility.spec.ts`: more tests
- `docs/spec.md`, `docs/STATUS.md` and `.claude/skills/brand/SKILL.md`

**Not changed:** the backend, the database, the page layouts, `package.json` and the lint and test settings. Following the device's setting and a layout for phones stay out.

## Color roles

Midnight, white and the `-dark` shades each do several jobs today. Each job gets a token, so that it can change on its own:

- **page, panel, raised, card:** the surfaces. In light mode, panel and raised are white and card is the page color, as now
- **ink, quiet:** main and quieter text
- **solid:** Won and the chosen contact filter, with its own text color
- **tip:** messages and chart tooltips, which are Midnight in light mode and raised in dark
- **green-text, cerulean-text** and so on: colored small text, now called `-dark`, a name that would be wrong in dark mode
- **cerulean-strong, raspberry-strong, quiet-strong:** behind white text, the same in both modes
- **hover, overlay, shadow, scrollbar and earlier bars:** fixed or see-through colors, some of them outside `theme.css` today

Midnight stays as a brand color for the sidebar and for text on Sea Green, Marigold and Coral.

## Dark colors

Contrast is the lowest across the page, panels, raised surfaces and, for label colors, their own label background. Text needs 4.5 to 1, and field outlines and focus outlines need 3.

- **Surfaces:** page `#04232E`, panels and columns `#0B303D`, raised and cards `#143F4E`
- **Main text:** Sea Mist `#CDD8DB`, 7.8
- **Quieter text:** `#A9BDC4`, 5.8, and 4.8 on a hovered button
- **Green:** text `#3DDFB4` on label `#0A4A43`, 6.0
- **Marigold:** text `#FFCB66` on label `#4A3F1E`, 6.9
- **Coral:** text `#F9A78D` on label `#4F352F`, 5.8
- **Cerulean:** text `#6CC5E3` on label `#0C4A60`, 5.0. Also the focus outline, 5.8
- **Raspberry:** text `#FF94AB` on label `#54283A`, 5.4
- **Won and the chosen contact filter:** Sea Mist block with Midnight text, 8.3
- **Field outline:** `#7D929B` as now, 3.5. Hovered button `#1F4C5B`, hairlines `#1D4857`
- **Charts:** the revenue line is `#3DDFB4`. This month's deals-won bar stays Sea Green, and earlier months are `#0B8A6D`, 3.2 on the panel
- **The same in both modes:** the sidebar, Sea Green buttons, and white text on the strong shades

## Order of work

Each phase ends with `npm run check:quick` passing.

**Phase 1: Light mode, unchanged.**

1. Take screenshots of every screen, form, dialog, message and chart tooltip, on a temporary database with sample data. They're kept outside the repo, and your own records aren't used. Take them twice, to be sure that two runs match before relying on them.
2. Rename the tokens by role and move the last fixed colors into `theme.css`.
3. Take the screenshots again. No pixel should differ.

**Phase 2: Dark mode and the toggle.**

4. Add the dark values, with `color-scheme: dark` so that date pickers, select lists and scrollbars follow.
5. Write `theme.ts`. It listens for other tabs. If the browser blocks storage, the toggle still works until the page is reloaded.
6. Stop the flash. A short script in the head of `index.html` sets the mode, and a stylesheet link there replaces the import in `main.tsx`. Today the colors arrive with the app's JavaScript, after a white page. I checked that Vite serves the stylesheet that way.
7. Add the toggle, at the bottom of the sidebar and in view however far the page scrolls. It's named "Switch to dark mode" or "Switch to light mode".

**Phase 3: Proof and docs.**

8. Write the end-to-end tests, and run the accessibility checks in both modes. Fix what they find.
9. Check every screen by hand in both modes at 1024, 1440 and 1920 wide, including hover, dragging a card and native date pickers. Compare light mode with the first screenshots again, apart from the toggle.
10. Save the four screenshots, from sample data.
11. Update the docs. In `docs/spec.md`: a new requirement G9 for the toggle, dark mode out of "Not in the product", V2 to V5 and V9, the Won exception, and Testing. Also `docs/STATUS.md` and the brand skill.
12. Run `npm run check`, speed tests included.

## Risks

- **Light mode could shift during the renaming.** So Phase 1 is finished and compared before any dark color exists.
- **Moving the stylesheet could change the speed or order of loading.** So the speed tests and the no-flash test both cover it.
- **Automated checks miss hover colors and chart shapes.** So their contrast is worked out above, and step 9 checks them by eye.
- **The storage key is in two places,** `index.html` and `theme.ts`, because the first runs before the app. The reload test fails if they differ.
- **Faint bars.** In the open pipeline chart, the paler value bars are under 3 to 1 on dark panels, as some are on white today. Each has its figure beside it (V5).
- **Checking both modes makes the end-to-end tests longer.** Only the accessibility checks run twice. The other tests stay in light mode.

## Proof

**Unit tests (Vitest)**

- Starts light, and ignores an unknown saved value
- Saves and applies a change, and follows another tab
- Works with storage blocked
- The toggle's name changes with the mode

**End-to-end tests (Playwright)**

- A new browser starts in light mode, even on a computer set to dark
- The toggle works by mouse and keyboard, on every section, a record page and "not found"
- The choice survives a reload and `npm run seed`, and a second tab follows at once
- No flash: with dark saved and the app's JavaScript held back, the empty page is already dark. With the stylesheet held back too, nothing has been painted
- Won is a Sea Mist block with Midnight text in dark mode
- The accessibility checks and the keyboard outline test pass in both modes. New in both: "not found", an empty search, an open picker list, a message and a chart tooltip

**The intent's success criteria**

1. `npm run check` passes: step 12.
2. The toggle, the reload and no flash: `e2e/theme.spec.ts`.
3. Accessibility in dark mode: `e2e/accessibility.spec.ts`.
4. Screenshots in both modes: step 10.
