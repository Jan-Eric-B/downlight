import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { HEADINGS_RAW_HTML } from "./headings-fixture";
import { startLinks } from "./links";
import { OUTLINE_ROW_HEIGHT } from "./outline";
import {
  closeOutlineWindow,
  ctrlShiftO,
  filterBox,
  FIXTURE_ROWS,
  flyout,
  isFindBarOpen,
  isOpen,
  lastMenu,
  layOutWithList,
  listBox,
  note,
  openOutlineWindow,
  outlineButton,
  press,
  pressOutlineButton,
  readInTurn,
  rowNamed,
  rowNames,
  rows,
  scrollList,
  sections,
  selected,
  showAt,
  spyOnDocumentScrolls,
  typeInFilter,
} from "./outline-test-support";
import {
  askedOfTheApp,
  landed,
  menuEntryOf,
  scroller,
  settle,
  spyOnHeadingScrolls,
  tell,
  titleBarButton,
  titleBarButtonRow,
} from "./test-support";
import { canStepThroughHistory, DOCUMENT_VIEW_SELECTOR } from "./view";

// The Outline (Outline ticket 02): a flyout under its title bar button that lists the shown
// document's headings, h1 to h4, with the heading at the reading position selected, and goes to
// the one the reader chooses as a heading link does. Its window and the fixture's lines are
// described in outline-test-support.ts.

beforeEach(openOutlineWindow);

afterEach(closeOutlineWindow);

// The button, the shortcut and the menu entry.

test("the Outline button comes first, in a group of its own before Open and Edit, and its tooltip names Ctrl+Shift+O", async () => {
  await showAt(1);
  expect(titleBarButtonRow().slice(0, 5)).toEqual([
    "Outline",
    "|",
    "Open",
    "Edit",
    "|",
  ]);
  expect(outlineButton().title).toBe("Outline (Ctrl+Shift+O)");
  expect(outlineButton().getAttribute("aria-expanded")).toBe("false");
});

