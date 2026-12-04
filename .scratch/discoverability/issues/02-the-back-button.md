# 02: The Back button

**What to build:** A Back button at the left end of the title bar, before the logo, shown only while Back can go somewhere in the window's **History**: after a link to another document and after a heading link, and gone again at its start. Its tooltip is "Back (Alt+Left)", and it does what Alt+Left, the mouse's back button and Back in the right-click menu do. Forward keeps its menu entry, Alt+Right and the mouse's forward button, and gets no button.

Spec: [Discoverability](../spec.md)

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Page tests first (Vitest with happy-dom, through `fakeTheApp`), named for the behavior, failing before the logic exists. Cases: hidden in a new window; shown after a link to another document; shown after a heading link within the document; a click goes back as Alt+Left does; hidden again at the start of History; tooltip "Back (Alt+Left)" and accessible name "Back"; first in the bar, before the logo; reached with Tab; a mouse press leaves the focus where it was; the focus goes to the document when it hides while it has it; shown in Full screen's title bar; after a Stop, shown as History says; none with the native title bar.
- [ ] The view tells a listener whenever History changes, a heading visit included, which shows no new document. The commands module refreshes its buttons on it, as it does when a document is shown. Today a heading link adds a History step without refreshing them.
- [ ] A command button can be hidden rather than disabled while its command isn't available; Back's button is, so its showing comes from Back's existing availability in the commands table.
- [ ] The button is Back's command button with Fluent UI System Icons' "arrow left" glyph at 16 px, placed before the logo and kept out of the title bar's drag region, as the other buttons are. When it shows, the logo and the file name move right by one button; no slot is kept for it.
- [ ] Hand check in the release build: following a link to another document and a heading link shows it, Back to the start hides it, both themes, a high contrast theme, Full screen's sliding bar, the snap layouts flyout still on the maximize button.
- [ ] `npm run check` passes.
