// Export (export-html ticket 01): the render in view saved as one standalone HTML file, for
// someone else to open in a browser, in GitHub's look, light or dark as their system is. The page
// builds the file from an inert copy of the view without its own parts (`page-parts.ts`) and the
// blocks' line numbers, so the ticks and opened sections are as shown, and hands it with its
// showing to the app, which asks where to save it, embeds each local image and writes it. The
// file has no script, and its links are as the document wrote them.

import githubCss from "github-markdown-css/github-markdown.css?raw";
import githubLicense from "github-markdown-css/license?raw";
import { askApp, type ExportedFile } from "./app";
import exportCss from "./export.css?raw";
import { showingWhy, showNotice } from "./notice";
import { copyWithoutPageParts } from "./page-parts";
import { renderInView } from "./view";

/**
 * The exported file's stylesheet: github-markdown-css, which follows `prefers-color-scheme` in
 * GitHub's light and dark colors, led by its MIT notice, since its file carries none of its own,
 * and then the file's own rules. The license has no `*` followed by `/`, so it can't end the
 * comment early.
 */
const STYLES = `/*\n${githubLicense.trim()}\n*/\n${githubCss.trim()}\n${exportCss.trim()}\n`;

/** Selects the rendered blocks that carry their line numbers (the core's `data-sourcepos`). */
const LINE_NUMBERED = "[data-sourcepos]";

/**
 * Selects the images whose attribute names where they load from: sanitizing lets a document's
 * `<img>` keep only `src` and its `<source>` only `srcset` (the core's `sanitize.rs`).
 */
const IMAGES = "img[src], source[srcset]";

/**
 * Takes the attribute that names each image in `copy` off it and sets a marker in its place, an
 * attribute named `marker` holding the image's index, and gives the attributes taken, in order.
 * The app finds the markers with a plain search and puts the attributes back with the local images
 * embedded, so it parses no HTML.
 */
function markImages(copy: ParentNode, marker: string): ExportedFile["images"] {
  return [...copy.querySelectorAll(IMAGES)].map((image, index) => {
    const attribute = image.localName === "img" ? "src" : "srcset";
    const value = image.getAttribute(attribute) ?? "";
    image.removeAttribute(attribute);
    image.setAttribute(marker, String(index));
    return { attribute, value };
  });
}

/**
 * The standalone file of what `view` shows, the document's file named `fileName`: the render
 * without the page's parts, in a body that is GitHub's markdown-body, with a head that names the
 * file and inlines the stylesheet. Built in a document with no window, so its images never load.
 */
function exportedFile(view: Element, fileName: string): ExportedFile {
  const file = document.implementation.createHTMLDocument();
  const { head, body } = file;
  // First, within the first bytes of the file, where a browser looks for it.
  const charset = file.createElement("meta");
  charset.setAttribute("charset", "utf-8");
  const viewport = file.createElement("meta");
  viewport.name = "viewport";
  viewport.content = "width=device-width, initial-scale=1";
  const title = file.createElement("title");
  title.textContent = fileName;
  const style = file.createElement("style");
  style.textContent = STYLES;
  head.replaceChildren(charset, viewport, title, style);
  body.className = "markdown-body";
  const copy = copyWithoutPageParts(view, file);
  // The blocks' line numbers in the document's file, which mean nothing to the file's recipient.
  for (const block of copy.querySelectorAll(LINE_NUMBERED))
    block.removeAttribute("data-sourcepos");
  // A token made anew for each export, so no document can hold a marker's name: it can't know it.
  const marker = `data-image-${crypto.randomUUID()}`;
  const images = markImages(copy, marker);
  body.append(copy);
  const html = `<!DOCTYPE html>\n${file.documentElement.outerHTML}\n`;
  // The app would refuse the file anyway; a marker's name anywhere else is a bug, not a case.
  if (html.split(marker).length - 1 !== images.length)
    throw new Error("The exported file holds its images' marker elsewhere.");
  return { html, marker, images };
}

/**
 * Asks the app to export the render in view, and shows what it answers: that the file is written,
 * or why it isn't. Does nothing while the view shows no render: in the empty window, or with only
 * the wait note or why a document can't be shown in view. A document on its way after another
 * exports the one in view, and so does one whose reload hasn't arrived yet.
 */
export function exportToHtml(): void {
  const render = renderInView();
  if (render === null) return;
  const file = exportedFile(render.view, render.file.name);
  showingWhy(
    askApp("export_document", { showing: render.showing, file }).then(
      (written) => {
        if (written !== null) showNotice(written);
      },
    ),
  );
}
