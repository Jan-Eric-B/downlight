# 03: Typing filters the Outline

**What to build:** Typing in the **Outline**'s filter box keeps only the headings whose text contains what the reader typed, ignoring case as **Find** does, so the reader finds a section by its name and Enter goes to it.

Spec: [Outline](../../../outline/spec.md)

**Blocked by:** 02 (The Outline lists the headings and goes to one)

**Status:** closed

- [x] The filter box is enabled and takes typing; a row is kept when its heading's text, folded as Find folds text (case, final sigma), contains the box's text folded the same way.
- [x] Kept rows keep their indentation; their parent headings are hidden.
- [x] After each change the first kept row is selected; Up, Down, Page Up, Page Down and Enter work on the kept rows as on the whole list.
- [x] None kept: the list shows "No headings match", as a live status, and Enter does nothing.
- [x] Clearing the box brings back the whole list with the reading position's heading selected again.
- [x] The keys that edit text (typing, Ctrl+A, Ctrl+C, Ctrl+V, Ctrl+Z) act in the box, as they do in Find's.
- [x] Each keystroke costs one pass over the headings' text plus the rows shown (only the rows near the list's view, as in ticket 02).
- [x] Page tests (written first): typing keeps the matching rows, ignoring case, parents hidden, indentation kept; the first match selected and Enter going to it; "No headings match"; clearing restores the list and the reading position's heading; Ctrl+A selects the box's text, not the document's.
- [x] `npm run check` passes.

## Notes

- **The folding** moved from `find.ts` to `page/src/fold.ts`: `foldCase` (case and final sigma, each character kept where it was) and `foldText` (that, with each kind of space a plain space, as Find folds its query and prose). Find's `searchable` is now built on them, and the Outline folds both the box's text and each heading's text with `foldText`. Its own module rather than an export of `find.ts`, which already imports `outline.ts` (to close it as Find opens).
- **The editing keys** needed no new code: the box is a plain text field, so the command table leaves Paste (Ctrl+V) and Copy as Markdown (Ctrl+Shift+C) to it (`leavesEditableFields`), the clean copy leaves its copy to the webview, nothing in the page takes Ctrl+A or Ctrl+Z, and the Outline's own key listener takes only Up, Down, Page Up, Page Down, Enter, Esc and Tab, never with Ctrl. The tests check that those keys stay unprevented in the box and ask the app nothing; happy-dom does no selecting of its own, so Ctrl+A selecting the box's text is a hand check in the real app.
- **One pass per keystroke:** each heading's text is folded once and kept in a `WeakMap` by its heading; a list that grows keeps its heading objects, so only the new headings are folded, and a rebuilt list has new ones, folded anew. A keystroke then runs one `includes` per heading and draws only the rows near the list's view; the rows are numbered by their place among the kept rows (`aria-setsize`, `aria-posinset`, the list's height), and identified by their heading's index, so the box's `aria-activedescendant` names another row when a change of the filter selects another heading.
- **"No headings match"** is a `role="status"` element after the list (a list box's children are its options), in the page from the start and empty while rows show, so a screen reader announces it when its text changes. Ticket 04's empty notes use the same element.
- **The box starts empty at each opening**, decided here: the spec keeps the filter across a reload of an open Outline (ticket 04) but remembers it nowhere else.
- **A list that grows while filtered** (a large document's) filters its new headings as they come and keeps the selected row's place; ticket 06 decides more.
- **Changed test:** `on opening, the heading of the section at the reading position is selected, and the filter box has the focus` checked the box's `aria-disabled="true"`, which this ticket drops; it now checks the box is neither read-only nor disabled.
- **Measuring** is skipped, as the owner deferred speed work.
- **`npm run check`** passes every step but Prettier's, which fails only on files in another agent's git worktree under `.claude/worktrees/` (not part of this change); Prettier passes on everything else. The steps after it were run one by one: rustfmt, ESLint, Clippy, tsc, cargo-deny, the notices and all tests (796 page tests, every Rust test).
- **Hand checks left** (the real app): Ctrl+A, Ctrl+C, Ctrl+V and Ctrl+Z in the box, an IME's composition in it, and a screen reader announcing "No headings match".

## Comments

**2026-12-04, hand checks passed and closed.** The repo owner reports every hand check above done on the release build and found fine. The boxes are ticked and the ticket is closed.
