import { describe, expect, test } from "vitest";
import {
  copyWithoutPageParts,
  PAGE_PARTS_SELECTOR,
  withPageParts,
} from "./page-parts";
import { writeTicks } from "./ticks";

// What the page adds to a render (export-html ticket 01's prefactor): the copy buttons and the
// tickable task items go in as every render is shown, and an inert copy of the view gives back the
// render as the core made it, as Export and the clean copy need it.

/** Every rendered fixture the core commits, by its file. */
const fixtures = Object.entries(
  import.meta.glob<string>("../../core/tests/fixtures/*.html", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
);

/** `html` as the page's parser reads it and writes it back, with nothing added or taken. */
function asParsed(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  return template.innerHTML;
}

/** A view showing `html` as the page shows every render. */
function viewShowing(html: string): HTMLElement {
  const view = document.createElement("article");
  view.append(withPageParts(html));
  return view;
}

/** A copy of `view` without the page's parts, in a document of its own with no window. */
function copyOf(view: Element): DocumentFragment {
  return copyWithoutPageParts(
    view,
    document.implementation.createHTMLDocument(""),
  );
}

/** The HTML of `fragment`, as an element of its own document writes it. */
function htmlOf(fragment: DocumentFragment): string {
  const holder = fragment.ownerDocument.createElement("div");
  holder.append(fragment);
  return holder.innerHTML;
}

test("the fixtures are all read", () => {
  expect(fixtures.length).toBeGreaterThanOrEqual(10);
});

describe.each(fixtures)("%s", (_file, html) => {
  test("comes back from the view without the page's parts, as the core rendered it", () => {
    const copy = copyOf(viewShowing(html));
    expect(htmlOf(copy)).toBe(asParsed(html));
  });
});

test("a view of code holds copy buttons, and its copy none", () => {
  const code = fixtures.find(([file]) => file.endsWith("/code.html"))?.[1];
  const view = viewShowing(code ?? "");
  expect(view.querySelectorAll(PAGE_PARTS_SELECTOR).length).toBe(
    view.querySelectorAll("pre").length,
  );
  const copy = copyOf(view);
  expect(copy.querySelector(PAGE_PARTS_SELECTOR)).toBeNull();
  expect(copy.querySelector("button")).toBeNull();
  expect(copy.querySelector("div.highlight")).toBeNull();
});

describe("task items", () => {
  const items = `<ul class="contains-task-list">
<li class="task-list-item"><input type="checkbox" class="task-list-item-checkbox" checked="" disabled=""> lit</li>
<li class="task-list-item"><input type="checkbox" class="task-list-item-checkbox" disabled=""> unlit</li>
</ul>`;

  function boxesIn(root: ParentNode): HTMLInputElement[] {
    return [
      ...root.querySelectorAll<HTMLInputElement>(
        "input.task-list-item-checkbox",
      ),
    ];
  }

  test("are tickable in the view", () => {
    expect(boxesIn(viewShowing(items)).map((box) => box.disabled)).toEqual([
      false,
      false,
    ]);
  });

  // The copy is a clone of the view, so its items are the view's: a count that differs is a bug,
  // and ticks written by place would land on the wrong items.
  test("can't be written into a copy with another number of them", () => {
    const view = viewShowing(items);
    const copy = viewShowing(items);
    copy.querySelector("li")?.remove();
    expect(() => {
      writeTicks(copy, view);
    }).toThrow();
  });

  test("leave the view as it was", () => {
    const view = viewShowing(items);
    const [first] = boxesIn(view);
    if (first) first.checked = false;
    copyOf(view);
    expect(boxesIn(view).map((box) => [box.checked, box.disabled])).toEqual([
      [false, false],
      [false, false],
    ]);
  });
});