test("the button opens the Outline under it, shown pressed, and again closes it", async () => {
  await showAt(1);
  expect(isOpen()).toBe(false);

  pressOutlineButton();
  expect(isOpen()).toBe(true);
  expect(outlineButton().getAttribute("aria-expanded")).toBe("true");
  expect(outlineButton().getAttribute("aria-controls")).toBe(flyout().id);
  expect(flyout().closest(".title-bar")).toBeNull();

  pressOutlineButton();
  expect(isOpen()).toBe(false);
  expect(outlineButton().getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(outlineButton());
});

test("a click on the button, which leaves the focus where it was, opens the Outline, and a click again closes it with the focus back there", async () => {
  await showAt(1);
  expect(document.activeElement).toBe(scroller());

  outlineButton().click();
  expect(isOpen()).toBe(true);
  expect(document.activeElement).toBe(filterBox());

  outlineButton().click();
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(scroller());
});

test("Ctrl+Shift+O opens the Outline and closes it again, the focus back in the document", async () => {
  await showAt(1);
  expect(ctrlShiftO().defaultPrevented).toBe(true);
  expect(isOpen()).toBe(true);
  expect(document.activeElement).toBe(filterBox());

  ctrlShiftO();
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(scroller());
});

test("the right-click menu has Outline after Find, with its shortcut, and choosing it opens the Outline", async () => {
  await showAt(1);
  document.body.dispatchEvent(
    new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
  );
  await settle();
  const menu = lastMenu();
  const ids = menu.flatMap((entry) =>
    entry.kind === "command" ? [entry.id] : [],
  );
  expect(ids.indexOf("outline")).toBe(ids.indexOf("find") + 1);
  expect(menuEntryOf(menu, "outline")).toEqual({
    kind: "command",
    id: "outline",
    label: "Outline",
    shortcut: "Ctrl+Shift+O",
    enabled: true,
  });

  await tell("menu-command", "outline");
  expect(isOpen()).toBe(true);
});

// The rows.

test("the Outline lists the headings from h1 to h4 in document order, each named with its level, and none for h5, h6 or a raw HTML heading", async () => {
  await showAt(1);
  outlineButton().click();
  expect(rowNames()).toEqual(FIXTURE_ROWS);
  expect(listBox().getAttribute("aria-label")).toBe("Headings");
  expect(filterBox().getAttribute("aria-controls")).toBe(listBox().id);
  expect(filterBox().getAttribute("aria-expanded")).toBe("true");
});

test("a row shows its heading's plain text, inline code and links as text, with its full text as its tooltip", async () => {
  await showAt(1);
  outlineButton().click();
  const trim = rowNamed("The --trim option and the guide, level 2");
  expect(trim.textContent).toBe("The --trim option and the guide");
  expect(trim.title).toBe("The --trim option and the guide");
  const long = rows().at(-1);
  expect(long?.title).toBe(
    "A long heading that goes on and on about the many ways of keeping a lamp lit through a long and windy night",
  );
  expect(long?.textContent).toBe(long?.title);
});

test("the rows are indented by their heading's level", async () => {
  await showAt(1);
  outlineButton().click();
  const levels = rows().map((row) => row.dataset.level);
  expect(levels).toEqual(["1", "2", "3", "4", "2", "3", "2", "3", "2", "2"]);
});

// The selection on opening.

test("on opening, the heading of the section at the reading position is selected, and the filter box has the focus", async () => {
  // The paragraph under "Cotton wicks", on line 11.
  await showAt(11.5);
  ctrlShiftO();
  expect(selected()).toBe("Cotton wicks, level 3");
  expect(document.activeElement).toBe(filterBox());
  expect(filterBox().placeholder).toBe("Filter headings");
  expect(filterBox().getAttribute("aria-label")).toBe("Filter headings");
  expect(filterBox().readOnly).toBe(false);
  expect(filterBox().disabled).toBe(false);
  expect(filterBox().hasAttribute("aria-disabled")).toBe(false);
});

test("on opening at the second of two headings with the same text, that one is selected", async () => {
  await showAt(25);
  ctrlShiftO();
  expect(selected()).toBe("Wicks, level 2");
  expect(rows().indexOf(rowNamed("Wicks, level 2", 1))).toBe(
    rows().findIndex((row) => row.getAttribute("aria-selected") === "true"),
  );
});

test("past the h5 and h6, the h4 they follow is still the selected section", async () => {
  await showAt(21.5);
  ctrlShiftO();
  expect(selected()).toBe("Braided cotton, level 4");
});

test("before the first heading, the first row is selected", async () => {
  // The view's top is above the h1 on line 1, as the document's padding puts it.
  await showAt(0.5);
  ctrlShiftO();
  expect(selected()).toBe("Keeping lamps, level 1");
});

// The keys.

test("Up and Down move the selection by a row, stopping at the ends", async () => {
  await showAt(9);
  ctrlShiftO();
  expect(selected()).toBe("Cotton wicks, level 3");
  expect(press("ArrowDown").defaultPrevented).toBe(true);
  expect(selected()).toBe("Braided cotton, level 4");
  press("ArrowUp");
  press("ArrowUp");
  press("ArrowUp");
  expect(selected()).toBe("Keeping lamps, level 1");
  press("ArrowUp");
  expect(selected()).toBe("Keeping lamps, level 1");
  for (let step = 0; step < 12; step++) press("ArrowDown");
  expect(selected()).toBe(FIXTURE_ROWS.at(-1));
});

test("Page Up and Page Down move the selection by the list's height, stopping at the ends", async () => {
  // A list three rows high.
  await showAt(1, 3);
  ctrlShiftO();
  expect(press("PageDown").defaultPrevented).toBe(true);
  expect(selected()).toBe(FIXTURE_ROWS[3]);
  press("PageDown");
  expect(selected()).toBe(FIXTURE_ROWS[6]);
  press("PageDown");
  expect(selected()).toBe(FIXTURE_ROWS[9]);
  press("PageDown");
  expect(selected()).toBe(FIXTURE_ROWS[9]);
  press("PageUp");
  expect(selected()).toBe(FIXTURE_ROWS[6]);
  press("PageUp");
  press("PageUp");
  press("PageUp");
  expect(selected()).toBe(FIXTURE_ROWS[0]);
});

// The filter (Outline ticket 03).

test("typing keeps the rows whose heading's text contains it, ignoring case, their parents hidden and their indentation kept", async () => {
  await showAt(1);
  ctrlShiftO();
  typeInFilter("WICKS");
  expect(rowNames()).toEqual([
    "Wicks, level 2",
    "Cotton wicks, level 3",
    "Wicks, level 2",
    "Wicks in a list, level 3",
  ]);
  expect(rows().map((row) => row.dataset.level)).toEqual(["2", "3", "2", "3"]);

  typeInFilter("cotton");
  expect(rowNames()).toEqual([
    "Cotton wicks, level 3",
    "Braided cotton, level 4",
  ]);
  expect(rows().map((row) => row.dataset.level)).toEqual(["3", "4"]);
  expect(note()).toBe("");
});

test("the filter matches a heading's plain text, inline code and links included", async () => {
  await showAt(1);
  ctrlShiftO();
  typeInFilter("--TRIM OPTION AND THE G");
  expect(rowNames()).toEqual(["The --trim option and the guide, level 2"]);
});

test("a word-final sigma in the filter or a heading matches any other sigma, as in Find", async () => {
  readInTurn(() =>
    Promise.resolve(
      `<h2 id="odos" data-sourcepos="1:1-1:7">ΟΔΟΣ</h2>\n<h2 id="odos-1" data-sourcepos="3:1-3:7">οδος</h2>\n<h2 id="road" data-sourcepos="5:1-5:7">Road</h2>`,
    ),
  );
  await showAt(1);
  ctrlShiftO();
  typeInFilter("οδοσ");
  expect(rowNames()).toEqual(["ΟΔΟΣ, level 2", "οδος, level 2"]);
  typeInFilter("ΟΔΟς");
  expect(rowNames()).toEqual(["ΟΔΟΣ, level 2", "οδος, level 2"]);
});

test("after each change the first kept row is selected, and Enter goes to it", async () => {
  // At the second "Wicks", which is selected on opening.
  await showAt(25);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });
  ctrlShiftO();
  typeInFilter("oil");
  expect(selected()).toBe("Oil in a quote, level 2");
  typeInFilter("oil in a c");
  expect(selected()).toBe("Oil in a closed section, level 3");
  typeInFilter("oil");
  expect(selected()).toBe("Oil in a quote, level 2");

  expect(press("Enter").defaultPrevented).toBe(true);
  await landed();
  expect(scrolledTo().at(-1)).toBe("oil-in-a-quote");
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(scroller());
  expect(canStepThroughHistory("back")).toBe(true);
});

