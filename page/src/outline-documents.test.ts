import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  closeOutlineWindow,
  ctrlShiftO,
  filterBox,
  flyout,
  isOpen,
  note,
  openOutlineWindow,
  outlineButton,
  press,
  pressOutlineButton,
  readInTurn,
  rowNames,
  rows,
  sections,
  selected,
  showAt,
  typeInFilter,
} from "./outline-test-support";
import { afterNextFrame } from "./reading-position";
import {
  giveAnotherDocument,
  landed,
  nextShown,
  readSentLater,
  saveTheFile,
  scroller,
  shownWaitNote,
  type Read,
} from "./test-support";
import { WAIT_NOTE_MS } from "./wait-note";

// The Outline across reloads, other documents and the empty window (Outline ticket 04): a reload
// keeps it open with what the reader typed and chose, another document or a Wait note closes it,
// and when it lists nothing it says why. Its window is described in outline-test-support.ts.

beforeEach(openOutlineWindow);

afterEach(closeOutlineWindow);

/**
 * A read of a document of second-level headings named `texts`, the first on line 1 and each two
 * lines on, each with its text in lower case and hyphens as its id.
 */
function headingsDocument(...texts: string[]): Read {
  const html = texts
    .map((text, index) => {
      const line = String(index * 2 + 1);
      const id = text.toLowerCase().replaceAll(" ", "-");
      return `<h2 id="${id}" data-sourcepos="${line}:1-${line}:20">${text}</h2>`;
    })
    .join("\n");
  return () => Promise.resolve(html);
}

/** A read of a document of `count` second-level headings (`sections`). */
function sectionsDocument(count: number): Read {
  return () => Promise.resolve(sections(count));
}

/** Saves the document's file, as the app's watch tells it, and resolves once its reload is in. */
async function reload(): Promise<void> {
  const shown = nextShown();
  await saveTheFile();
  await shown;
}

// A reload.

test("a reload keeps an open Outline open, with its filter, its selected heading and a heading the reload added", async () => {
  readInTurn(
    headingsDocument("Lamps", "Wicks", "Oil", "Glass"),
    headingsDocument("Lamps", "Cotton wicks", "Wicks", "Oil", "Glass", "Masts"),
  );
  await showAt(1);
  ctrlShiftO();
  typeInFilter("s");
  press("ArrowDown");
  expect(rowNames()).toEqual([
    "Lamps, level 2",
    "Wicks, level 2",
    "Glass, level 2",
  ]);
  expect(selected()).toBe("Wicks, level 2");

  await reload();
  await landed();
  expect(isOpen()).toBe(true);
  expect(outlineButton().getAttribute("aria-expanded")).toBe("true");
  expect(filterBox().value).toBe("s");
  expect(document.activeElement).toBe(filterBox());
  expect(rowNames()).toEqual([
    "Lamps, level 2",
    "Cotton wicks, level 2",
    "Wicks, level 2",
    "Glass, level 2",
    "Masts, level 2",
  ]);
  expect(selected()).toBe("Wicks, level 2");
  expect(note()).toBe("");
});

test("while a reload's headings are listed again, the Outline keeps its rows and its selection, and says nothing", async () => {
  readInTurn(headingsDocument("Lamps", "Wicks", "Oil"));
  await showAt(1);
  ctrlShiftO();
  press("ArrowDown");

  await reload();
  // The reload is in the view, and its list of headings not built yet.
  expect(isOpen()).toBe(true);
  expect(rowNames()).toEqual([
    "Lamps, level 2",
    "Wicks, level 2",
    "Oil, level 2",
  ]);
  expect(selected()).toBe("Wicks, level 2");
  expect(note()).toBe("");
});

test("a reload of a long document keeps its selected heading when it is listed only after the first slice of headings", async () => {
  readInTurn(sectionsDocument(3000));
  // The view's top at "Section 2500", on line 5001.
  await showAt(5001, 10);
  ctrlShiftO();
  expect(selected()).toBe("Section 2500, level 2");

  await reload();
  await afterNextFrame();
  expect(isOpen()).toBe(true);
  expect(selected()).toBe("Section 2500, level 2");
  expect(note()).toBe("");
  await landed();
  expect(selected()).toBe("Section 2500, level 2");
  expect(rowNames()).toContain("Section 2505, level 2");
});

