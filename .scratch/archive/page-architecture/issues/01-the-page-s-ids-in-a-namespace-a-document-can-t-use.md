# 01: The page's ids in a namespace a document can't use

**What to build:** A prefactor with no change the reader sees. The core gives headings their anchors without GitHub's `user-content-` prefix (core/src/render.rs) and keeps raw HTML's `id` (core/src/sanitize.rs), so a **Document** can hold an element with the same id as one of the page's own: a heading "Outline" gets `id="outline"`, the Outline flyout's id. Today nothing goes wrong, but only because the page's elements come before the view in the page (the view's scroller is appended last, view.ts), so the ARIA references (`aria-controls` on the title bar buttons, the Outline box's `aria-activedescendant`) find the page's element first; `headingTarget` (view.ts) searches the view again when `getElementById` finds a page element; and the page holds duplicate ids. Give the page's own ids a reserved prefix that no heading anchor can produce, and make the sanitizer drop a raw HTML id that starts with it.

Spec: none (architecture review of the Outline, 2026-11-27)

**Blocked by:** None (can start immediately)

**Status:** closed

- [x] Every id the page gives its own elements starts with the reserved prefix, named once in the page with a comment saying why (today outline.ts: `outline`, `outline-list`, `outline-row-N`; settings-flyout.ts: `settings-flyout`).
- [x] The core drops an `id` from raw HTML when it starts with the reserved prefix, named once in the core; rendered heading and footnote ids are unchanged.
- [x] Core tests (written first): a raw `<div id="downlight:outline">` loses its id, and a heading "Outline" keeps `id="outline"`.
- [x] A page test (written first): with headings "Outline", "Outline list" and "Outline row 0" in the document, the title bar button's `aria-controls` and the box's `aria-activedescendant` name elements outside the document view. The existing test of a link to a heading named like a page element (outline.test.ts) still passes.
- [x] `headingTarget` finds a heading with `getElementById` and the view check alone, without the second search.
- [x] `npm run fixtures` gives no diff (no committed fixture has a prefixed raw id); if it does, review it.
- [x] `npm run check` passes.

## Notes

- **The prefix:** one with `:`, such as `downlight:`. comrak's anchorizer (0.59.0, `html/anchorizer.rs`) keeps only letters, marks, numbers, `-`, `_` and spaces, so a heading anchor never holds `:`, and footnote ids start with `fn`. ammonia's `attribute_filter`, already used in sanitize.rs, takes one more arm for `id`.
- **Rejected:** element references for ARIA (`ariaActiveDescendantElement` and the like) work in WebView2, but happy-dom 21 doesn't reflect them, so the page's tests could no longer check the references. Prefixing the document's own ids instead would change link resolution, the jump keys, the Outline, every fixture, Export and Copy as Markdown.
- **Collides with:** other changes to core/src/sanitize.rs (copy-as-markdown/05, right-to-left/01, image-lightbox/07): a small textual overlap only, so run it before or after them, not beside.

## Comments

**2026-12-04, closed.** Built in d241e81; the ticket has no hand checks.
