import { clearMocks, mockWindows } from "@tauri-apps/api/mocks";
import githubCss from "github-markdown-css/github-markdown.css?raw";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
  type MockInstance,
} from "vitest";
import code from "../../core/tests/fixtures/code.html?raw";
import find from "../../core/tests/fixtures/find.html?raw";
import headings from "../../core/tests/fixtures/headings.html?raw";
import readme from "../../core/tests/fixtures/readme.html?raw";
import type { MenuEntry, WaitNote } from "./app";
import { startCommands } from "./commands";
import { PAGE_PARTS_SELECTOR } from "./page-parts";
import { startPrint } from "./print";
import printCss from "./print.css?raw";
import { startSettings } from "./settings";
import {
  FAKE_COUNTS,
  fakeTheApp,
  fakeTheAppReading,
  giveAnotherDocument,
  menuEntryOf,
  readSentLater,
  settle,
  shownWaitNote,
  tell,
  waitNoteAsTheApp,
  type Read,
} from "./test-support";
import {
  DOCUMENT_VIEW_SELECTOR,
  SCROLLER_SELECTOR,
  startDocumentView,
} from "./view";
import { WAIT_NOTE_MS } from "./wait-note";

/** What reading the window's document gives `render_document`, in turn; the last one repeats. */
let documents: Read[] = [];

/** The entries the page last asked the app to show in the right-click menu. */
let entries: MenuEntry[] = [];

/** How often the page opened the webview's print dialog. */
let printed: number;

let stop: AbortController;

const BIG_DOCUMENT: WaitNote = {
  file: { name: "big.md", path: "C:\\docs\\big.md" },
  size: "100 MB",
};

beforeEach(async () => {
  mockWindows("document-0");
  documents = [];
  entries = [];
  printed = 0;
  stop = new AbortController();
  fakeTheAppReading(() => documents, {
    wait_note: (args) => waitNoteAsTheApp(args, BIG_DOCUMENT),
    show_document_menu: (args) => {
      entries = args.entries;
      return null;
    },
  });
  // happy-dom has no print dialog; the webview's opens on this call and blocks until it closes.
  Object.defineProperty(window, "print", {
    configurable: true,
    value: () => {
      printed++;
    },
  });
  // As the page's index.html names it.
  document.title = "Downlight";
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await startSettings();
  startCommands(stop.signal);
  startPrint(stop.signal);
});

afterEach(() => {
  stop.abort();
  vi.useRealTimers();
  Reflect.deleteProperty(window, "print");
  clearMocks();
  document.body.replaceChildren();
});

function pressCtrlP(): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    ctrlKey: true,
    key: "p",
    code: "KeyP",
    bubbles: true,
    cancelable: true,
  });
  document.body.dispatchEvent(event);
  return event;
}

/** Whether the right-click menu, opened now, offers Print. */
function printInMenu(): boolean | undefined {
  document.body.dispatchEvent(
    new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
  );
  return menuEntryOf(entries, "print")?.enabled;
}

async function showing(html: string): Promise<void> {
  documents = [() => Promise.resolve(html)];
  await startDocumentView(0, stop.signal);
}

/** A window whose first document is on its way, with only the wait note in view. */
async function waitingForTheFirstDocument(): Promise<void> {
  documents = [readSentLater(() => {})];
  void startDocumentView(0, stop.signal);
  await vi.advanceTimersByTimeAsync(WAIT_NOTE_MS);
  await vi.waitFor(() => {
    expect(shownWaitNote()).not.toBeNull();
  });
}

/** A window showing readme.md, given another document still on its way under the wait note. */
async function waitingForAnotherDocument(): Promise<void> {
  documents = [() => Promise.resolve(readme), readSentLater(() => {})];
  await startDocumentView(0, stop.signal);
  await settle();
  await giveAnotherDocument();
  await vi.advanceTimersByTimeAsync(WAIT_NOTE_MS);
  await vi.waitFor(() => {
    expect(shownWaitNote()).not.toBeNull();
  });
}

describe("Ctrl+P", () => {
  test("prints the shown document", async () => {
    await showing(readme);
    const event = pressCtrlP();
    expect(printed).toBe(1);
    expect(event.defaultPrevented).toBe(true);
  });

  test("on a Cyrillic layout, by the key in P's place", async () => {
    await showing(readme);
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", {
        ctrlKey: true,
        key: "з",
        code: "KeyP",
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(printed).toBe(1);
  });

  // Held down, each repeat would open the dialog again once it closed.
  test("prints once while held down", async () => {
    await showing(readme);
    pressCtrlP();
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", {
        ctrlKey: true,
        key: "p",
        code: "KeyP",
        repeat: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(printed).toBe(1);
  });

  test("prints nothing in the empty window", async () => {
    documents = [];
    await startDocumentView(0, stop.signal);
    pressCtrlP();
    expect(printed).toBe(0);
  });

  test("prints nothing while only the wait note is in view", async () => {
    await waitingForTheFirstDocument();
    pressCtrlP();
    expect(printed).toBe(0);
  });

  test("prints the document in view while another is on its way", async () => {
    await waitingForAnotherDocument();
    pressCtrlP();
    expect(printed).toBe(1);
  });
});