test("clearing the box while a reload's headings are listed again selects the reading position's heading once they are", async () => {
  readInTurn(sectionsDocument(3000));
  // The view's top at "Section 2500", on line 5001.
  await showAt(5001, 10);
  ctrlShiftO();
  typeInFilter("section 1");
  expect(selected()).toBe("Section 1, level 2");

  await reload();
  await afterNextFrame();
  typeInFilter("");
  // The held rows keep the reader's selection until the reload's rows come.
  expect(selected()).toBe("Section 1, level 2");
  await landed();
  expect(rows().length).toBeLessThan(60);
  expect(selected()).toBe("Section 2500, level 2");
});

test("a reload that removed the selected heading selects the first kept row", async () => {
  readInTurn(
    headingsDocument("Lamps", "Wicks", "Oil", "Glass"),
    headingsDocument("Lamps", "Oil", "Glass", "Masts"),
  );
  await showAt(1);
  ctrlShiftO();
  typeInFilter("s");
  press("ArrowDown");
  expect(selected()).toBe("Wicks, level 2");

  await reload();
  await landed();
  expect(isOpen()).toBe(true);
  expect(rowNames()).toEqual([
    "Lamps, level 2",
    "Glass, level 2",
    "Masts, level 2",
  ]);
  expect(selected()).toBe("Lamps, level 2");
});

test("a reload that leaves no headings says No headings in this document", async () => {
  readInTurn(headingsDocument("Lamps", "Wicks"), () =>
    Promise.resolve('<p data-sourcepos="1:1-1:5">Plain</p>'),
  );
  await showAt(1);
  ctrlShiftO();

  await reload();
  await landed();
  expect(isOpen()).toBe(true);
  expect(rows()).toEqual([]);
  expect(note()).toBe("No headings in this document");
  expect(filterBox().disabled).toBe(true);
});

// Other documents.

test("giving the window another document closes the Outline, and opening it again lists that document's headings", async () => {
  readInTurn(
    headingsDocument("Lamps", "Wicks"),
    headingsDocument("Masts", "Sails"),
  );
  await showAt(1);
  ctrlShiftO();
  typeInFilter("w");

  const shown = nextShown();
  await giveAnotherDocument();
  await shown;
  expect(isOpen()).toBe(false);
  expect(outlineButton().getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(scroller());

  await landed();
  ctrlShiftO();
  expect(filterBox().value).toBe("");
  expect(rowNames()).toEqual(["Masts, level 2", "Sails, level 2"]);
});

test("Back to the document before closes the Outline", async () => {
  readInTurn(
    headingsDocument("Lamps", "Wicks"),
    headingsDocument("Masts", "Sails"),
    headingsDocument("Lamps", "Wicks"),
  );
  await showAt(1);
  const given = nextShown();
  await giveAnotherDocument();
  await given;
  await landed();
  ctrlShiftO();
  expect(rowNames()).toEqual(["Masts, level 2", "Sails, level 2"]);

  const returned = nextShown();
  press("ArrowLeft", { altKey: true });
  await returned;
  expect(isOpen()).toBe(false);
  await landed();
  ctrlShiftO();
  expect(rowNames()).toEqual(["Lamps, level 2", "Wicks, level 2"]);
});

/** Gives the window another document that is still on its way, and resolves once its wait note shows. */
async function giveADocumentOnItsWay(): Promise<void> {
  await giveAnotherDocument();
  await vi.advanceTimersByTimeAsync(WAIT_NOTE_MS);
  await vi.waitFor(() => {
    expect(shownWaitNote()).not.toBeNull();
  });
}

test("a wait note for another document closes the Outline, which says No document while it shows, and closes again when the document arrives", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  let deliver: (html: string) => void = () => {};
  readInTurn(
    headingsDocument("Lamps", "Wicks"),
    readSentLater((send) => (deliver = send)),
  );
  await showAt(1);
  ctrlShiftO();

  await giveADocumentOnItsWay();
  expect(isOpen()).toBe(false);
  ctrlShiftO();
  expect(isOpen()).toBe(true);
  expect(rows()).toEqual([]);
  expect(note()).toBe("No document");
  expect(filterBox().disabled).toBe(true);

  const shown = nextShown();
  deliver('<h2 id="masts" data-sourcepos="1:1-1:8">Masts</h2>');
  await shown;
  expect(isOpen()).toBe(false);
  await landed();
  ctrlShiftO();
  expect(rowNames()).toEqual(["Masts, level 2"]);
  expect(filterBox().disabled).toBe(false);
});

