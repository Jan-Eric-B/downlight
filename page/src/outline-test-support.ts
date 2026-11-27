// What the Outline's tests share (outline.test.ts, outline-documents.test.ts and
// outline-full-screen.test.ts): a window with a title bar and the Outline started as the page
// starts them, its documents, and the reader's ways to open the Outline, read its rows, use its
// keys and switch full screen. The layout fake makes each line of the file 20 px high; the
// headings fixture's lines are described in headings-fixture.ts.
import { expect, vi } from "vitest";
import headings from "../../core/tests/fixtures/headings.html?raw";
import type { Followed, MenuEntry, WaitNote } from "./app";
import { startCommands } from "./commands";
import { startFind } from "./find";
import { startFullScreen } from "./full-screen";
import { startHeadings } from "./headings";
import { HEADINGS_RAW_HTML } from "./headings-fixture";
import { OUTLINE_ROW_HEIGHT, startOutline } from "./outline";
import { startSettingsFlyout } from "./settings-flyout";
import {
  answerAsTheApp,
  closeTitleBarWindow,
  forgetForwardAsTheApp,
  landed,
  layOut,
  nextInTurn,
  nextShown,
  openWithTitleBar,
  settle,
  stepAsTheApp,
  stopDocumentSample,
  TITLE_BAR_HEIGHT,
  titleBarButton,
  waitNoteAsTheApp,
  type Read,
} from "./test-support";
import { startTitleBar } from "./title-bar";
import { SCROLLER_SELECTOR, startDocumentView } from "./view";

/** The fixture's listed headings, as the Outline names its rows. */
export const FIXTURE_ROWS = [
  "Keeping lamps, level 1",
  "Wicks, level 2",
  "Cotton wicks, level 3",
  "Braided cotton, level 4",
  "Wicks, level 2",
  "Wicks in a list, level 3",
  "Oil in a quote, level 2",
  "Oil in a closed section, level 3",
  "The --trim option and the guide, level 2",
  "A long heading that goes on and on about the many ways of keeping a lamp lit through a long and windy night, level 2",
];

/** What the fake app's wait note names, for a document that takes long to arrive. */
const BIG_DOCUMENT: WaitNote = {
  file: { name: "big.md", path: "C:\\docs\\big.md" },
  size: "100 MB",
};

/** What reading the window's document gives `render_document`, in turn; the last one repeats. */
let documents: Read[] = [];

/** The entries of the last right-click menu the page asked the app to show. */
let menu: MenuEntry[] = [];

/** Whether the fake app's window is full screen, which its `switch_full_screen` flips. */
let fullScreen = false;

let stop: AbortController;

/**
 * Opens a window with a title bar whose document is the headings fixture, and starts full
 * screen, the title bar, the settings flyout, the commands, Find, the list of headings and the
 * Outline in the page's order, for each test. The document view starts with `showAt`.
 */
export async function openOutlineWindow(): Promise<void> {
  documents = [() => Promise.resolve(headings)];
  menu = [];
  fullScreen = false;
  await openWithTitleBar({
    switch_full_screen: () => (fullScreen = !fullScreen),
    render_document: (args) => {
      const next = nextInTurn(documents);
      return next ? answerAsTheApp(args, next) : null;
    },
    wait_note: (args) => waitNoteAsTheApp(args, BIG_DOCUMENT),
    stop_document: () => stopDocumentSample("stopped"),
    step_history: stepAsTheApp,
    forget_forward: forgetForwardAsTheApp,
    // A link to a heading in the document, as the core's link resolution answers it: the heading
    // named, whether or not the document has it.
    follow_link: ({ target }): Followed => ({
      kind: "scrollTo",
      heading: target.slice(1),
    }),
    show_document_menu: ({ entries }) => {
      menu = entries;
      return null;
    },
  });
  stop = new AbortController();
  startFullScreen(stop.signal);
  startTitleBar(stop.signal);
  startSettingsFlyout(stop.signal);
  startCommands(stop.signal);
  startFind(stop.signal);
  startHeadings(stop.signal);
  startOutline(stop.signal);
}

/** Closes what `openOutlineWindow` opened, so that no test inherits another's window. */
export function closeOutlineWindow(): void {
  stop.abort();
  vi.useRealTimers();
  closeTitleBarWindow();
}

/** Whether the fake app's window is full screen, as it last answered. */
export function isFullScreenNow(): boolean {
  return fullScreen;
}

/** Switches the window full screen, or back, with F11, once the page heard the app's answer. */
export async function pressF11(): Promise<void> {
  const before = fullScreen;
  press("F11", { code: "F11" });
  await vi.waitFor(() => {
    expect(fullScreen).toBe(!before);
  });
  await settle();
}

/** The documents the window is given, in turn, each read as given; null for no document. */
export function readInTurn(...reads: Read[]): void {
  documents = reads;
}

/** The entries of the last right-click menu the page asked the app to show. */
export function lastMenu(): MenuEntry[] {
  return menu;
}

/**
 * Lays the document out with `topLine` at the top of the view (`layOut`), and the Outline's list
 * `listRows` rows high, as the webview lays out the flyout; happy-dom lays out neither.
 */
export function layOutWithList(topLine: number, listRows = 20): void {
  layOut(topLine, HEADINGS_RAW_HTML);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(
    function (this: HTMLElement) {
      if (this.matches(SCROLLER_SELECTOR))
        return innerHeight - TITLE_BAR_HEIGHT;
      if (this.matches('[role="listbox"]'))
        return listRows * OUTLINE_ROW_HEIGHT;
      return 0;
    },
  );
}