test("when a change of the filter selects another heading, the box names another row, so a screen reader announces it", async () => {
  await showAt(1);
  ctrlShiftO();
  typeInFilter("wicks");
  expect(selected()).toBe("Wicks, level 2");
  const named = filterBox().getAttribute("aria-activedescendant");

  typeInFilter("cotton");
  expect(selected()).toBe("Cotton wicks, level 3");
  expect(filterBox().getAttribute("aria-activedescendant")).not.toBe(named);
});

test("Up and Down move through the kept rows only, stopping at their ends, and Enter goes to the one selected", async () => {
  await showAt(1);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });
  ctrlShiftO();
  typeInFilter("wicks");
  press("ArrowUp");
  expect(selected()).toBe("Wicks, level 2");
  press("ArrowDown");
  expect(selected()).toBe("Cotton wicks, level 3");
  press("ArrowDown");
  press("ArrowDown");
  press("ArrowDown");
  expect(selected()).toBe("Wicks in a list, level 3");
  press("ArrowUp");
  expect(selected()).toBe("Wicks, level 2");
  press("Enter");
  await landed();
  expect(scrolledTo().at(-1)).toBe("wicks-1");
});

test("Page Up and Page Down move through the kept rows by the list's height", async () => {
  // A list three rows high.
  await showAt(1, 3);
  ctrlShiftO();
  typeInFilter("wicks");
  press("PageDown");
  expect(selected()).toBe("Wicks in a list, level 3");
  press("PageDown");
  expect(selected()).toBe("Wicks in a list, level 3");
  press("PageUp");
  expect(selected()).toBe("Wicks, level 2");
  expect(rows().indexOf(rowNamed("Wicks, level 2", 0))).toBe(
    rows().findIndex((row) => row.getAttribute("aria-selected") === "true"),
  );
});