test("after Stop, the Outline lists the document in view again", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  readInTurn(
    headingsDocument("Lamps", "Wicks"),
    readSentLater(() => undefined),
  );
  await showAt(1);
  await giveADocumentOnItsWay();
  shownWaitNote()?.querySelector("button")?.click();
  await vi.waitFor(() => {
    expect(shownWaitNote()).toBeNull();
  });

  ctrlShiftO();
  expect(rowNames()).toEqual(["Lamps, level 2", "Wicks, level 2"]);
  expect(note()).toBe("");
});

// Nothing to list.

test("in a document without headings the Outline says No headings in this document as a live status, its filter box disabled", async () => {
  readInTurn(() => Promise.resolve('<p data-sourcepos="1:1-1:5">Plain</p>'));
  await showAt(1);
  pressOutlineButton();
  expect(isOpen()).toBe(true);
  expect(rows()).toEqual([]);
  expect(note()).toBe("No headings in this document");
  expect(flyout().querySelector('[role="status"]')?.textContent).toBe(
    "No headings in this document",
  );
  expect(filterBox().disabled).toBe(true);
  expect(filterBox().hasAttribute("aria-activedescendant")).toBe(false);
  expect(flyout().contains(document.activeElement)).toBe(true);

  press("Escape");
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(outlineButton());
});

test("in the empty window the Outline says No document, its filter box disabled, and Esc closes it", async () => {
  readInTurn(() => Promise.resolve(null));
  await showAt(1);
  ctrlShiftO();
  expect(isOpen()).toBe(true);
  expect(rows()).toEqual([]);
  expect(note()).toBe("No document");
  expect(filterBox().disabled).toBe(true);
  expect(flyout().contains(document.activeElement)).toBe(true);

  press("Escape");
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(scroller());
});

test("in a window that can't read its document's file the Outline says No document, its filter box disabled", async () => {
  readInTurn(() => Promise.reject(new Error("The file can't be read.")));
  await showAt(1);
  ctrlShiftO();
  expect(isOpen()).toBe(true);
  expect(rows()).toEqual([]);
  expect(note()).toBe("No document");
  expect(filterBox().disabled).toBe(true);
});

test("closing without a choice puts the focus in the document when what had it is gone, as a reload replaced the link it was on", async () => {
  readInTurn(() =>
    Promise.resolve(
      '<h2 id="lamps" data-sourcepos="1:1-1:8">Lamps</h2>\n<p data-sourcepos="3:1-3:12"><a href="#lamps">Lamps</a></p>',
    ),
  );
  await showAt(1);
  const link = document.querySelector<HTMLElement>('a[href="#lamps"]');
  link?.focus();
  expect(document.activeElement).toBe(link);
  ctrlShiftO();

  await reload();
  await landed();
  expect(isOpen()).toBe(true);
  press("Escape");
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(scroller());
});

test("each opening says its note again, so a screen reader hears it", async () => {
  readInTurn(() => Promise.resolve(null));
  await showAt(1);
  ctrlShiftO();
  ctrlShiftO();
  expect(note()).toBe("");
  ctrlShiftO();
  expect(note()).toBe("No document");
});
