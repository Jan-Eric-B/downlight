# 05: The Outline in full screen, and its place in Esc's order

**What to build:** In **Full screen** the **Outline** behaves as the settings flyout does there: opened with Ctrl+Shift+O while the title bar is hidden, it sits at the top of the screen; while it is open the bar stays shown; and Esc closes it before Find, Stop or full screen take the key.

Spec: [Outline](../../../outline/spec.md)

**Blocked by:** 02 (The Outline lists the headings and goes to one)

**Status:** closed

- [x] The Outline module tells listeners when it opens and closes; the title bar keeps itself shown in full screen while the Outline is open, as it does for the settings flyout (full screen spec, stories 20 and 21).
- [x] Opened while the bar is hidden, the flyout starts at the top of the screen; the sliding bar covers it while it shows rather than pushing it down (full screen spec, stories 47 and 48).
- [x] Esc's order: the open Outline takes Esc in the settings flyout's place, before Find, Stop and full screen. If image-lightbox/01 (one place owns Esc's order) is done, the Outline registers in that one list; otherwise Find's, Stop's and full screen's Esc listeners defer to the open Outline as they defer to the settings flyout today. Whichever of the two tickets lands second adapts to the first.
- [x] Page tests (written first): in full screen, Ctrl+Shift+O opens it at the top of the screen, and the bar shows while it is open and hides once it closes and nothing else keeps it; Esc with the Outline open closes it and leaves full screen, Find and a stoppable Wait note as they are; the next Esc goes on down the order.
- [x] `npm run check` passes.

## Notes

- **The interface added to the Outline** (`page/src/outline.ts`): `isOutlineOpen()`, for Find's and Stop's place in Esc's order. The open/close listener was first `whenOutlineToggles(listener)`, beside the settings flyout's `whenSettingsFlyoutToggles`, the title bar following each on its own; ticket 02's review note made both one signal of `page/src/title-bar-flyout.ts`: `whenTitleBarFlyoutToggles(listener)` runs the listener with whether a title bar flyout is open each time that changes (on closing, once the focus is where it goes), and `isTitleBarFlyoutOpen()` says it. Opening one flyout in the other's place changes nothing it tells, so the title bar keeps one boolean.
- **The flyout's place in full screen follows what the settings flyout does, not the letter of stories 47 and 48:** full screen ticket 04 decided the settings flyout hangs below the bar's own height in full screen, since the open flyout keeps the bar in view and the bar would otherwise cover its top. The Outline's stylesheet already hung it there (`--title-bar-height`, outline.css, now the shared title-bar-flyout.css), so only its comment changed: opened with Ctrl+Shift+O while the bar is hidden, the bar comes in and the Outline hangs from it, and never moves while it shows. happy-dom lays nothing out, so the place is a hand check, as the settings flyout's is.
- **Esc's order** (image-lightbox/01 is not built): the Outline's Esc moved from the flyout's own `keydown` listener, which stopped the key there, to a window listener, so it closes the Outline wherever the focus is: in the box, on the flyout while the box is disabled, or outside after a blur. Find's and Stop's (view.ts) listeners defer to `isOutlineOpen()`, full screen's (commands.ts) to `isTitleBarFlyoutOpen()` (the settings flyout or the Outline), and all three to an Esc already taken (`defaultPrevented`), so the order holds whichever listener runs first. Find's listener gained the `defaultPrevented` check, which only the Outline can trigger before it. Unlike the settings flyout, whose Esc does nothing with the focus outside it, the open Outline closes on that Esc too, as Find's bar does; the order is the same.
- **Tests:** `page/src/outline-full-screen.test.ts`. The Outline's shared window (`outline-test-support.ts`) now starts full screen too and has `pressF11` and `isFullScreenNow`. No existing test changed.
- **Hand checks left** (the real app): in full screen, Ctrl+Shift+O with the bar hidden brings the bar in and the Outline hangs under it without moving; Esc with the Outline open in full screen, with Find open and over a stoppable wait note.
- **Measuring** is skipped, as the owner deferred speed work.

## Comments

**2026-12-04, hand checks passed and closed.** The repo owner reports every hand check above done on the release build and found fine. The boxes are ticked and the ticket is closed.