test("a click on a kept row goes to its own heading", async () => {
  await showAt(1);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });
  ctrlShiftO();
  typeInFilter("in a");
  expect(rowNames()).toEqual([
    "Wicks in a list, level 3",
    "Oil in a quote, level 2",
    "Oil in a closed section, level 3",
  ]);
  rowNamed("Oil in a closed section, level 3").click();
  await landed();
  expect(scrolledTo().at(-1)).toBe("oil-in-a-closed-section");
  expect(document.querySelector("details")?.open).toBe(true);
});

test("with no heading kept, the list says No headings match as a live status, and Enter does nothing", async () => {
  await showAt(11.5);
  const scrolls = spyOnDocumentScrolls();
  ctrlShiftO();
  typeInFilter("lantern");
  expect(rows()).toEqual([]);
  expect(note()).toBe("No headings match");
  expect(filterBox().hasAttribute("aria-activedescendant")).toBe(false);

  press("Enter");
  press("ArrowDown");
  press("PageDown");
  await landed();
  expect(isOpen()).toBe(true);
  expect(scrolls()).toBe(0);
  expect(canStepThroughHistory("back")).toBe(false);

  typeInFilter("wick");
  expect(note()).toBe("");
  expect(selected()).toBe("Wicks, level 2");
});

test("clearing the box brings back the whole list, with the reading position's heading selected again", async () => {
  // The paragraph under "Cotton wicks", on line 11.
  await showAt(11.5);
  ctrlShiftO();
  typeInFilter("oil");
  press("ArrowDown");
  typeInFilter("");
  expect(rowNames()).toEqual(FIXTURE_ROWS);
  expect(selected()).toBe("Cotton wicks, level 3");
  expect(note()).toBe("");
});

test("Ctrl+A in the filter box is the box's, to select its text, not the document's", async () => {
  await showAt(1);
  ctrlShiftO();
  typeInFilter("wick");
  document.getSelection()?.removeAllRanges();
  const event = press("a", { ctrlKey: true, code: "KeyA" });
  expect(event.defaultPrevented).toBe(false);
  expect(document.getSelection()?.toString()).toBe("");
  expect(document.activeElement).toBe(filterBox());
  expect(isOpen()).toBe(true);
});

test("Ctrl+C, Ctrl+V, Ctrl+Z and Ctrl+Shift+C in the filter box are the box's", async () => {
  await showAt(1);
  ctrlShiftO();
  typeInFilter("wick");
  for (const [key, shiftKey] of [
    ["c", false],
    ["v", false],
    ["z", false],
    ["C", true],
  ] as const) {
    const event = press(key, {
      ctrlKey: true,
      shiftKey,
      code: `Key${key.toUpperCase()}`,
    });
    expect(event.defaultPrevented, key).toBe(false);
  }
  await settle();
  expect(askedOfTheApp()).not.toContain("paste_clipboard");
  expect(askedOfTheApp()).not.toContain("copy_markdown");
  expect(isOpen()).toBe(true);
  expect(filterBox().value).toBe("wick");
});

test("typing and the editing keys Home, End and Space stay in the box", async () => {
  await showAt(1);
  ctrlShiftO();
  for (const key of ["w", " ", "Home", "End", "Backspace", "Delete"])
    expect(press(key).defaultPrevented, key).toBe(false);
  expect(isOpen()).toBe(true);
});

