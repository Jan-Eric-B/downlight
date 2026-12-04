# 03: First-time readers check the commands

**What to build:** Before publishing, the owner and two or three people who have never used Downlight check whether a newcomer finds its commands. Each person gets a list of tasks and no hints while the owner watches; the owner notes where each looked first and what they couldn't find. What it finds becomes new tickets.

Spec: [Discoverability](../spec.md)

**Blocked by:** 01 (The Shortcut list), 02 (The Back button), image-lightbox/02 to 09, table-sorting/01 to 04, remote-images/01, about/01

**Status:** ready-for-human

- [ ] A task list covering each command group, written before the first session, for example: open a Markdown file from Explorer; follow a link to another document and go back; go to a section by its name; jump to the next section; find a word and step to its next match; make the text larger, then as it was; open the file in your editor; keep the window on top of another; fill the screen; open an image larger; sort a table; copy a part as Markdown; see which keyboard shortcuts there are.
- [ ] Sessions with the owner and two or three first-time readers, on the release build, each reader alone, with no hints. Note per task where they looked first, how they did it (button, right-click menu, a key, the Shortcut list) and whether they gave up.
- [ ] The notes summarized in this ticket's Results: each command reached easily, reached late, or not found.
- [ ] A new ticket for each fix the sessions call for, or a note here that none is needed.

## Comments

**2026-11-20.** Stub from the v1 spec's Out of Scope list (Later), one of the two items to do before publishing.

**2026-12-04.** Grilled and specced. The review's first result, the table of every command with its shortcut, title bar button and menu entry, came from the commands table: every tooltip and menu entry already names its shortcut, and only Next heading and Previous heading are reachable by a key alone, as the Outline spec chose. What was missing became tickets 01 (the Shortcut list) and 02 (the Back button); this ticket is the check with people that remains.
