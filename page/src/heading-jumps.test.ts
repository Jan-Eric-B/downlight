import { clearMocks, mockWindows } from "@tauri-apps/api/mocks";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import headings from "../../core/tests/fixtures/headings.html?raw";
import type { Followed, MenuEntry } from "./app";
import { startCommands } from "./commands";
import { startHeadingJumps } from "./heading-jumps";
import { startHeadings } from "./headings";
import { HEADINGS_RAW_HTML } from "./headings-fixture";
import { startLinks } from "./links";
import { startSettings } from "./settings";
import {
  answerAsTheApp,
  fakeTheApp,
  forgetForwardAsTheApp,
  landed,
  layOut,
  linesOf,
  nextInTurn,
  nextShown,
  spyOnHeadingScrolls,
  stepAsTheApp,
  type Read,
} from "./test-support";
import {
  canStepThroughHistory,
  DOCUMENT_VIEW_SELECTOR,
  startDocumentView,
} from "./view";

// Alt+Down and Alt+Up step through the shown document's headings (Outline ticket 01), from the
// reading position, without a step in History. The layout fake makes each line of the file 20 px
// high; the headings fixture's lines are described in headings-fixture.ts.

/** What reading the window's document gives `render_document`, in turn; the last one repeats. */
let documents: Read[] = [];

/** The entries of the last right-click menu the page asked the app to show. */
let menu: MenuEntry[] = [];

let stop: AbortController;

beforeEach(async () => {
  mockWindows("document-0");
  documents = [() => Promise.resolve(headings)];
  menu = [];
  fakeTheApp({
    render_document: (args) => {
      const next = nextInTurn(documents);
      return next ? answerAsTheApp(args, next) : null;
    },
    step_history: stepAsTheApp,
    forget_forward: forgetForwardAsTheApp,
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
  await startSettings();
  startCommands(stop.signal);
  startLinks(stop.signal);
  startHeadings(stop.signal);
  startHeadingJumps(stop.signal);
});

afterEach(() => {
  stop.abort();
  vi.restoreAllMocks();
  clearMocks();
  document.body.replaceChildren();
});

/**
 * Shows the headings fixture with the view's top at `topLine`, and resolves once its list of
 * headings is built, after the frame that shows it.
 */
async function showHeadingsAt(topLine: number): Promise<void> {
  layOut(topLine, HEADINGS_RAW_HTML);
  const shown = nextShown();
  await startDocumentView(0, stop.signal);
  await shown;
  await landed();
}

/** Presses `key` with Alt, as the reader would, held down if `repeat`. */
function pressWithAlt(key: string, repeat = false): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    key,
    altKey: true,
    repeat,
    bubbles: true,
    cancelable: true,
  });
  document.body.dispatchEvent(event);
  return event;
}

/** Alt+Down, and resolves once its scroll has landed. */
async function nextHeading(repeat = false): Promise<KeyboardEvent> {
  const pressed = pressWithAlt("ArrowDown", repeat);
  await landed();
  return pressed;
}

/** Alt+Up, and resolves once its scroll has landed. */
async function previousHeading(): Promise<KeyboardEvent> {
  const pressed = pressWithAlt("ArrowUp");
  await landed();
  return pressed;
}

/** The heading the view went to last, or undefined while it went to none. */
function wentTo(scrolledTo: () => string[]): string | undefined {
  return scrolledTo().at(-1);
}

test("Alt+Down goes to the next heading and Alt+Up to the previous one", async () => {
  await showHeadingsAt(1);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });

  const pressed = await nextHeading();
  expect(pressed.defaultPrevented).toBe(true);
  expect(wentTo(scrolledTo)).toBe("wicks");
  await nextHeading();
  expect(wentTo(scrolledTo)).toBe("cotton-wicks");
  await nextHeading();
  expect(wentTo(scrolledTo)).toBe("braided-cotton");
  await previousHeading();
  expect(wentTo(scrolledTo)).toBe("cotton-wicks");
});

test("held down, Alt+Down goes on stepping through the headings", async () => {
  await showHeadingsAt(1);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });

  await nextHeading();
  await nextHeading(true);
  await nextHeading(true);
  // Each jump scrolls, and scrolls again as it lands.
  expect([...new Set(scrolledTo())]).toEqual([
    "wicks",
    "cotton-wicks",
    "braided-cotton",
  ]);
});