// Choosing a heading.

test("Enter goes to the selected heading, closes the Outline with the focus in the document, and Back returns", async () => {
  await showAt(9);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });
  ctrlShiftO();
  press("ArrowDown");
  press("ArrowDown");
  expect(selected()).toBe("Wicks, level 2");
  expect(press("Enter").defaultPrevented).toBe(true);
  await landed();
  expect(scrolledTo().at(-1)).toBe("wicks-1");
  expect(isOpen()).toBe(false);
  expect(outlineButton().getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(scroller());
  expect(canStepThroughHistory("back")).toBe(true);

  press("ArrowLeft", { altKey: true });
  await landed();
  expect(scrolledTo().at(-1)).toBe("cotton-wicks");
  expect(canStepThroughHistory("back")).toBe(false);
});

test("a click on a row goes to its heading and closes the Outline, each of two headings with the same text to its own", async () => {
  await showAt(1);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });
  outlineButton().click();
  rowNamed("Wicks, level 2", 1).click();
  await landed();
  expect(scrolledTo().at(-1)).toBe("wicks-1");
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(scroller());

  outlineButton().click();
  rowNamed("Wicks, level 2", 0).click();
  await landed();
  expect(scrolledTo().at(-1)).toBe("wicks");
});

test("a link to the id of the page's own Outline scrolls to nothing, as no element of the document can have that id", async () => {
  readInTurn(() =>
    Promise.resolve(
      [
        '<p data-sourcepos="1:1-1:34"><a href="#downlight:outline">The Outline</a></p>',
        // The core drops a raw HTML id that starts with the page's prefix, so this one has none.
        '<div data-sourcepos="3:1-3:30">A raw element made to look like the Outline</div>',
      ].join("\n"),
    ),
  );
  await showAt(1);
  const stopLinks = new AbortController();
  startLinks(stopLinks.signal);
  const scrolledTo = spyOnHeadingScrolls();
  const outlineElement = document.getElementById(flyout().id);
  expect(outlineElement?.id).toBe("downlight:outline");

  document
    .querySelector<HTMLAnchorElement>(`${DOCUMENT_VIEW_SELECTOR} a`)
    ?.click();
  await vi.waitFor(() => {
    expect(askedOfTheApp()).toContain("follow_link");
  });
  await settle();
  stopLinks.abort();

  expect(scrolledTo()).toEqual([]);
  expect(canStepThroughHistory("back")).toBe(false);
});

test("with headings named like the page's own elements, the title bar buttons' controls and the filter box's selected row name the page's elements alone, outside the document view", async () => {
  readInTurn(() =>
    Promise.resolve(
      [
        '<h2 id="outline" data-sourcepos="1:1-1:10">Outline</h2>',
        '<h2 id="outline-list" data-sourcepos="3:1-3:15">Outline list</h2>',
        '<h2 id="outline-row-0" data-sourcepos="5:1-5:16">Outline row 0</h2>',
        '<h2 id="settings-flyout" data-sourcepos="7:1-7:17">Settings flyout</h2>',
      ].join("\n"),
    ),
  );
  await showAt(1);
  ctrlShiftO();
  const references = [
    ...[...document.querySelectorAll(".title-bar [aria-controls]")].map(
      (button) => button.getAttribute("aria-controls"),
    ),
    filterBox().getAttribute("aria-controls"),
    filterBox().getAttribute("aria-activedescendant"),
  ];
  expect(references).toHaveLength(4);
  for (const reference of references) {
    const named = [...document.querySelectorAll("[id]")].filter(
      (element) => element.id === reference,
    );
    expect(named, String(reference)).toHaveLength(1);
    expect(
      named[0]?.closest(DOCUMENT_VIEW_SELECTOR),
      String(reference),
    ).toBeNull();
  }
});

test("choosing a heading in a closed section opens the section and goes there", async () => {
  await showAt(1);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });
  outlineButton().click();
  rowNamed("Oil in a closed section, level 3").click();
  await landed();
  expect(document.querySelector("details")?.open).toBe(true);
  expect(scrolledTo().at(-1)).toBe("oil-in-a-closed-section");
});

