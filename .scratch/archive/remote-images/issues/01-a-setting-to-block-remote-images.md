# 01: A setting to block remote images

**What to build:** The reader can stop a document's remote images from loading, so opening a document never tells a server that it was read (tracking pixels, badges that log their requests).

Spec: none; the decisions are below. From the v1 spec's Out of Scope, Later ("before publishing").

**Blocked by:** None (can start immediately)

**Status:** closed

- [x] Decided with the owner (2026-12-08), in place of a grilling:
  - The default: off. Remote images load only once the reader switches them on.
  - A blocked image shows its alt text, as an image on a network share does. No placeholder and no way to load one document's images once (see Comments).
  - Enforced in the core: rendering leaves a blocked image's `src` out, and its remote `srcset` candidates, so the page never sees the address and nothing loads before the page runs. The content security policy stays as it is, since it can't follow a setting.
  - The switch: "Remote images" in the settings flyout's View group, under Overview ruler, with a tooltip. A change shows every window's document again at its reading position, as a change to its file does, and a document held behind one on its way reloads if Stop puts it back.
  - **Local images**, `data:` images and the **Network share** rules stay as they are.
- [x] Core: `RemoteImages` (`Load`, `Block`, blocked by default) passed to `render`; tests in `core/src/image.rs`.
- [x] App: `remoteImages` in the settings, the page's settings and `SettingChange`; the documents table keeps the choice every render starts with; tests in `app/src/settings.rs`, `app/src/settings/change.rs` and `app/src/documents/tests/settings.rs`.
- [x] Page: the checkbox; tests in `page/src/settings-flyout.test.ts`. Contract samples written again.
- [x] Glossary entry **Remote image**, README's Configuration table.
- [x] `npm run check` passes.

## Comments

**2026-11-20.** Stub from the v1 spec's Out of Scope list (Later), one of the two items to do before publishing. Not yet grilled.

**2026-12-08, built and closed.** The owner chose a setting, off by default, before the first release. Left for later, if readers ask: a notice when a document has blocked images, with a way to load them for that document once. Print and Export show the document as shown, so with the setting off they hold the alt text too.
