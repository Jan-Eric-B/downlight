import { clearMocks, mockWindows } from "@tauri-apps/api/mocks";
import githubCss from "github-markdown-css/github-markdown.css?raw";
import githubLicense from "github-markdown-css/license?raw";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import code from "../../core/tests/fixtures/code.html?raw";
import find from "../../core/tests/fixtures/find.html?raw";
import imagesAndLinks from "../../core/tests/fixtures/images-and-links.html?raw";
import readme from "../../core/tests/fixtures/readme.html?raw";
import accentCss from "./accent.css?raw";
import type { ArgsOf, MenuEntry, Notice, WaitNote } from "./app";
import { startCommands } from "./commands";
import documentCss from "./document.css?raw";
import { startSettings } from "./settings";
import {
  failingWith,
  fakeTheAppReading,
  giveAnotherDocument,
  menuEntryOf,
  readSentLater,
  saveTheFile,
  settle,
  shownWaitNote,
  tell,
  waitNoteAsTheApp,
  type Read,
} from "./test-support";
import { startDocumentView } from "./view";
import { WAIT_NOTE_MS } from "./wait-note";

// Export (export-html ticket 01): the page builds one standalone HTML file of the render in view,
// as shown and without what the page adds, and hands it with its showing to the app, which asks
// where to save it, embeds the local images and writes it.

/** What reading the window's document gives `render_document`, in turn; the last one repeats. */
let documents: Read[] = [];

/** The entries the page last asked the app to show in the right-click menu. */
let entries: MenuEntry[] = [];

/** Each `export_document` call's arguments, in turn. */
let exported: ArgsOf<"export_document">[];

/** How the app answers `export_document`, which a test sets to answer otherwise. */
let answer: () => Notice | null | Promise<Notice | null>;

let stop: AbortController;

const BIG_DOCUMENT: WaitNote = {
  file: { name: "big.md", path: "C:\\docs\\big.md" },
  size: "100 MB",
};

/** A picture whose `<source>` names a local image, as the core renders one. */
const PICTURE =
  '<picture><source media="(prefers-color-scheme: dark)" srcset="http://image.localhost/C:/lamps/dark.png 2x"><img alt="The dark lamp"></picture>';

beforeEach(async () => {
  mockWindows("document-0");
  documents = [];
  entries = [];
  exported = [];
  // As when the reader chose no file; `contract-export.test.ts` drives the app's answers.
  answer = () => null;
  stop = new AbortController();
  fakeTheAppReading(() => documents, {
    wait_note: (args) => waitNoteAsTheApp(args, BIG_DOCUMENT),
    show_document_menu: (args) => {
      entries = args.entries;
      return null;
    },
    export_document: (args) => {
      exported.push(args);
      return answer();
    },
  });
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await startSettings();
  startCommands(stop.signal);
});

afterEach(() => {
  stop.abort();
  vi.useRealTimers();
  clearMocks();
  document.body.replaceChildren();
});

/** Whether the right-click menu, opened now, offers Export. */
function exportInMenu(): boolean | undefined {
  document.body.dispatchEvent(
    new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
  );
  return menuEntryOf(entries, "exportToHtml")?.enabled;
}

async function showing(html: string): Promise<void> {
  documents = [() => Promise.resolve(html)];
  await startDocumentView(0, stop.signal);
}

/** Chooses Export in the right-click menu, and waits for what it does. */
async function chooseExport(): Promise<void> {
  await tell("menu-command", "exportToHtml");
  await settle();
}

/** The file the page last handed the app, read as a browser reads it. */
function exportedFile(): Document {
  const html = exported.at(-1)?.file.html;
  if (html === undefined) throw new Error("Nothing was exported.");
  return new DOMParser().parseFromString(html, "text/html");
}

/** The text of the exported file's stylesheet. */
function exportedStyles(): string {
  return [...exportedFile().querySelectorAll("style")]
    .map((style) => style.textContent)
    .join("\n");
}

