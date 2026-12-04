# 01: Alt+Down and Alt+Up step through the headings

**What to build:** Alt+Down goes to the next heading of the shown document and Alt+Up to the previous one, h1 to h4, from the **Reading position**, as a heading link scrolls to a heading but without adding a step to **History**, as F3 adds none. They need no Outline open: they are the first slice of the **Outline**'s spec.

Spec: [Outline](../../../outline/spec.md)

**Blocked by:** [ruler/01](../../overview-ruler/issues/01-heading-marks-beside-the-scroll-bar.md) (Heading marks beside the scroll bar), which builds the shared list of headings, h1 to h4 with an anchor id

**Status:** closed

- [x] Two commands in the page's command table, "Next heading" (Alt+Down) and "Previous heading" (Alt+Up), both repeating while held as Find next does, with no title bar button and no right-click menu entry.
- [x] Next heading goes to the first listed heading after the block at the reading position, not inside it; Previous heading goes to the last listed heading before it, so from inside a section it first returns to that section's heading. Both compare places in the document, not line numbers, as Find's first current match does.
- [x] Both read the shared list of headings only (h1 to h4 with an anchor id); h5, h6 and raw HTML headings without an id are never stepped to.
- [x] A heading inside a closed collapsed section (`details` without `open`) is skipped, and no section is opened.
- [x] Past the last or the first heading nothing happens: the view and History stay as they are, and nothing wraps round.
- [x] At the document's end, where the view can't scroll a heading to the top and the reading position stays short of it: while the view hasn't scrolled since the last jump, the next jump steps from the heading that jump went to, so repeated Alt+Down goes on through the last headings.
- [x] The view gains a way to scroll to a heading as a link does (the heading at the top, its landing checked as ADR 0003 asks) without joining History, beside `visitHeading`.
- [x] A new rendered fixture document, unless ruler/01 already added it: headings h1 to h6, two headings with the same text, a heading inside a list, a quote and a closed `details`, a raw HTML heading without an id, a heading with inline code and a link, and a long heading. Written with `npm run fixtures`, its diff reviewed.
- [x] Page tests (written first): Alt+Down and Alt+Up go to the next and previous heading; from inside a section Alt+Up returns to its heading first; h5, h6 and the raw HTML heading are skipped; a heading in a closed section is skipped and the section stays closed; past the ends nothing changes; at the document's end Alt+Down goes on to the next heading; Back after several jumps returns to where the last heading link left from, not to a jump.
- [x] `npm run check` passes.

## Notes

- **The fixture** is `core/tests/fixtures/headings.md`, added by ruler/01 with every case this ticket lists, so it is used as it is and nothing was written again.
- **The jumps** live in `page/src/heading-jumps.ts` (`goToNextHeading`, `goToPreviousHeading`, started by `startHeadingJumps` after `startHeadings`). They scroll through the view's new `jumpToHeading` (`page/src/view.ts`, beside `visitHeading`), which shares `visitHeading`'s scroll and landing but joins no History; every scroll to a heading now counts, so only the latest one lands, as a held key starts one per repeat. Where a heading lies against the reading position is `placeAgainst` in `reading-position.ts`, which Find's first current match now uses too; `headingsAround` in `headings.ts` turns it into the previous and next heading, and the Outline's section, by a binary search. The closed sections the jumps skip are `closedSectionsAround` in `reading-position.ts`, the walk that opening a heading's sections uses too.
- **Tests added in review** for "only the latest scroll lands": Alt+Down twice before the first jump lands ends on the second heading, and a jump while a heading link's scroll is landing wins; both fail without the count.
- **"The view hasn't scrolled since the last jump"** is read as the scroller's scroll top being the one the jump landed at (or the jump still landing). A reload, another document, Find, zoom or the reader's own scroll each end it, and the jump goes from the reading position again.
- **At the start of the document** (above its first block) a heading the document starts with counts as where the reader is, so the first Alt+Down goes to the heading after it rather than scrolling the document's top padding away. The spec doesn't say; decided here.
- **`npm run check`** passed in every step but Prettier's, which failed only on files in another agent's git worktree under `.claude/worktrees/` (not part of this change); Prettier passes on the repo without it. One full run had `overview-ruler-large.test.ts` fail once under load; it passed in two reruns of the page's tests.
- **Hand checks left** (the real app): repeated Alt+Down at the end of a long document with code blocks and images keeps stepping through the last headings (the review asked whether scroll anchoring, as blocks above the view are laid out, can move the scroll top a few pixels after a jump lands, so the next jump starts from the reading position again and repeats the same heading). Open question for the owner: Alt+Down and Alt+Up with the Outline open scroll the document behind it and leave the Outline's selection as it was; the spec says nothing about it.

## Comments

**2026-12-04, hand checks passed and closed.** The repo owner reports every hand check above done on the release build and found fine. The boxes are ticked and the ticket is closed.
