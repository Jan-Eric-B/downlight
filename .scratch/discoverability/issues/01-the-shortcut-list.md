# 01: The Shortcut list

**What to build:** The reader opens the **Shortcut list** with F1, or with "Shortcuts (F1)" at the bottom of the settings flyout: a panel over the document, titled "Shortcuts", that lists every command that has a shortcut, by every shortcut and mouse way it has, in the groups Document, File, View and Window, then an "In place" group for Find's Enter and Shift+Enter and for Esc. F1, Esc, its close button or a click outside close it, and a command's shortcut pressed while it is open closes it and runs the command. The empty window gains the line "Press F1 for shortcuts". The list is generated from the page's commands table, so a later command joins it with its shortcut.

Spec: [Discoverability](../spec.md)

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Page tests first (Vitest with happy-dom, through `fakeTheApp`), named for the behavior, failing before the logic exists. Cases: F1 opens and closes it; Esc, the close button and a pointer down outside close it; the settings flyout's link opens it and the flyout closes; opening it closes the Outline; Find stays open behind it and Esc closes the list first, then Find; Ctrl+F while it is open closes it and opens Find; the focus moves into it and returns where it was, or to the document after the flyout's link; Tab stays within it; the view doesn't scroll (`layOut`); it opens in the empty window, during a wait note and in Full screen without showing the title bar; the groups in order; Reload with F5 and Ctrl+R, Back with Alt+Left and the mouse back button, Zoom in once as Ctrl+Plus with Ctrl+wheel up; Export to HTML absent; the "In place" group; the empty window's F1 line.
- [ ] The commands table: a command with shortcuts names its group (Document, File, View or Window), and its types require one exactly then, so leaving a new command out of the list fails the type check. A shortcut can be marked as not listed: Zoom in's Ctrl+Shift+Plus and Ctrl+=, and BrowserBack and BrowserForward. Within a group, commands keep the table's order.
- [ ] A new command `shortcuts`, "Shortcuts", F1, toggling the list, in the Window group between Settings and Close. No title bar button and no right-click menu entry.
- [ ] The list writes shortcuts as the menu and the tooltips do (one formatting for all three), every listed shortcut of a command in the table's order, then its mouse ways: "Mouse back button", "Mouse forward button", "Ctrl+wheel up", "Ctrl+wheel down".
- [ ] A new page module owns the panel and its open state; it reads the listed commands, by group, through what the commands module exposes, never the table itself. The "In place" group is its one hand-written part: Enter and Shift+Enter in Find (next and previous match), and Esc (closes what is open, nearest first; stops a document on its way; leaves Full screen).
- [ ] The panel is modal and centered over the document: the document behind it is inert, the focus stays in it and the view doesn't move. A "Shortcuts" heading, a close button named "Close Shortcuts" with the tooltip "Close (Esc)" as Find's close button, then each group as a heading and a list of commands, each command's shortcuts as key labels. Its size doesn't follow the document's zoom; at most the window's size less a margin, its content scrolling inside it. It follows the theme and the accent color, and under forced colors uses the system's colors.
- [ ] Esc's order: the list is first, before the title bar flyouts, and closes the settings flyout and the Outline as it opens. The comment where the Lightbox goes says the Shortcut list comes before it too.
- [ ] Closing returns the focus where it was when the list opened, or to the document when that is gone or can't take it. A command's shortcut while it is open closes it, then runs the command; F1 only closes it.
- [ ] The settings flyout gets a "Shortcuts (F1)" link-styled button at its bottom, after its groups in Tab's order, running the `shortcuts` command.
- [ ] The empty window shows a third line under its hint: "Press F1 for shortcuts".
- [ ] Accessibility: the panel is a dialog named by its heading; each group a heading; each command and its shortcuts read as one item ("Reload: F5, Ctrl+R").
- [ ] Hand check in the release build: F1 everywhere listed above, the panel in both themes, with Amber and with Windows' accent, in a high contrast theme, at 200% zoom and in a small window; the settings flyout's link.
- [ ] `npm run check` passes.