describe("the right-click menu", () => {
  test("offers Export to HTML... right after Print..., without a shortcut", async () => {
    await showing(readme);
    exportInMenu();
    const ids = entries.map((entry) =>
      entry.kind === "command" ? entry.id : entry.kind,
    );
    const print = ids.indexOf("print");
    expect(ids.slice(print, print + 3)).toEqual([
      "print",
      "exportToHtml",
      "separator",
    ]);
    expect(menuEntryOf(entries, "exportToHtml")).toEqual({
      kind: "command",
      id: "exportToHtml",
      label: "Export to HTML...",
      shortcut: undefined,
      enabled: true,
    });
  });

  test("runs Export chosen in it, for the showing in view", async () => {
    await showing(readme);
    await chooseExport();
    expect(exported.map(({ showing }) => showing)).toEqual([0]);
  });

  test("offers no Export in the empty window, and chosen there it does nothing", async () => {
    documents = [];
    await startDocumentView(0, stop.signal);
    expect(exportInMenu()).toBe(false);
    await chooseExport();
    expect(exported).toEqual([]);
  });

  test("offers no Export while only the wait note is in view", async () => {
    documents = [readSentLater(() => {})];
    void startDocumentView(0, stop.signal);
    await vi.advanceTimersByTimeAsync(WAIT_NOTE_MS);
    await vi.waitFor(() => {
      expect(shownWaitNote()).not.toBeNull();
    });
    expect(exportInMenu()).toBe(false);
    await chooseExport();
    expect(exported).toEqual([]);
  });

  test("exports the document in view while another is on its way", async () => {
    documents = [() => Promise.resolve(readme), readSentLater(() => {})];
    await startDocumentView(0, stop.signal);
    await settle();
    await giveAnotherDocument();
    await vi.advanceTimersByTimeAsync(WAIT_NOTE_MS);
    await vi.waitFor(() => {
      expect(shownWaitNote()).not.toBeNull();
    });
    expect(exportInMenu()).toBe(true);
    await chooseExport();
    expect(exported.map(({ showing }) => showing)).toEqual([0]);
    expect(exportedFile().body.textContent).toContain("Tag the version");
  });

  // Ctrl+S and Ctrl+Shift+S stay free for a later "save a copy of the Markdown".
  test("Ctrl+S exports nothing", async () => {
    await showing(readme);
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", {
        ctrlKey: true,
        key: "s",
        code: "KeyS",
        bubbles: true,
        cancelable: true,
      }),
    );
    await settle();
    expect(exported).toEqual([]);
  });
});

