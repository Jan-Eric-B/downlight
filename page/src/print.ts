// Print (print ticket 01): the shown document on paper, or into a PDF, through WebView2's Print
// Preview, laid out by print.css. The page's part is opening the dialog and, while it is open,
// the showing as paper needs it: every collapsed section opened, since paper can't open one, and
// the file's name as the page's title and in each page's top margin, since Save as PDF suggests
// the title as the file's name. Both are given back once the dialog closes, so the screen is as
// it was.

import { renderInView, showsRenderedDocument } from "./view";

/**
 * Opens the print dialog on the shown document. WebView2's browser keys are off (ticket 29), but
 * that turns off only Ctrl+P's own handling, not the call, which opens its Print Preview and
 * returns once it has closed. Does nothing while there is no render to print: in the empty window,
 * or with only the wait note or why a document can't be shown in view. A document on its way after
 * another prints the one in view.
 */
export function print(): void {
  if (showsRenderedDocument()) window.print();
}

/**
 * A CSS string holding `text`, its quotes, backslashes and control characters escaped. A Windows
 * file name holds none of them, but other systems' can, and the page runs there too.
 */
function cssString(text: string): string {
  const escaped = text.replace(
    /["\\\p{Cc}]/gu,
    (character) =>
      `\\${(character.codePointAt(0) ?? 0).toString(16).padStart(6, "0")}`,
  );
  return `"${escaped}"`;
}

/**
 * The sheet that names `fileName` in the top margin of every page. A margin box can't read the
 * page's title, and CSS can't take text from the page any other way Chromium supports, so the
 * page writes the rule as printing starts. A constructed sheet rather than a `<style>` element,
 * which the app's CSP (no 'unsafe-inline' for styles) would drop.
 */
function marginSheet(fileName: string): CSSStyleSheet {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(
    `@page { @top-center { content: ${cssString(fileName)}; } }`,
  );
  return sheet;
}

/**
 * Lays the showing out for paper as printing starts (`beforeprint`) and gives it back once the
 * dialog has closed (`afterprint`). The signal removes the listeners again, for the tests.
 */
export function startPrint(signal?: AbortSignal): void {
  /**
   * What printing changed, to give back after: the sections it opened, the title it replaced and
   * the sheet naming the file in the pages' margins.
   */
  let changed: {
    opened: HTMLDetailsElement[];
    title: string;
    sheet: CSSStyleSheet | null;
  } | null = null;

  const giveBack = () => {
    if (changed === null) return;
    const { opened, title, sheet } = changed;
    changed = null;
    for (const details of opened) details.open = false;
    document.title = title;
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
      (adopted) => adopted !== sheet,
    );
  };

  addEventListener(
    "beforeprint",
    () => {
      giveBack();
      const render = renderInView();
      const opened = [
        ...(render?.view.querySelectorAll<HTMLDetailsElement>(
          "details:not([open])",
        ) ?? []),
      ];
      for (const details of opened) details.open = true;
      const title = document.title;
      let sheet: CSSStyleSheet | null = null;
      if (render !== null) {
        document.title = render.file.name;
        sheet = marginSheet(render.file.name);
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      }
      changed = { opened, title, sheet };
    },
    { signal },
  );
  addEventListener("afterprint", giveBack, { signal });
}