describe("the right-click menu", () => {
  test("offers Print... after Paste, in the group of Edit, Open... and Paste", async () => {
    await showing(readme);
    printInMenu();
    const ids = entries.map((entry) =>
      entry.kind === "command" ? entry.id : entry.kind,
    );
    const paste = ids.indexOf("paste");
    // Export to HTML... follows it in the group (export-html ticket 01).
    expect(ids.slice(paste - 2, paste + 2)).toEqual([
      "edit",
      "open",
      "paste",
      "print",
    ]);
    expect(menuEntryOf(entries, "print")).toEqual({
      kind: "command",
      id: "print",
      label: "Print...",
      shortcut: "Ctrl+P",
      enabled: true,
    });
  });

  test("runs Print chosen in it", async () => {
    await showing(readme);
    await tell("menu-command", "print");
    expect(printed).toBe(1);
  });

  test("offers no Print in the empty window", async () => {
    documents = [];
    await startDocumentView(0, stop.signal);
    expect(printInMenu()).toBe(false);
  });

  test("offers no Print while only the wait note is in view", async () => {
    await waitingForTheFirstDocument();
    expect(printInMenu()).toBe(false);
  });

  test("offers Print while another document is on its way", async () => {
    await waitingForAnotherDocument();
    expect(printInMenu()).toBe(true);
  });
});

