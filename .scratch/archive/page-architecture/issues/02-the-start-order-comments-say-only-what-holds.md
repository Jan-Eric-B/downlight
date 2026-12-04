# 02: The start-order comments say only what holds

**What to build:** Comments only, no change to behavior. page/src/main.ts and several `start*` functions say a page part must start before or after another, and some of those rules no longer hold, so a reader of the code keeps an order that nothing needs and can't tell it from the rules that matter. Check each rule against the code, keep and sharpen the ones that hold, and remove the rest.

Spec: none (architecture review of the Outline, 2026-11-27)

**Blocked by:** None (can start immediately)

**Status:** closed

- [x] Each order rule in main.ts and in the `start*` functions' comments is checked against the code, and kept, with the reason it holds, or removed.
- [x] Rules the review found to hold, kept: `startSettings` before every part that reads the settings as it starts (settings.ts throws otherwise); `startLayout` before `startDocumentView` (the first paint is at the zoom and width); every part that listens with `whenDocumentShown` before the view shows its first document (the listener isn't told of the document already shown); the settings flyout and the Outline after the title bar (`titleBarFlyout` sets the button's `aria-haspopup`, `aria-controls` and `aria-expanded` as it starts).
- [x] Rules the review found stale, checked and removed or reworded: `startHeadings` before the parts that read the list (headings.ts and main.ts: the ruler reads it a frame later, the Outline as it opens, the jump keys on a key, and `describesView()` guards a list of content the view no longer shows); Find before the overview ruler; Keep on top before the title bar.
- [x] No code changes; `npm run check` passes.

## Notes

- **Rejected by the same review:** one module that holds the start order and starts a chosen set of parts, for main.ts and the tests. Only the rules above hold, main.ts already keeps them, the tests start parts in other orders on purpose (copy-as-markdown.test.ts and title-bar-full-screen.test.ts start a part after a document is shown), and four parts return a stop function instead of taking a signal, so the module would cover only part of the calls. If a feature needs a part to start late, make `whenDocumentShown` tell a new listener of the document already shown, as `whenSettingsChange` does, rather than centralising the order.
- **The review's agent got one rule wrong** (it judged the flyouts' "after the title bar" a comment only); it was checked in the code. Check the others as carefully.
- **Built:** `startHeadings` before the parts that read the list was reworded, not removed: it still holds for the overview ruler, by one frame. Started first, the headings' `whenDocumentShown` listener asks for its frame before the ruler's asks for its redraw, so the redraw finds the first slice; the other way round the redraw finds the list unbuilt and the marks come a frame later. The Outline and the jump keys need no order. Esc's order (esc.ts) needs no start order either: an entry's turn is its place in the list.

## Comments

**2026-12-04, closed.** Built in d241e81 (comments only); the ticket has no hand checks.
