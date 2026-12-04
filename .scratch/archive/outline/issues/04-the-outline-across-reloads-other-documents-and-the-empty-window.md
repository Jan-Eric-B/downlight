# 04: The Outline across reloads, other documents and the empty window

**What to build:** The **Outline** always lists the document the reader is reading, or says why it lists nothing. A **Reload** keeps it open with what the reader typed and chose; going to another document closes it; a document without headings, the empty window and a document still on its way each get their own words.

Spec: [Outline](../../../outline/spec.md)

**Blocked by:** 03 (Typing filters the Outline)

**Status:** closed

- [x] On a reload (`whenDocumentShown` with reason `reload`) an open Outline stays open, rebuilds its rows from the new list of headings, keeps the filter's text and keeps the selected heading by its id, or else selects the first kept row.
- [x] A new document or a return (reasons `shown` and `return`: a link, Back, Forward, Open, a drop, Paste) closes it, and so does a **Wait note** for a new document appearing.
- [x] The button, Ctrl+Shift+O and the menu entry always work: in a document whose list of headings is complete and empty the flyout says "No headings in this document"; in the empty window and while a Wait note for a new document shows it says "No document". In both the filter box is there but disabled, and the note is a live status.
- [x] Page tests (written first): a reload keeps it open, its filter and its selected heading, and shows a heading the reload added; a reload that removed the selected heading selects the first kept row; giving another document, Back and a Wait note close it; "No headings in this document"; "No document" in the empty window and during a Wait note.
- [x] `npm run check` passes.

## Notes

- **How the Outline learns of each change:** `whenDocumentShown` gives it the reason and the document (`reload` keeps it open; `shown` and `return` close it), and `whenWaitNoteChanges` (wait-note.ts, which the overview ruler already hears) closes it when a wait note shows. The app names a wait note only for a document the view doesn't show, never for a reload, so every wait note is one for a new document. When a wait note hides while the Outline is open (as after Stop), the Outline lists the document in view again.
- **A reload's rows are held** until the new list of headings is complete: the list is rebuilt from nothing after a reload, empty and incomplete at first and then a slice at a time (`headings.ts`), so adopting each slice would flash "No headings in this document" or drop the selection for a moment. Then the heading selected in the held rows, wherever the reader moved the selection meanwhile, is found in the new list by its id with one lookup. A row chosen while held goes to its heading by its id, in the new render. If the reload's version of the heading no longer matches the filter, or is gone, the first kept row is selected. A box the reader clears while the rows are held shows the held whole list with the selection kept, and selects the reading position's heading once the new list is taken: the held headings are gone from the view and can't be placed against the reading position. (A review simplified the first version, which took the new list as soon as it listed the selected heading, searching each slice once.)
- **The empty notes** reuse ticket 03's `role="status"` element, which is now emptied as the Outline closes, so each opening's note is a change a screen reader announces. "No document" takes precedence over "No headings in this document", which takes precedence over "No headings match"; a reload that leaves no headings keeps the filter's text in the disabled box.
- **The disabled box can't hold the focus**, so the flyout itself (`tabindex="-1"`, no focus ring) takes it while its box is disabled, and gives it back to the box when a reload brings headings back. Esc and the command work from there as from the box.
- **Decided here:** a window that shows why it can't show its document (a file that can't be read, `counts` null) says "No document" too, since nothing is rendered to list. The spec names only the empty window and a wait note. Whether there is a document comes from the list of headings itself (`describesDocument`, false for the empty window and for a document without counts), so the Outline reads it with the list it draws, whatever order the two hear of a new document in; a reload is always of a rendered document (a reload that can't read the file keeps the last render). A test covers the unreadable file.
- **Tests:** `page/src/outline-documents.test.ts`. The Outline's window and helpers moved from `outline.test.ts` to `page/src/outline-test-support.ts`, shared by both files, so neither passes 1000 lines; no test in `outline.test.ts` changed. The headings fixture's raw-HTML line map, which four test files had, is `HEADINGS_RAW_HTML` in `page/src/headings-fixture.ts`, and `landed` (a scroll's landing) is in `test-support.ts`. `readSentLater`, which the ruler's and the wait note's tests each had, moved to `test-support.ts` for the third user.
- **Not built here:** "Listing headings..." for a list still being built (ticket 06). An Outline opened while a reload's list is being rebuilt shows no rows and no note until the list's first slice; ticket 06's note covers that. Esc's order and full screen are ticket 05.
- **Hand checks left** (the real app): the disabled box's look in both themes and under high contrast; a screen reader announcing "No headings in this document" and "No document"; a save in the editor while the Outline is open, filtered, on a large document.
- **Measuring** is skipped, as the owner deferred speed work.
- **`npm run check`** passes every step but Prettier's, which fails only on files in another agent's git worktree under `.claude/worktrees/` (not part of this change); Prettier passes on everything else. The steps after it were run one by one: rustfmt, ESLint, Clippy, tsc, cargo-deny, the notices and all tests (808 page tests, every Rust test).

## Comments

**2026-12-04, hand checks passed and closed.** The repo owner reports every hand check above done on the release build and found fine. The boxes are ticked and the ticket is closed.