test("from inside a section Alt+Up returns to the section's heading first, and then to the one before it", async () => {
  // The paragraph under "Cotton wicks", on line 11.
  await showHeadingsAt(11.5);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });

  await previousHeading();
  expect(wentTo(scrolledTo)).toBe("cotton-wicks");
  await previousHeading();
  expect(wentTo(scrolledTo)).toBe("wicks");
});

test("from inside a section Alt+Down goes to the heading after it", async () => {
  await showHeadingsAt(11.5);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });

  await nextHeading();
  expect(wentTo(scrolledTo)).toBe("braided-cotton");
});

test("the jumps skip h5, h6 and a raw HTML heading without an id", async () => {
  await showHeadingsAt(13);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });

  // Past the h5 on line 17 and the h6 on line 21.
  await nextHeading();
  expect(wentTo(scrolledTo)).toBe("wicks-1");
  await previousHeading();
  expect(wentTo(scrolledTo)).toBe("braided-cotton");

  // Back past the raw HTML h2 on line 48, and the closed section before it.
  layOut(50, HEADINGS_RAW_HTML);
  await previousHeading();
  expect(wentTo(scrolledTo)).toBe("oil-in-a-quote");
  expect(scrolledTo()).not.toContain("thickness");
  expect(scrolledTo()).not.toContain("fine-print");
});

test("the jumps go to the headings in a list and in a quote", async () => {
  await showHeadingsAt(25);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });

  await nextHeading();
  expect(wentTo(scrolledTo)).toBe("wicks-in-a-list");
  await nextHeading();
  expect(wentTo(scrolledTo)).toBe("oil-in-a-quote");
  await previousHeading();
  expect(wentTo(scrolledTo)).toBe("wicks-in-a-list");
});

test("a heading in a closed section is skipped, and the section stays closed", async () => {
  await showHeadingsAt(35);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });

  await nextHeading();
  expect(wentTo(scrolledTo)).toBe("the---trim-option-and-the-guide");
  await previousHeading();
  expect(wentTo(scrolledTo)).toBe("oil-in-a-quote");
  expect(scrolledTo()).not.toContain("oil-in-a-closed-section");
  expect(document.querySelector("details")?.open).toBe(false);
});

test("a heading in a section the reader opened is stepped to", async () => {
  await showHeadingsAt(35);
  const details = document.querySelector("details");
  if (!details) throw new Error("The fixture has no collapsed section.");
  details.open = true;
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });

  await nextHeading();
  expect(wentTo(scrolledTo)).toBe("oil-in-a-closed-section");
});

test("Alt+Up at the first heading and Alt+Down at the last change nothing", async () => {
  await showHeadingsAt(1);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });
  const scrolledToTop = vi
    .spyOn(Element.prototype, "scrollTo")
    .mockImplementation(() => {});

  await previousHeading();
  expect(scrolledTo()).toEqual([]);

  layOut(54, HEADINGS_RAW_HTML);
  await nextHeading();
  expect(scrolledTo()).toEqual([]);
  expect(scrolledToTop).not.toHaveBeenCalled();
  expect(canStepThroughHistory("back")).toBe(false);
});

test("at the start of the document Alt+Down goes to the heading after the one the document starts with", async () => {
  // The view's top is above the h1 on line 1, as the document's padding puts it.
  await showHeadingsAt(0.5);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });

  await previousHeading();
  expect(scrolledTo()).toEqual([]);
  await nextHeading();
  expect(wentTo(scrolledTo)).toBe("wicks");
});

/**
 * The scrolls the page makes to the top of the view, laid out as the webview lays them out at the
 * end of the document: the view's top can't go below `lastTop`, so a heading below it stays short
 * of the top. Gives the ids of the elements scrolled to, in turn.
 */
function spyOnScrollsStoppingAt(lastTop: number): () => string[] {
  const scrolls = vi
    .spyOn(Element.prototype, "scrollIntoView")
    .mockImplementation(function (this: Element) {
      layOut(Math.min(linesOf(this)?.[0] ?? 1, lastTop), HEADINGS_RAW_HTML);
    });
  return () => scrolls.mock.contexts.map((element) => (element as Element).id);
}

test("at the end of the document Alt+Down goes on to the next heading, though the view can't scroll the last one to the top", async () => {
  // The view's top can go no lower than the h6 on line 21.
  await showHeadingsAt(21);
  const scrolledTo = spyOnScrollsStoppingAt(21);

  await nextHeading();
  expect(wentTo(scrolledTo)).toBe("wicks-1");
  await nextHeading();
  expect(wentTo(scrolledTo)).toBe("wicks-in-a-list");
  await nextHeading();
  expect(wentTo(scrolledTo)).toBe("oil-in-a-quote");
  await previousHeading();
  expect(wentTo(scrolledTo)).toBe("wicks-in-a-list");
});