/**
 * Shows the window's document with the view's top at `topLine`, and resolves once its list of
 * headings is built, after the frame that shows it.
 */
export async function showAt(
  topLine: number,
  listRows?: number,
): Promise<void> {
  layOutWithList(topLine, listRows);
  const shown = nextShown();
  await startDocumentView(0, stop.signal);
  await shown;
  await landed();
}

export function outlineButton(): HTMLButtonElement {
  return titleBarButton("Outline");
}

/**
 * Presses the Outline's button from the keyboard: the focus on it, as Tab puts it there, and its
 * click, as Enter or Space gives it. A mouse press leaves the focus where it was (the title bar's
 * `mousedown`), as `outlineButton().click()` does.
 */
export function pressOutlineButton(): void {
  outlineButton().focus();
  outlineButton().click();
}

export function flyout(): HTMLElement {
  const found = document.querySelector<HTMLElement>(
    '[role="dialog"][aria-label="Outline"]',
  );
  if (!found) throw new Error("The page has no Outline.");
  return found;
}

export function isOpen(): boolean {
  return !flyout().hidden;
}

/** Whether Find's bar is open, as find.test.ts checks it: the bar is in the page, shown or hidden. */
export function isFindBarOpen(): boolean {
  const bar = document.querySelector<HTMLElement>(".find-bar");
  if (!bar) throw new Error("The page has no find bar.");
  return !bar.hidden;
}

export function filterBox(): HTMLInputElement {
  const found = flyout().querySelector<HTMLInputElement>('[role="combobox"]');
  if (!found) throw new Error("The Outline has no filter box.");
  return found;
}

export function listBox(): HTMLElement {
  const found = flyout().querySelector<HTMLElement>('[role="listbox"]');
  if (!found) throw new Error("The Outline has no list.");
  return found;
}

/**
 * Scrolls the Outline's list to `top` px, as the wheel or its scroll bar does: the list's scroll
 * top, which `layOut` keeps at happy-dom's zero, reads `top`, and the list hears its `scroll`.
 */
export function scrollList(top: number): void {
  const scrollTop = vi.spyOn(Element.prototype, "scrollTop", "get");
  const before = scrollTop.getMockImplementation();
  const list = listBox();
  scrollTop.mockImplementation(function (this: Element) {
    if (this === list) return top;
    return before ? before.call(this) : 0;
  });
  list.dispatchEvent(new Event("scroll"));
}

/** The list's rows that exist as elements, in order. */
export function rows(): HTMLElement[] {
  return [...listBox().querySelectorAll<HTMLElement>('[role="option"]')];
}

/** The rows by the name a screen reader gives them: the heading's text and its level. */
export function rowNames(): string[] {
  return rows().map((row) => row.getAttribute("aria-label") ?? "");
}

/** The selected row, as the filter box names it to a screen reader, checked against the rows. */
export function selected(): string | undefined {
  const selectedRows = rows().filter(
    (row) => row.getAttribute("aria-selected") === "true",
  );
  expect(selectedRows.length).toBeLessThanOrEqual(1);
  const [row] = selectedRows;
  if (!row) return undefined;
  expect(filterBox().getAttribute("aria-activedescendant")).toBe(row.id);
  return row.getAttribute("aria-label") ?? undefined;
}

/** The row named `name`, the `nth` of those so named. */
export function rowNamed(name: string, nth = 0): HTMLElement {
  const found = rows().filter((row) => row.getAttribute("aria-label") === name)[
    nth
  ];
  if (!found) throw new Error(`The Outline has no row ${name}.`);
  return found;
}

/** Presses `key` where the focus is, as the reader would, and returns the event. */
export function press(
  key: string,
  init: KeyboardEventInit = {},
): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  (document.activeElement ?? document.body).dispatchEvent(event);
  return event;
}

/** Ctrl+Shift+O, the Outline's shortcut. */
export function ctrlShiftO(): KeyboardEvent {
  return press("O", { ctrlKey: true, shiftKey: true, code: "KeyO" });
}

/** Types `text` into the filter box, replacing what was there, as the reader would. */
export function typeInFilter(text: string): void {
  filterBox().value = text;
  filterBox().dispatchEvent(new Event("input", { bubbles: true }));
}

/** The Outline's live note, such as "No headings match", or "" when it says nothing. */
export function note(): string {
  return flyout().querySelector('[role="status"]')?.textContent ?? "";
}

/** Counts the scrolls of the document since it was called: to a heading, or the scroller's own. */
export function spyOnDocumentScrolls(): () => number {
  const intoView = vi
    .spyOn(Element.prototype, "scrollIntoView")
    .mockImplementation(() => {});
  const scrollTo = vi
    .spyOn(Element.prototype, "scrollTo")
    .mockImplementation(() => {});
  return () =>
    intoView.mock.calls.length +
    scrollTo.mock.contexts.filter((element) =>
      (element as Element).matches(SCROLLER_SELECTOR),
    ).length;
}

/** A document of `count` second-level headings, "Section 0" on line 1 and each two lines on. */
export function sections(count: number): string {
  return Array.from({ length: count }, (_, index) => {
    const line = index * 2 + 1;
    return `<h2 id="section-${String(index)}" data-sourcepos="${String(line)}:1-${String(line)}:12">Section ${String(index)}</h2>`;
  }).join("\n");
}