// Closing without a choice.

test("Esc closes the Outline without moving the view, and returns the focus to the button it was opened from", async () => {
  await showAt(11.5);
  const scrolls = spyOnDocumentScrolls();
  pressOutlineButton();
  const event = press("Escape");
  expect(event.defaultPrevented).toBe(true);
  expect(isOpen()).toBe(false);
  expect(outlineButton().getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(outlineButton());
  expect(scrolls()).toBe(0);
  expect(canStepThroughHistory("back")).toBe(false);
});

test("Esc after Ctrl+Shift+O returns the focus to the document", async () => {
  await showAt(1);
  ctrlShiftO();
  press("Escape");
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(scroller());
});

test("Esc after Ctrl+Shift+O from Find's box returns the focus to Find's box", async () => {
  await showAt(1);
  press("f", { ctrlKey: true, code: "KeyF" });
  const findBox = document.activeElement;
  expect(findBox?.closest(".find-bar")).not.toBeNull();

  ctrlShiftO();
  expect(document.activeElement).toBe(filterBox());
  press("Escape");
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(findBox);
});

test("Ctrl+Shift+O again returns the focus to Find's box it was opened from", async () => {
  await showAt(1);
  press("f", { ctrlKey: true, code: "KeyF" });
  const findBox = document.activeElement;

  ctrlShiftO();
  ctrlShiftO();
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(findBox);
});
test("a pointer down outside the Outline closes it without moving the view, and one inside doesn't", async () => {
  await showAt(11.5);
  const scrolls = spyOnDocumentScrolls();
  outlineButton().click();
  listBox().dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
  expect(isOpen()).toBe(true);
  document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
  expect(isOpen()).toBe(false);
  expect(outlineButton().getAttribute("aria-expanded")).toBe("false");
  expect(scrolls()).toBe(0);
});

test("opening the Outline and closing it never moves the view", async () => {
  await showAt(11.5);
  const scrolls = spyOnDocumentScrolls();
  ctrlShiftO();
  press("ArrowDown");
  ctrlShiftO();
  expect(scrolls()).toBe(0);
});

// The other flyout and Find.

test("opening the settings flyout closes the Outline, and opening the Outline closes the settings flyout", async () => {
  await showAt(1);
  const settings = () =>
    document.querySelector<HTMLElement>(
      '[role="dialog"][aria-label="Settings"]',
    );
  outlineButton().click();
  titleBarButton("Settings").click();
  expect(isOpen()).toBe(false);
  expect(outlineButton().getAttribute("aria-expanded")).toBe("false");
  expect(settings()?.hidden).toBe(false);

  ctrlShiftO();
  expect(isOpen()).toBe(true);
  expect(settings()?.hidden).toBe(true);
  expect(titleBarButton("Settings").getAttribute("aria-expanded")).toBe(
    "false",
  );
  expect(document.activeElement).toBe(filterBox());
});

test("opening Find closes the Outline", async () => {
  await showAt(1);
  ctrlShiftO();
  press("f", { ctrlKey: true, code: "KeyF" });
  expect(isOpen()).toBe(false);
  expect(isFindBarOpen()).toBe(true);
  expect(document.activeElement?.closest(".find-bar")).not.toBeNull();
});

test("Esc with the Outline open closes only the Outline, and leaves an open find bar open", async () => {
  await showAt(1);
  press("f", { ctrlKey: true, code: "KeyF" });
  ctrlShiftO();
  press("Escape");
  expect(isOpen()).toBe(false);
  expect(isFindBarOpen()).toBe(true);
});

// A long list.

test("in a long list only the rows near the list's view exist, and the list is as high as all of its rows", async () => {
  readInTurn(() => Promise.resolve(sections(1000)));
  // The view's top at "Section 800", on line 1601; a list ten rows high.
  await showAt(1601, 10);
  ctrlShiftO();
  expect(selected()).toBe("Section 800, level 2");
  expect(rows().length).toBeLessThan(60);
  expect(rowNames()).toContain("Section 795, level 2");
  expect(rowNames()).toContain("Section 805, level 2");
  expect(rowNames()).not.toContain("Section 0, level 2");
  expect(rowNames()).not.toContain("Section 999, level 2");
  expect(
    listBox().querySelector<HTMLElement>(".outline-rows")?.style.height,
  ).toBe(`${String(1000 * OUTLINE_ROW_HEIGHT)}px`);
  for (const row of rows())
    expect(row.getAttribute("aria-setsize")).toBe("1000");

  for (let page = 0; page < 30; page++) press("PageDown");
  expect(selected()).toBe("Section 999, level 2");
  expect(rows().length).toBeLessThan(60);
  expect(rowNames()).not.toContain("Section 800, level 2");
});

test("scrolling the list, with the wheel or its scroll bar, draws the rows it scrolls to", async () => {
  readInTurn(() => Promise.resolve(sections(1000)));
  // A list ten rows high.
  await showAt(1, 10);
  ctrlShiftO();
  expect(rowNames()).not.toContain("Section 500, level 2");

  scrollList(500 * OUTLINE_ROW_HEIGHT);
  expect(rowNames()).toContain("Section 500, level 2");
  expect(rowNames()).toContain("Section 509, level 2");
  expect(rowNames()).not.toContain("Section 100, level 2");
  expect(rows().length).toBeLessThan(60);
  // The selection stays where it was, its row still there for the box to name.
  expect(selected()).toBe("Section 0, level 2");
});

test("when the window grows, the list draws the rows its taller view shows", async () => {
  readInTurn(() => Promise.resolve(sections(100)));
  // A list five rows high.
  await showAt(1, 5);
  ctrlShiftO();
  expect(rowNames()).not.toContain("Section 40, level 2");

  layOutWithList(1, 40);
  dispatchEvent(new Event("resize"));
  expect(rowNames()).toContain("Section 0, level 2");
  expect(rowNames()).toContain("Section 45, level 2");
  expect(selected()).toBe("Section 0, level 2");
});

test("when the window grows with the list scrolled to its end, the list still ends at its last row", async () => {
  readInTurn(() => Promise.resolve(sections(100)));
  await showAt(1, 5);
  ctrlShiftO();
  for (let page = 0; page < 30; page++) press("PageDown");
  expect(rowNames()).not.toContain("Section 60, level 2");

  // Forty rows high, the list's view holds its last forty rows, from "Section 60" on.
  layOutWithList(1, 40);
  dispatchEvent(new Event("resize"));
  expect(rowNames()).toContain("Section 60, level 2");
  expect(selected()).toBe("Section 99, level 2");
});

test("filtering a long list keeps only the rows near the list's view, the list as high as the kept rows", async () => {
  readInTurn(() => Promise.resolve(sections(1000)));
  await showAt(1601, 10);
  ctrlShiftO();
  // "Section 9", "Section 90" to "99" and "Section 900" to "999".
  typeInFilter("section 9");
  expect(selected()).toBe("Section 9, level 2");
  expect(rows().length).toBeLessThan(60);
  expect(rowNames().slice(0, 3)).toEqual([
    "Section 9, level 2",
    "Section 90, level 2",
    "Section 91, level 2",
  ]);
  expect(rowNames()).not.toContain("Section 999, level 2");
  expect(
    listBox().querySelector<HTMLElement>(".outline-rows")?.style.height,
  ).toBe(`${String(111 * OUTLINE_ROW_HEIGHT)}px`);
  for (const row of rows())
    expect(row.getAttribute("aria-setsize")).toBe("111");
  expect(rowNamed("Section 91, level 2").getAttribute("aria-posinset")).toBe(
    "3",
  );

  for (let page = 0; page < 30; page++) press("PageDown");
  expect(selected()).toBe("Section 999, level 2");
  expect(rows().length).toBeLessThan(60);
  expect(rowNames()).not.toContain("Section 9, level 2");
});
