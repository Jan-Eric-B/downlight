# Discoverability

Status: ready-for-agent

## Problem Statement

I'm new to Downlight. I opened a Markdown file from Explorer and want to do the usual things: go back after following a link, make the text larger, find a word, open the file in my editor, jump to a section. The title bar's buttons tell me their shortcuts when I point at them, and the right-click menu lists most commands with their keys, but I have to think of right-clicking first. Some things can't be found from inside the app at all: Alt+Down and Alt+Up step through headings, F3 steps through Find's matches, Ctrl+wheel zooms, and the mouse's side buttons go back and forward. Nothing lists them. Back, which I need most after clicking a link to another document, has no button: a browser or File Explorer would show an arrow at the top left, and Downlight shows nothing there.

The review the v1 spec asked for before publishing ("is every command discoverable") found this. Every command is in the page's commands table, every button's tooltip and every menu entry already names its shortcut, and only the two heading jumps are reachable by a key alone, as the Outline spec chose. What's missing is a place that lists the keys, and a Back button.

## Solution

Two additions to the page, and a check with people afterwards:

- A **Shortcut list**: a panel over the document, titled "Shortcuts", that lists every command that has a shortcut, by every shortcut it has (its mouse ways too), in four groups (Document, File, View, Window), and a short "In place" group for keys that belong to one part of the window (Enter and Shift+Enter in Find, Esc). F1 opens it, and so does a "Shortcuts (F1)" link at the bottom of the settings flyout. F1, Esc, its close button or a click outside close it. It's generated from the commands table, so a later command joins it with its shortcut. The empty window adds one line pointing to it.
- A **Back button** at the left end of the title bar, before the logo, shown only while Back can go somewhere. Its tooltip is "Back (Alt+Left)". Forward stays in the right-click menu, on Alt+Right and on the mouse's forward button.
- A **check with first-time readers** before publishing: the owner and two or three people who have never used Downlight, each given tasks without hints, with the owner watching where they look first.

## User Stories

### The Shortcut list

1. As a reader, I want F1 to open a list of Downlight's shortcuts, so that I can learn the keys without hunting through menus.
2. As a reader, I want F1 to close the list again, so that the same key opens and closes it.
3. As a reader, I want Esc to close the list, so that it closes as everything else over the document does.
4. As a reader, I want a click outside the list to close it, so that I can get back to the document with the mouse.
5. As a reader, I want a close button on the list, named "Close (Esc)" on hover, so that I can close it without knowing a key.
6. As a reader, I want a "Shortcuts (F1)" link at the bottom of the settings flyout, so that I find the list where I look for how Downlight works.
7. As a reader, I want choosing that link to close the settings flyout and open the list, so that only one thing is open over the document.
8. As a reader, I want the list to show over the document without moving it, so that my reading position stays where it was.
9. As a reader, I want the list titled "Shortcuts", so that I know at once what it is.
10. As a reader, I want the shortcuts grouped as Document, File, View and Window, so that I find a key by what I want to do.
11. As a reader, I want Back, Forward, Reload, Find, Find next, Find previous, Outline, Next heading and Previous heading under Document, so that the keys for moving around the document are together.
12. As a reader, I want Open, Paste, Print, Copy as Markdown and Edit under File, so that the keys for files and copies are together.
13. As a reader, I want Zoom in, Zoom out, Reset zoom, Full width, Keep on top and Full screen under View, so that the keys for how the document looks are together.
14. As a reader, I want Settings, Shortcuts and Close under Window, so that the keys for the window itself are together.
15. As a reader, I want each command listed by the name the right-click menu and the tooltips use, so that I recognize it in all three places.
16. As a reader, I want every shortcut a command has, such as F5 and Ctrl+R for Reload, so that I can use the one I'm used to.
17. As a reader, I want a command's mouse ways listed beside its keys, such as the mouse's back button for Back and Ctrl+wheel for zoom, so that I learn those too.
18. As a reader, I want shortcuts written as Windows writes them (Ctrl+Alt+W, Alt+Left, Ctrl+Plus), as the menu and the tooltips write them, so that they read the same everywhere.
19. As a reader on a keyboard layout where Ctrl+Plus is typed differently, I want Zoom in listed once as Ctrl+Plus, not once for each layout's spelling, so that the list isn't cluttered with keys I don't need.
20. As a reader, I want the Browser Back and Browser Forward keys some keyboards have left out of the list, so that it shows keys every keyboard has.
21. As a reader, I want a command without a shortcut, such as Export to HTML, left out of the list, so that the list holds only shortcuts.
22. As a reader, I want an "In place" group listing Enter and Shift+Enter in Find for the next and previous match, so that I learn Find's own keys.
23. As a reader, I want that group to say what Esc does: closes what is open, nearest first; stops a document on its way; leaves Full screen, so that I know Esc is safe to press.
24. As a reader, I want the list to follow the theme and the accent color, so that it looks like the rest of Downlight.
25. As a reader who zoomed the document, I want the list at its normal size, as the title bar and flyouts are, so that zoom doesn't make it too large to fit.
26. As a reader with a small window, I want the list to scroll inside itself when it doesn't fit, so that every shortcut is still reachable.
27. As a keyboard reader, I want the focus in the list while it is open and back where it was when it closes, so that I can read it and carry on where I left off.
28. As a reader, I want the focus to go back to the document when I opened the list from the settings flyout, so that it doesn't land on a flyout that has closed.
29. As a reader, I want the document behind the list out of reach while the list is open, so that Tab and clicks don't wander into the document behind it.
30. As a reader, I want a command's shortcut pressed while the list is open to close the list and run the command, so that I can try a key I just read.
31. As a reader, I want F1 to work in the empty window, during a wait note, in Full screen and while Find is open, so that the list is there whenever I wonder about a key.
32. As a reader in Full screen with the title bar hidden, I want the list to open without bringing the bar back, so that it opens where I am.
33. As a reader with a screen reader, I want the list announced as a dialog named "Shortcuts", each group as a heading and each command with its shortcuts, so that I can browse it like any list.
34. As a reader under Windows' contrast themes, I want the list in the system's colors, so that it stays readable.
35. As a reader of a later version, I want a new command's shortcut in the list as soon as the command exists, so that the list never falls behind.

