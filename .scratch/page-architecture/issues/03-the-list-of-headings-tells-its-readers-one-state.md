# 03: The list of headings tells its readers one state

**What to build:** Possibly nothing yet: build this only when one of the triggers below comes. The list of headings (page/src/headings.ts) has three readers, the **Overview ruler**, the **Outline** and the heading jump keys, and each combines three sources to know what it shows: the list itself (`describesView()`, `describesDocument`, `complete`), `whenDocumentShown` (view.ts) and, for the ruler and the Outline, `whenWaitNoteChanges` (wait-note.ts). The deepening would have headings.ts follow the wait note itself and give its readers one state (no document, unreadable, being left, being built, listed and complete or not, with the reason the view changed) and one change event.

Spec: none (architecture review of the Outline, 2026-11-27)

**Blocked by:** None, but don't build it before a trigger below

**Status:** needs-triage

## Why not now

- **Little would go.** About 25 to 30 lines across the readers: the Outline's `waiting` and `ofDocument` and `waitNoteChanged`, the ruler's `waiting`, and both wait note subscriptions. What makes the Outline long stays: holding a reload's rows until the new list is complete (`holding`, `selectReadingPositionOnTake`, `takeReload`) is the Outline's own choice, as the ruler draws a partial list on purpose. Both still need `whenDocumentShown` for other reasons (the ruler to attach to the scroller, the Outline to close or hold, the jump keys to forget their last jump).
- **`describesView()` must stay a live check:** the view puts a reload's render in, lands it, and only then tells its `whenDocumentShown` listeners (view.ts), so a reader can see the new content with the old list. A state that changes only on events can't close that gap.
- **The Outline would gain a transition switch** to tell "a rebuild started" and "the wait note showed or hid" from one change event, about the size of what it loses.
- **"Being left"** is a fact about the view, not the headings; headings.ts importing wait-note.ts widens what the list means.

## Triggers to build it

- A fourth reader of the list of headings.
- Outline ticket 06 ("Listing headings..." while the list is built) multiplying the Outline's states.
- image-lightbox/05 needing the same hold-across-a-Reload as the Outline.
- A bug where the ruler and the Outline disagree on whether there is a document: today the ruler hides on `showsDocument()` and the Outline uses `describesDocument`, which differ for a file that can't be read (harmless now, since an error message doesn't scroll).

## If built

- [ ] headings.ts gives one state and one change event: no document, unreadable, being left (a wait note for a new document), being built, or listed (complete or not, with its `ShownReason`), and a live check that the state is of the content in view.
- [ ] The Outline and the overview ruler no longer listen with `whenWaitNoteChanges` nor read `showsDocument()` or `describesDocument`.
- [ ] Page tests (written first) in headings.test.ts: each state, and the change event for a wait note showing and hiding, Stop, a Reload and the empty window.
- [ ] outline.test.ts, outline-documents.test.ts, outline-full-screen.test.ts, the overview ruler's tests and heading-jumps.test.ts pass unchanged; if one has to change, say which and why.
- [ ] `npm run check` passes.