/** The custom properties `css` declares, in order, as `--name: value`. */
function customProperties(css: string): string[] {
  return [...css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(
    ([, name = "", value = ""]) => `${name}: ${value.trim()}`,
  );
}

// The theme reaches the page only as prefers-color-scheme, which stays dark on paper in the dark
// theme, so print.css sets GitHub's light values itself; a github-markdown-css upgrade that
// changes them fails here rather than printing a mix.
test("paper takes every one of github-markdown-css's light colors, and only those", () => {
  const light =
    /@media \(prefers-color-scheme: light\) \{[^{]*\{([^}]*)\}/.exec(
      githubCss,
    )?.[1];
  const paper = /\.markdown-body \{([^}]*)\}/.exec(
    printCss.slice(printCss.indexOf("@media print")),
  )?.[1];
  expect(light).toBeDefined();
  expect(customProperties(paper ?? "")).toEqual(customProperties(light ?? ""));
});

describe("while printing", () => {
  /** The document's `<details>`, by their summaries' text. */
  function sections(): Map<string, HTMLDetailsElement> {
    return new Map(
      [...document.querySelectorAll("article details")].map((details) => [
        details.querySelector("summary")?.textContent ?? "",
        details as HTMLDetailsElement,
      ]),
    );
  }

  test("every closed section is open, and closed again after", async () => {
    // find.md's section and headings.md's, both closed.
    await showing(find + headings);
    const closed = [...sections().values()];
    expect(closed.map((details) => details.open)).toEqual([false, false]);

    dispatchEvent(new Event("beforeprint"));
    expect(closed.map((details) => details.open)).toEqual([true, true]);
    dispatchEvent(new Event("afterprint"));
    expect(closed.map((details) => details.open)).toEqual([false, false]);
  });

  test("a section the reader had opened stays open after", async () => {
    await showing(find + headings);
    const opened = sections().get("Storing");
    if (!opened) throw new Error("find.md's section is missing");
    opened.open = true;

    dispatchEvent(new Event("beforeprint"));
    dispatchEvent(new Event("afterprint"));
    expect(opened.open).toBe(true);
    expect(sections().get("Storing oil")?.open).toBe(false);
  });

  // Save as PDF suggests the page's title as the file's name.
  test("the page's title is the file's name, and is given back after", async () => {
    await showing(readme);
    dispatchEvent(new Event("beforeprint"));
    expect(document.title).toBe("a.md");
    dispatchEvent(new Event("afterprint"));
    expect(document.title).toBe("Downlight");
  });

  test("Ctrl+P prints with the sections open and the file's name as the title", async () => {
    await showing(find);
    let whilePrinting: { title: string; open: boolean } | undefined;
    Object.defineProperty(window, "print", {
      configurable: true,
      value: () => {
        dispatchEvent(new Event("beforeprint"));
        whilePrinting = {
          title: document.title,
          open: sections().get("Storing")?.open ?? false,
        };
        dispatchEvent(new Event("afterprint"));
      },
    });
    pressCtrlP();
    expect(whilePrinting).toEqual({ title: "a.md", open: true });
    expect(document.title).toBe("Downlight");
    expect(sections().get("Storing")?.open).toBe(false);
  });

  test("the empty window keeps its title", async () => {
    documents = [];
    await startDocumentView(0, stop.signal);
    dispatchEvent(new Event("beforeprint"));
    expect(document.title).toBe("Downlight");
    dispatchEvent(new Event("afterprint"));
    expect(document.title).toBe("Downlight");
  });
});

// print.css leaves the page's own parts off paper by the selectors the page builds them with, so
// a part renamed or moved in the page fails here rather than printing.
test("what print.css leaves off paper is found by the page's own selectors, and the document isn't", async () => {
  await showing(code);
  const pagesParts = `body > :not(${SCROLLER_SELECTOR})`;
  const besideTheDocument = `${SCROLLER_SELECTOR} > :not(${DOCUMENT_VIEW_SELECTOR})`;
  const copyButtons = `.markdown-body ${PAGE_PARTS_SELECTOR}`;
  for (const selector of [pagesParts, besideTheDocument, copyButtons])
    expect(printCss).toContain(selector);

  const view = document.querySelector(
    `body > ${SCROLLER_SELECTOR} > ${DOCUMENT_VIEW_SELECTOR}`,
  );
  expect(view?.querySelector("pre")).not.toBeNull();
  const leftOff = [
    ...document.querySelectorAll(`${pagesParts}, ${besideTheDocument}`),
  ];
  expect(leftOff.some((part) => part.contains(view))).toBe(false);
  // The wait note, the gone bar and the empty state beside the document in its scroller.
  expect(leftOff).toHaveLength(3);
  const buttons = [...document.querySelectorAll(copyButtons)];
  expect(buttons.length).toBe(view?.querySelectorAll("pre").length);
  expect(buttons.every((holder) => holder.querySelector("button"))).toBe(true);
});

/** The text of the CSS string `token`, quotes included, with its escapes undone as CSS reads them. */
function cssStringValue(token: string): string {
  return token
    .slice(1, -1)
    .replace(
      /\\([0-9a-fA-F]{1,6}) ?|\\(.)/gsu,
      (_escape, hex: string | undefined, character: string | undefined) =>
        hex === undefined
          ? (character ?? "")
          : String.fromCodePoint(Number.parseInt(hex, 16)),
    );
}

// The release build's CSP allows no `<style>` element the page adds, so the rule that names the
// file in the pages' top margins is a constructed stylesheet. happy-dom keeps no `@page` rule, so
// the tests read the text the page gave each sheet.
describe("the pages' margins", () => {
  let replaceSync: MockInstance<CSSStyleSheet["replaceSync"]>;

  beforeEach(() => {
    replaceSync = vi.spyOn(CSSStyleSheet.prototype, "replaceSync");
  });

  afterEach(() => {
    replaceSync.mockRestore();
    document.adoptedStyleSheets = [];
  });

  /** The text of each sheet the page has given the webview now that names a top margin's text. */
  function marginRules(): string[] {
    const { calls, contexts } = replaceSync.mock;
    return document.adoptedStyleSheets.flatMap((sheet) => {
      const text = calls[contexts.lastIndexOf(sheet)]?.[0];
      return text?.includes("@top-center") ? [text] : [];
    });
  }

  /** The name the margin rule `rule` prints at the top of each page, as CSS reads it. */
  function printedName(rule: string): string | undefined {
    const token = /@top-center\s*\{\s*content:\s*("(?:[^"\\\n]|\\.)*")/su.exec(
      rule,
    )?.[1];
    return token === undefined ? undefined : cssStringValue(token);
  }

  test("name the file at the top of each page while printing, and not after", async () => {
    await showing(readme);
    dispatchEvent(new Event("beforeprint"));
    expect(marginRules().map(printedName)).toEqual(["a.md"]);
    dispatchEvent(new Event("afterprint"));
    expect(marginRules()).toEqual([]);
  });

  test("name it once when printing starts again before it ended", async () => {
    await showing(readme);
    dispatchEvent(new Event("beforeprint"));
    dispatchEvent(new Event("beforeprint"));
    expect(marginRules().map(printedName)).toEqual(["a.md"]);
  });

  // Windows file names hold neither, but other systems' can, and the page runs there too.
  test("name a file whose name holds a quote and a backslash as it is", async () => {
    const name = 'say "hi"\\there.md';
    fakeTheApp({
      render_document: ({ showing }) => ({
        showing: showing ?? 0,
        file: { name, path: `/docs/${name}` },
        notice: null,
        steps: { back: false, forward: false },
        place: "show",
        heading: null,
        document: { html: readme, counts: FAKE_COUNTS },
      }),
    });
    await startDocumentView(0, stop.signal);
    dispatchEvent(new Event("beforeprint"));
    expect(marginRules().map(printedName)).toEqual([name]);
  });

  test("name nothing in the empty window", async () => {
    documents = [];
    await startDocumentView(0, stop.signal);
    dispatchEvent(new Event("beforeprint"));
    expect(marginRules()).toEqual([]);
  });
});