### The empty window

36. As a reader who opens Downlight with no document, I want a line in the empty window telling me F1 lists the shortcuts, so that I learn where the keys are listed from the first screen I see.
37. As a reader, I want the empty window to stay a launcher (Open, a drop or Paste, and that one line), so that it doesn't turn into a tutorial.

### The Back button

38. As a reader who followed a link to another document, I want a Back button at the top left, so that I can return the way a browser or File Explorer does.
39. As a reader who followed a heading link within a document, I want the Back button to appear too, so that I can return to where I was reading.
40. As a reader, I want the Back button to show only while Back can go somewhere, so that it doesn't take space or confuse me in a window with nowhere to go.
41. As a reader who went back to the start of History, I want the Back button to go away again, so that it never shows a button that does nothing.
42. As a reader, I want the button's tooltip to say "Back (Alt+Left)", as the other buttons name their keys, so that the button teaches me the key.
43. As a reader, I want the button to do what Alt+Left, the mouse's back button and Back in the right-click menu do, so that every way back goes to the same place.
44. As a reader, I want the button leftmost in the title bar, before the logo, where Windows' Settings and File Explorer put theirs, so that I find it where I expect it.
45. As a keyboard reader, I want to reach the Back button with Tab as I reach the other command buttons, so that I can use it without the mouse.
46. As a keyboard reader whose focus is on the Back button when it goes away, I want the focus put in the document, so that it isn't lost.
47. As a reader, I want a click on the Back button to leave the focus in the document, as the other title bar buttons do, so that the keys go on scrolling the document.
48. As a reader in Full screen, I want the Back button in the title bar when I reach for it at the top edge, so that Full screen loses nothing.
49. As a reader, I want Forward to stay in the right-click menu, on Alt+Right and on the mouse's forward button, without a button of its own, so that the title bar stays small.
50. As a reader with a screen reader, I want the button named "Back", so that it is announced like the menu entry.
51. As a reader whose Stop returned the window to where it was, I want the Back button to show as History says, so that it never offers a step that isn't there.

### The check with first-time readers

52. As the owner, I want two or three people who have never used Downlight to try a list of tasks without hints while I watch, so that I learn what a newcomer can't find before publishing.
53. As the owner, I want the tasks to cover each command group (go back after a link, make the text larger, open the file in an editor, find a word, jump to a section, keep the window on top, see the shortcuts), so that every kind of command is tried.
54. As the owner, I want to note where each person looked first and what they couldn't find, so that the fixes come from what people did, not what I expect.