test("once the reader scrolls after a jump, the next jump steps from the reading position again", async () => {
  await showHeadingsAt(21);
  const scrolledTo = spyOnScrollsStoppingAt(21);
  await nextHeading();
  await nextHeading();
  expect(wentTo(scrolledTo)).toBe("wicks-in-a-list");

  // The paragraph under "Braided cotton", on line 15.
  layOut(15.5, HEADINGS_RAW_HTML);
  await nextHeading();
  expect(wentTo(scrolledTo)).toBe("wicks-1");
});

/** Clicks the document's link to `#id`, as the reader would. */
function clickLinkTo(id: string): void {
  const link = document.querySelector<HTMLElement>(
    `${DOCUMENT_VIEW_SELECTOR} a[href="#${id}"]`,
  );
  if (!link) throw new Error(`The document has no link to #${id}.`);
  link.click();
}

test("Back after several jumps returns to where the last heading link left from, not to a jump", async () => {
  await showHeadingsAt(9);
  const scrolledTo = spyOnHeadingScrolls({
    laidOut: true,
    rawHtml: HEADINGS_RAW_HTML,
  });
  clickLinkTo("wicks-1");
  await landed();
  expect(wentTo(scrolledTo)).toBe("wicks-1");

  await nextHeading();
  await nextHeading();
  await previousHeading();
  expect(wentTo(scrolledTo)).toBe("wicks-in-a-list");

  document.body.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "ArrowLeft",
      altKey: true,
      bubbles: true,
      cancelable: true,
    }),
  );
  await landed();
  expect(wentTo(scrolledTo)).toBe("cotton-wicks");
  expect(canStepThroughHistory("back")).toBe(false);
});

test("pressed twice before the first jump lands, Alt+Down ends on the second heading, and the first landing never pulls the view back", async () => {
  await showHeadingsAt(1);
  // Not laid out until the landing's frame, so the second press finds the reading position where
  // it was: it steps on from the heading the first jump is still on its way to.
  const scrolledTo = spyOnHeadingScrolls();

  pressWithAlt("ArrowDown");
  pressWithAlt("ArrowDown", true);
  await landed();
  expect(scrolledTo()).toEqual(["wicks", "cotton-wicks", "cotton-wicks"]);
});

test("a jump while a heading link's scroll is still landing wins, and the link's landing never pulls the view back", async () => {
  await showHeadingsAt(9);
  let jumpedDuringLanding = false;
  const scrolls = vi
    .spyOn(Element.prototype, "scrollIntoView")
    .mockImplementation(function (this: Element) {
      layOut(linesOf(this)?.[0] ?? 1, HEADINGS_RAW_HTML);
      // The reader presses Alt+Down as the link's scroll starts, before its frame lands it.
      if (this.id === "wicks-1" && !jumpedDuringLanding) {
        jumpedDuringLanding = true;
        queueMicrotask(() => pressWithAlt("ArrowDown"));
      }
    });
  const scrolledTo = () =>
    scrolls.mock.contexts.map((element) => (element as Element).id);

  clickLinkTo("wicks-1");
  await vi.waitFor(() => {
    expect(jumpedDuringLanding).toBe(true);
  });
  await landed();
  expect(scrolledTo()).toEqual([
    "wicks-1",
    "wicks-in-a-list",
    "wicks-in-a-list",
  ]);
  // The link still joined History, so Back returns to where it left from.
  expect(canStepThroughHistory("back")).toBe(true);
});

test("the jumps add no step to History", async () => {
  await showHeadingsAt(1);
  spyOnHeadingScrolls({ laidOut: true, rawHtml: HEADINGS_RAW_HTML });

  await nextHeading();
  await nextHeading();
  expect(canStepThroughHistory("back")).toBe(false);
});

test("the right-click menu has no entry for the jumps", async () => {
  await showHeadingsAt(1);

  document.body.dispatchEvent(
    new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
  );
  await landed();
  const ids = menu.flatMap((entry) =>
    entry.kind === "command" ? [entry.id] : [],
  );
  expect(ids).toContain("find");
  expect(ids).not.toContain("nextHeading");
  expect(ids).not.toContain("previousHeading");
});