describe("the exported file", () => {
  test("keeps the ticks as shown, the file's and the reader's, as checked boxes", async () => {
    await showing(readme);
    const boxes = [
      ...document.querySelectorAll<HTMLInputElement>(
        "article input.task-list-item-checkbox",
      ),
    ];
    expect(boxes.map((box) => box.checked)).toEqual([true, false, false]);
    // The reader unticks the file's tick and ticks the last item.
    boxes[0]?.click();
    boxes[2]?.click();
    await chooseExport();
    const written = [
      ...exportedFile().querySelectorAll<HTMLInputElement>(
        "input.task-list-item-checkbox",
      ),
    ];
    expect(written.map((box) => box.hasAttribute("checked"))).toEqual([
      false,
      false,
      true,
    ]);
    // As GitHub shows them, not tickable in the recipient's browser.
    expect(written.every((box) => box.hasAttribute("disabled"))).toBe(true);
  });

  test("keeps the sections as the reader opened them, still collapsible", async () => {
    await showing(find + readme);
    const [section] = document.querySelectorAll("article details");
    if (!(section instanceof HTMLDetailsElement))
      throw new Error("find.md's section is missing");
    await chooseExport();
    expect(exportedFile().querySelector("details")?.hasAttribute("open")).toBe(
      false,
    );
    section.open = true;
    await chooseExport();
    const details = exportedFile().querySelector("details");
    expect(details?.hasAttribute("open")).toBe(true);
    expect(details?.querySelector("summary")).not.toBeNull();
  });

  test("has no copy buttons nor anything else the page adds, and no script", async () => {
    await showing(code);
    expect(document.querySelector("article button")).not.toBeNull();
    await chooseExport();
    const file = exportedFile();
    expect(file.querySelector(".zeroclipboard-container")).toBeNull();
    expect(file.querySelector("button")).toBeNull();
    expect(file.querySelector("div.highlight")).toBeNull();
    expect(file.querySelectorAll("pre").length).toBe(
      document.querySelectorAll("article pre").length,
    );
    expect(exported.at(-1)?.file.html).not.toMatch(/<script/i);
  });

  // They are the page's line numbers, meaningless to whoever opens the file.
  test("has none of the blocks' line numbers", async () => {
    await showing(readme);
    expect(document.querySelector("article [data-sourcepos]")).not.toBeNull();
    await chooseExport();
    expect(exportedFile().querySelector("[data-sourcepos]")).toBeNull();
    expect(exported.at(-1)?.file.html).not.toContain("data-sourcepos");
  });

  test("is the render in view, even while its reload is on its way", async () => {
    let deliver: (html: string) => void = () => undefined;
    documents = [
      () => Promise.resolve(readme),
      readSentLater((send) => {
        deliver = send;
      }),
    ];
    await startDocumentView(0, stop.signal);
    await settle();
    await saveTheFile();
    await chooseExport();
    expect(exportedFile().body.textContent).toContain("Tag the version");
    deliver(code);
    await settle();
  });

  test("hands the app each image's address as the render wrote it, marked in the file in its place, for the app to embed the local ones", async () => {
    await showing(`${imagesAndLinks}<p>${PICTURE}</p>`);
    await chooseExport();
    const sent = exported.at(-1)?.file;
    if (!sent) throw new Error("Nothing was exported.");
    const shown = document.querySelector("article");
    expect(sent.images).toEqual(
      [...(shown?.querySelectorAll("img[src], source[srcset]") ?? [])].map(
        (image) =>
          image.localName === "img"
            ? { attribute: "src", value: image.getAttribute("src") }
            : { attribute: "srcset", value: image.getAttribute("srcset") },
      ),
    );
    expect(sent.images.map(({ attribute }) => attribute)).toEqual([
      "src",
      "src",
      "src",
      "srcset",
    ]);
    const file = exportedFile();
    expect(
      [...file.querySelectorAll(`[${sent.marker}]`)].map((image) =>
        image.getAttribute(sent.marker),
      ),
    ).toEqual(["0", "1", "2", "3"]);
    // No address is left in the file for the app to miss, so none of the reader's paths is.
    expect(file.querySelector("[src], [srcset]")).toBeNull();
    expect(sent.html).not.toContain("image.localhost");
  });

  // So that no document can hold a marker's name: it can't know the next one.
  test("marks the images with a name made anew for each export", async () => {
    await showing(imagesAndLinks);
    await chooseExport();
    await chooseExport();
    const [first, second] = exported.map(({ file }) => file.marker);
    expect(first).toMatch(/^data-image-[0-9a-f-]{36}$/);
    expect(second).not.toBe(first);
  });

  test("keeps the links as the document wrote them", async () => {
    await showing(imagesAndLinks);
    await chooseExport();
    const file = exportedFile();
    const shown = document.querySelector("article");
    expect(
      [...file.querySelectorAll("a")].map((link) => link.getAttribute("href")),
    ).toEqual(
      [...(shown?.querySelectorAll("a") ?? [])].map((link) =>
        link.getAttribute("href"),
      ),
    );
  });

  test("has a head with the charset first, a viewport for phones and the file's name as its title", async () => {
    await showing(readme);
    await chooseExport();
    const { head, title } = exportedFile();
    expect(exported.at(-1)?.file.html).toMatch(/^<!DOCTYPE html>/i);
    expect(head.firstElementChild?.outerHTML).toBe('<meta charset="utf-8">');
    expect(
      head.querySelector('meta[name="viewport"]')?.getAttribute("content"),
    ).toBe("width=device-width, initial-scale=1");
    expect(title).toBe("a.md");
    // No credit and no generator.
    expect(head.querySelector('meta[name="generator"]')).toBeNull();
  });

  test("inlines github-markdown-css, led by its MIT notice", async () => {
    await showing(readme);
    await chooseExport();
    const styles = exportedStyles();
    expect(styles.startsWith(`/*\n${githubLicense.trim()}\n*/`)).toBe(true);
    // Nothing in the notice ends its comment early.
    expect(githubLicense).not.toContain("*/");
    expect(styles).toContain(githubCss.trim());
  });

  test("shows the document in GitHub's reading width, centered, and lays out only the blocks near the view", async () => {
    await showing(readme);
    await chooseExport();
    const file = exportedFile();
    expect(file.body.classList.contains("markdown-body")).toBe(true);
    const styles = exportedStyles().replace(/\s+/g, " ");
    expect(styles).toContain("max-width: 980px;");
    expect(styles).toContain("margin: 0 auto;");
    expect(styles).toContain("padding: 45px;");
    expect(styles).toMatch(
      /\.markdown-body > \* \{ content-visibility: auto; contain-intrinsic-size: auto 3em; \}/,
    );
  });

  test("takes none of Downlight's own styles", async () => {
    await showing(readme);
    await chooseExport();
    const styles = exportedStyles();
    // Each is Downlight's own, found in its stylesheets: the accent color's and the zoom's
    // variables, the copy buttons' and the view's rules.
    const ownStyles = `${documentCss}\n${accentCss}`;
    for (const own of [
      "--accent-",
      "--document-zoom",
      ".markdown-body .zeroclipboard-container {",
      ".copy-code",
      ".view-scroller",
      "article.markdown-body",
    ]) {
      expect(ownStyles).toContain(own);
      expect(styles).not.toContain(own);
    }
  });
});

describe("what the reader is told", () => {
  test("why, when the app couldn't write it", async () => {
    answer = () => failingWith("Can't export to a.html: the disk is full.");
    await showing(readme);
    await chooseExport();
    expect(document.querySelector(".notice")?.textContent).toContain(
      "the disk is full",
    );
  });
});
