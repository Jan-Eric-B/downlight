# 01: One place owns Esc's order, and which overlays open together

**What to build:** A prefactor with one small change the reader sees (the settings flyout's Esc, below). Today Esc's order (the settings flyout or the **Outline**, Find, Stop, then **Full screen**) is spread over five keydown listeners, each asking the others whether they are open before it acts, and which overlays close each other is spread too: Find's `open()` calls `closeOutline()`, and `title-bar-flyout.ts` keeps the two title bar flyouts apart. Give both one owner: a single Esc listener that walks an ordered list of the overlays that take Esc, asking each whether it takes it now and giving the key to the first that does, and the same list saying which entries close which as they open. Each overlay registers itself with its place in the order instead of knowing the others. The **Lightbox** (ticket 02) then joins the list in one place, after the title bar flyouts and before Find.

Spec: [Image lightbox](../../../image-lightbox/spec.md) (Further Notes, and Implementation Decisions, "Esc"; stories 51 and 52)

**Blocked by:** None (can start immediately)

**Status:** closed

- [x] One listener owns Esc: it ignores a composing event, one with Ctrl, Alt, Shift or the Windows key held, and one already taken, and otherwise gives the key to the first entry in the order that takes it now, preventing its default.
- [x] The order is written down once, in that one place: the title bar flyout (the settings flyout or the Outline, never open together), the lightbox (named in a comment, ticket 02), Find, Stop, full screen.
- [x] Each entry registers whether it takes Esc now and how it closes. The settings flyout's Esc becomes window-wide, as the Outline's already is, so it closes the flyout wherever the focus is (story 51 needs this over the lightbox); its closing still returns the focus to the gear.
- [x] The settings flyout, the Outline, Find, Stop and full screen take Esc only through it: none of their listeners calls `isOutlineOpen`, `isFindOpen`, `isTitleBarFlyoutOpen` or `canStop`, or checks `defaultPrevented` on another feature's behalf.
- [x] Which overlays close each other as they open is data in the same list, not calls between features: opening Find closes the Outline (no `closeOutline()` in find.ts), and the settings flyout and the Outline close each other (title-bar-flyout.ts keeps no exclusion of its own).
- [x] view.ts no longer imports find.ts or outline.ts, and find.ts no longer imports outline.ts, so the import cycles view-find and view-outline are gone.
- [x] A held Esc's repeat still never switches full screen back (it switches on the app's answer), and Stop still goes on only while the Wait note can stop.
- [x] The existing tests of Esc's order (Find, the Wait note, full screen, the settings flyout, `outline-full-screen.test.ts`) pass unchanged, but for a settings flyout test that relied on Esc doing nothing with the focus outside the flyout; if one has to change, say which and why. A new test (written first): Esc closes the settings flyout with the focus outside it.
- [x] `npm run check` passes.

## Notes

- **The Outline landed first** (Outline ticket 05): it takes Esc first, in the settings flyout's place (the two are never open together), so this ticket's one list starts with the settings flyout or the Outline, then the lightbox, Find, Stop and full screen. Today the Outline's own Esc listens on the window and closes it wherever the focus is, and Find's and Stop's listeners defer to it with `isOutlineOpen()` (outline.ts), full screen's with `isTitleBarFlyoutOpen()` (title-bar-flyout.ts, either flyout), or to the key it took (`defaultPrevented`). The Outline registers in the one list in place of that; its test of Esc's order is `outline-full-screen.test.ts`.
- **Widened by the architecture review of the Outline (2026-11-27):** the Outline grew Esc to five listeners and added Find's direct call to close it, so the list now also owns which overlays close each other. Only the mechanism is widened here: the lightbox's own rules (Find, Open, Back, Forward, Paste and Edit close it; Keep on top, Full screen and the settings flyout leave it open) stay in ticket 02, stated against this list.
- **The import cycles are a smell, not a failure:** every import across them is called at run time, not while the modules evaluate. The view-find cycle predates the Outline.
- **Built (2026-11-27):** `page/src/esc.ts` owns the list (`ESC_ORDER`, with each entry's `closesAsItOpens`), the one listener, `takeEsc(place, taker, signal)` and `opening(place)`. `title-bar-flyout.ts` registers both title bar flyouts (Esc closes one as the reader closes it without a choice, so the settings flyout's focus still goes to the gear) and calls `opening` as one opens; Find registers in `startFind` and calls `opening("find")`; Stop registers in `startDocumentView`; full screen in `startCommands`. `closeOutline`, `isOutlineOpen` and view.ts's `canStop` are gone, as nothing calls them now. The lightbox joins with one line in `ESC_ORDER` where its comment is, and its rules of which entries close it go in the other entries' `closesAsItOpens`. One existing test changed: `full-screen.test.ts`'s "Esc with the settings flyout open and the focus outside it leaves full screen alone" relied on the flyout's Esc not hearing a key from outside it; it is now "... closes only the flyout" and checks that the flyout closed.- **Two behavior changes, kept on purpose** (the settings flyout's and the Outline's old listeners and Find's all ignored Ctrl, Alt and the Windows key but not Shift, and the settings flyout's took the key whatever came before it):
  - Shift+Esc no longer closes Find, the Outline or the settings flyout: the one listener ignores Shift, as it ignores the other modifiers.
  - The settings flyout no longer takes an Esc that a control inside it already took (`defaultPrevented`), and its Esc no longer stops the key's propagation.

## Hand checks

- In the app, with the settings flyout open, a click on its padding and then Esc closes it and puts the focus on the gear; in full screen, the same Esc leaves full screen alone.
- In full screen with Find open, a held Esc closes Find and leaves full screen alone, as its repeats never switch it; a held Esc without Find leaves full screen once.

## Comments

**2026-12-04, hand checks passed and closed.** The repo owner reports every hand check above done on the release build and found fine. The boxes are ticked and the ticket is closed.
