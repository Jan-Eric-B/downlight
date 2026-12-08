# 05: Drops onto the page reach Downlight's drop target

**What to build:** A file or text dropped anywhere on a window's page opens, not only over the title bar. The page is drawn in windows of WebView2's own processes, and OLE looks for a drop target only on the window under the pointer and its ancestors in the same process, so ticket 03's targets, on the app's windows alone, took a drop only over the title bar. The fix puts Downlight's drop target on WebView2's windows too, revoked by WebView2's host window in the app (`Chrome_WidgetWin_0`) as it is destroyed, while those windows inside it are still there.

Spec: [Paste Markdown](../spec.md) (Text drops), [ADR 0007](../../../../docs/adr/0007-downlight-takes-drops-with-its-own-drop-target.md), tickets [03](03-downlight-s-own-drop-target-takes-file-drops.md) and [04](04-text-dropped-onto-a-window-shows-as-a-paste.md)

**Blocked by:** None (can start immediately)

**Status:** closed

- [x] The drop target goes on WebView2's windows inside the webview's container too (`app/src/platform/windows/drop_target.rs`), and WebView2's host window revokes them in its `WM_DESTROY`. A target left on a window that went first holds nothing of the app's.
- [x] ADR 0007 says why.
- [x] Hand checks in the release build:
  - [x] A `.md` file from Explorer dropped onto the middle and the bottom of the page opens.
  - [x] Text dragged from another program and dropped onto the page opens as a paste.
  - [x] A selection dragged from Downlight onto its own window is refused (no-drop cursor).
  - [x] With a second window open, a drop onto each opens; after closing one, a drop onto the other still opens.
- [x] `npm run check` passes.

## Comments

**2026-12-04.** Found after ticket 03 closed: drops onto the page did nothing, and only the title bar took them. No automated test covers it, since `cargo test` can't create WebView2's windows or perform a drag, so the hand checks above are its only check; rerun them after any change to the drop target. Built; only the hand checks are left.

**2026-12-04.** A logged run with two windows showed the only window of the app inside the container is WebView2's host (`Chrome_WidgetWin_0`), destroyed 47 to 76 ms before its container, with nothing left inside the container by its `WM_DESTROY`. So the host revokes the targets on WebView2's windows, not the container, and the container's hook only lets go of what the targets share. The same run showed no window created or destroyed while a window stayed open.

**2026-12-08, hand checks passed and closed.** The repo owner reports the drop fix tested and working. The boxes are ticked and the ticket is closed.