## Implementation Decisions

- **Page only.** The Shortcut list, the empty window's line and the Back button are page changes. The app and the core don't change, no setting is added, no command or message between the page and the app changes, the contract samples stay as they are, and no dependency is added. F1 reaches the page as every key does, since the app turns WebView2's browser keys off.
- **The commands table drives the list.** Each command that has a shortcut also names its group in the Shortcut list (Document, File, View or Window). The table's types require a group exactly when a command has shortcuts, so a new command with a shortcut can't be left out of the list and the compiler, not a reviewer, says so. Within a group, commands keep the table's order. The table's order already gives the groups' orders above, except that the Shortcuts command goes in the Window group between Settings and Close.
- **Which shortcuts are listed.** A shortcut may be marked as not listed: Zoom in's Ctrl+Shift+Plus and Ctrl+= (the same key on other layouts) and the BrowserBack and BrowserForward keys. Every other shortcut of a command is listed, in the table's order, written as the menu and the tooltips write them (one formatting for all three). A command's mouse ways follow its keys: "Mouse back button" and "Mouse forward button" for Back and Forward, "Ctrl+wheel up" and "Ctrl+wheel down" for Zoom in and Zoom out.
- **The "In place" group.** The one hand-written part of the list, after the four command groups: Enter and Shift+Enter in Find (next and previous match), and Esc (closes what is open, nearest first; stops a document on its way; leaves Full screen). Kept to those keys; the Outline's and the flyouts' own keys aren't listed.
- **A new command.** `shortcuts`, labelled "Shortcuts", F1, opening the list or closing it. No title bar button and no right-click menu entry; it's in its own list, in the Window group.
- **The Shortcut list module.** A page module owns the panel and its open state. Its interface: open or close it (the command), and whether it is open. It reads the commands table through what the commands module exposes for it (each listed command's label, its listed shortcuts and mouse ways, by group), so it never reaches into the table's internals.
- **How it shows.** A modal panel centered over the document, the document behind it inert while it is open: the focus stays in the panel, Tab cycles within it, and the view doesn't move. A heading "Shortcuts", a close button ("Close (Esc)", as Find's close button), then the groups, each a heading and a list of commands, each command with its shortcuts as key labels. Its size doesn't follow the document's zoom, as the title bar's flyouts don't. It is at most the window's size less a margin, and its content scrolls inside it. It follows the theme and the accent color, and under forced colors uses the system's colors.
- **Opening and closing.** F1 toggles it. Esc, the close button, a pointer down outside it and F1 close it. Opening it closes the settings flyout and the Outline. A command's shortcut pressed while it is open closes it and runs the command; F1 only closes it. Closing returns the focus where it was when it opened, or to the document when that is gone or can't take it (as after the settings flyout's link, whose flyout closed as the list opened).
- **Esc's order.** The list takes its place first in Esc's order, before the title bar flyouts, and closes the settings flyout and the Outline as it opens; the one list of Esc's order says so, as for the others. Find stays open behind it. When the Lightbox lands, the Shortcut list goes before it too.
- **Everywhere F1 works.** In the empty window, during a wait note, while Find is open and in Full screen. In Full screen it opens over the document without showing the title bar.
- **The settings flyout's link.** A "Shortcuts (F1)" link-styled button at the bottom of the flyout, below its groups, reached with Tab after the last of them. It runs the `shortcuts` command.
- **The empty window.** A third line under its hint: "Press F1 for shortcuts". No other change.
- **Accessibility of the list.** A dialog named by its "Shortcuts" heading; each group a heading; each command and its shortcuts readable as one item ("Reload: F5, Ctrl+R").
- **The Back button.** The command button of Back, with Fluent UI System Icons' "arrow left" glyph at 16 px, placed first in the title bar, before the logo, and kept out of the drag region as the other buttons are. Unlike other command buttons, it is hidden rather than disabled while its command isn't available. A command button gains that as an option, so the hiding comes from Back's existing availability in the table. Tooltip "Back (Alt+Left)", accessible name "Back". Reached with Tab like the other command buttons, and a mouse press leaves the focus where it was. If it has the focus when it hides, the focus goes to the document. It shows in Full screen's sliding title bar too. With the native title bar (other systems until their ports) there is no button.
- **History changes are told.** The view tells a listener whenever History changes, also on a heading visit, which shows no new document. The commands module refreshes its buttons on it, as it does on a document shown, so Back's button appears after a heading link. Today the buttons refresh only on a document shown and on a settings change, which misses a heading visit.
- **Glossary.** **Shortcut list** was added in the grilling. Back's button needs no term: **Title bar** already covers its buttons and **History** what Back steps through.

## Testing Decisions

- **A good test** drives the page as a reader does and checks what a reader can observe: whether the list is open, its groups and their order, each command's name and shortcuts as shown, where the focus is, whether the document moved, whether the Back button shows, its tooltip and what a click on it does. It never reads the list module's state or the commands table directly. Names state the behavior, such as `F1 opens the shortcut list and F1 closes it` or `the back button appears after a heading link and goes away at the start of history`.
- **One seam: the page** (Vitest with happy-dom), through the existing fakes: `fakeTheApp` to show documents, follow links and step through History; keyboard events for F1, Esc, Tab and a command's shortcut while the list is open; clicks on the close button, outside the panel, on the settings flyout's link and on the Back button; `layOut` for the reading position staying put; the full screen helpers for the bar staying hidden.
- **Completeness is the compiler's.** The table's types make a command with a shortcut name its group, so no test enumerates the table. The tests check the list a reader sees: the groups in order, a few commands with every listed shortcut (Reload's two, Back's key and mouse button, Zoom in once as Ctrl+Plus with its wheel), Export to HTML absent, the "In place" group.
- **Cases for the list** include: F1 opens and closes it; Esc, the close button and a click outside close it; the settings flyout's link opens it and the flyout closes; opening it closes the Outline; Find stays open behind it and Esc closes the list first, then Find; a command's shortcut closes it and runs (Ctrl+F opens Find); the focus moves in and returns where it was, or to the document after the flyout's link; Tab stays within it; the view doesn't scroll; it opens in the empty window, during a wait note and in Full screen without the bar.
- **Cases for the empty window:** it shows the F1 line.
- **Cases for the Back button:** hidden in a new window; shown after a link to another document and after a heading link; a click goes back as Alt+Left does; hidden again at the start of History; tooltip "Back (Alt+Left)"; first in the bar, before the logo; reached with Tab; the focus goes to the document when it hides while focused; shown in Full screen's bar; shown after Stop as History says.
- **No app or core tests**: neither changes. The contract samples don't change.
- **Prior art:** `commands.test.ts` (shortcuts, menu entries, tooltips naming keys), `settings-flyout.test.ts` and `outline.test.ts` (opening and closing over the document, focus returning, a click outside), `esc.test.ts` (Esc's order), `title-bar.test.ts` (button groups, tooltips, Tab, focus on a press), `title-bar-full-screen.test.ts` (the bar in Full screen), `history.test.ts` (Back after a heading link), `view.test.ts` (the empty window).

## Out of Scope

- **A Forward button**, and Back and Forward as a pair of buttons.
- **The Shortcut list in the right-click menu** or as a title bar button: the menu is already long, and F1 plus the settings flyout's link are enough.
- **Changing shortcuts** (rebinding keys) from the list or anywhere else.
- **Help beyond the shortcuts**: a tour, tips on first start, or a user guide.
- **Searching or filtering the list.**
- **Listing the keys every list or text box has** (the Outline's Up, Down and Enter, the flyouts' arrows, Ctrl+A in a box).
- **The empty window teaching more** than the F1 line.
- **Changes to the app, the core, the settings or the contract.**

## Further Notes

- Decided in the grilling of 2026-12-04, which triaged discoverability/01 (the review stub from the v1 spec's Out of Scope, Later, "before publishing"). The review's first result, the table of every command with its shortcut, title bar button and menu entry, came from the commands table and showed that tooltips and menu entries already name every shortcut. Only the Shortcut list and the Back button were missing.
- Three tickets: the Shortcut list with the empty window's line, the Back button (independent of each other), and the check with first-time readers (needs a human, blocked by the first two and by the before-publishing features: image-lightbox, table-sorting, remote-images/01 and about/01). The check's notes go in its ticket, and what it finds becomes new tickets.
- Neither addition grows with a document's size, so nothing here needs measuring.
