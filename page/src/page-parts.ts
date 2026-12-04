// What the page adds to a render (export-html ticket 01's prefactor): the copy buttons on its code
// blocks (ticket 07) and its task items made tickable (ticket 13). Every render is shown with them.
// Export, which writes the render as the core made it, with the reader's ticks and opened sections
// as shown, takes an inert copy of the view without them (`copyWithoutPageParts`). Copy as
// Markdown and the clean copy read the view itself, and only leave the parts out, by
// `PAGE_PARTS_SELECTOR`. A part the page adds to the view later (the margin's line numbers, say)
// is added and taken away here, and joins `PAGE_PARTS_SELECTOR`.

import {
  addCopyButtons,
  COPY_BUTTON_HOLDER_SELECTOR,
  removeCopyButtons,
} from "./copy";
import { makeTickable, writeTicks } from "./ticks";

/**
 * Selects the parts the page adds to the view that are none of the document's: what Copy as
 * Markdown and the clean copy leave out and Export takes away. print.css, which leaves them off
 * paper, writes the selector out after `.markdown-body`, and print.test.ts checks that it does;
 * document.css styles the copy buttons by GitHub's class names, as github-markdown-css does.
 */
export const PAGE_PARTS_SELECTOR = COPY_BUTTON_HOLDER_SELECTOR;

/**
 * Parses the core's rendered HTML into the view's next content, with the page's parts added. The
 * template's content is inert: its images load only once it is in the view.
 */
export function withPageParts(html: string): DocumentFragment {
  const parsed = document.createElement("template");
  // The HTML comes only from the core's render, never from the page.
  parsed.innerHTML = html;
  addCopyButtons(parsed.content);
  makeTickable(parsed.content);
  return parsed.content;
}

/**
 * A copy of what `view` shows without the page's parts: the render as the core made it, with the
 * reader's ticks and the sections as the reader opened or closed them. It belongs to `into`, a
 * document with no window, so its images never load (a copy in the page's own document would
 * start loading every one). The view stays as it is.
 */
export function copyWithoutPageParts(
  view: Element,
  into: Document,
): DocumentFragment {
  const copy = into.createDocumentFragment();
  for (const child of view.childNodes)
    copy.append(into.importNode(child, true));
  removeCopyButtons(copy);
  writeTicks(copy, view);
  return copy;
}
