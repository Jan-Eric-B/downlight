// The page's side of the `export_document.json` contract samples (ticket 27, beside
// `contract.test.ts`): the app's answers and failure for Export are driven through the page, and
// the file the page sends is checked against the app's sample of the file it takes, so that a
// change to their shape on either side fails a test.
import { clearMocks, mockWindows } from "@tauri-apps/api/mocks";
import { afterEach, beforeEach, expect, test } from "vitest";
import imagesAndLinks from "../../core/tests/fixtures/images-and-links.html?raw";
import readme from "../../core/tests/fixtures/readme.html?raw";
import type { ExportedFile, Notice } from "./app";
import { startCommands } from "./commands";
import { startSettings } from "./settings";
import {
  exportDocumentSample,
  exportedFileSample,
  failingWith,
  fakeTheAppReading,
  keysSent,
  settle,
  tell,
} from "./test-support";
import { startDocumentView } from "./view";

let stopPage: AbortController;

beforeEach(() => {
  mockWindows("document-0");
  stopPage = new AbortController();
});

afterEach(() => {
  stopPage.abort();
  clearMocks();
  document.body.replaceChildren();
});

/** Exports the shown readme with the app answering as `answer` does, and gives the notice shown. */
async function exportAnswered(
  answer: () => Notice | null | Promise<Notice | null>,
): Promise<Element | null> {
  fakeTheAppReading(() => [() => Promise.resolve(readme)], {
    export_document: answer,
  });
  await startSettings();
  startCommands(stopPage.signal);
  await startDocumentView(0, stopPage.signal);
  await settle();
  await tell("menu-command", "exportToHtml");
  await settle();
  return document.querySelector(".notice");
}

/** The text a notice naming a file shows, as `before`, the file and its folder, and `after`. */
function shownText(notice: Notice | null): string {
  if (notice === null || typeof notice === "string")
    throw new Error("The sample names no file.");
  const { before, file, after } = notice;
  return `${before}${file.name} in ${file.folder ?? ""}${after}`;
}

test("the app's answer that the file is written shows, naming the file in bold", async () => {
  const exported = exportDocumentSample("exported");
  const notice = await exportAnswered(() => exported);
  expect(notice?.lastElementChild?.textContent).toBe(shownText(exported));
  expect(notice?.querySelector("strong")?.textContent).toBe("a.html");
});

test("the app's answer that no file was chosen shows nothing", async () => {
  const chosenNothing = exportDocumentSample("choseNothing");
  expect(chosenNothing).toBeNull();
  expect(await exportAnswered(() => chosenNothing)).toBeNull();
});

test("the app's refusal to write over the document itself shows why, naming it in bold", async () => {
  const refused = exportDocumentSample("overTheDocument");
  const notice = await exportAnswered(() =>
    failingWith(refused ?? "The sample is null."),
  );
  expect(notice?.lastElementChild?.textContent).toBe(shownText(refused));
  expect(notice?.querySelector("strong")?.textContent).toBe("a.md");
});

/** Each image's attribute and the keys it reaches the app with, such as `src: attribute, value`. */
function imageShapes(file: ExportedFile): string[] {
  return [
    ...new Set(
      file.images.map(
        (image) => `${image.attribute}: ${keysSent(image).join(", ")}`,
      ),
    ),
  ].toSorted();
}

/** Whether `file` marks each of its images as ` <marker>="<index>"`, as the app finds them. */
function marksEachImage(file: ExportedFile): boolean {
  return file.images.every((_, index) =>
    file.html.includes(` ${file.marker}="${String(index)}"`),
  );
}

test("the page's file for Export is the one the app takes, its images marked as the app finds them", async () => {
  const sent: ExportedFile[] = [];
  const picture =
    '<picture><source media="(prefers-color-scheme: dark)" srcset="http://image.localhost/C:/lamps/dark.png 2x"><img alt="The dark lamp"></picture>';
  fakeTheAppReading(
    () => [() => Promise.resolve(`${imagesAndLinks}<p>${picture}</p>`)],
    {
      export_document: ({ file }) => {
        sent.push(file);
        return null;
      },
    },
  );
  await startSettings();
  startCommands(stopPage.signal);
  await startDocumentView(0, stopPage.signal);
  await settle();
  await tell("menu-command", "exportToHtml");
  await settle();

  const sample = exportedFileSample();
  const [file] = sent;
  if (!file) throw new Error("Nothing was exported.");
  expect(keysSent(file)).toEqual(keysSent(sample));
  expect(imageShapes(file)).toEqual(imageShapes(sample));
  // A marker's name is `data-image-` and the token, which the app checks.
  for (const { marker } of [file, sample])
    expect(marker).toMatch(/^data-image-[0-9a-f-]+$/);
  expect(marksEachImage(sample)).toBe(true);
  expect(marksEachImage(file)).toBe(true);
});
