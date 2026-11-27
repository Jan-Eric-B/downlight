// The Outline (Outline ticket 02): a flyout under its title bar button, as the settings flyout
// hangs under the gear, that lists the shown document's headings from h1 to h4, indented by level,
// with the heading of the section at the reading position selected. Typing in its box keeps only
// the headings whose text holds what was typed, folded as Find folds text (Outline ticket 03).
// Enter or a click goes to a heading as a heading link does, so Back returns. It lies over the
// document, so opening and closing it never moves the reading position.
//
// Its rows come from the shared list of headings (headings.ts), so they are the headings the
// overview ruler marks and the jump keys step to. Only the rows in the list's view and a margin
// around them exist as elements, so opening it and each keystroke in its box cost the same in a
// document of tens of thousands of headings as in a short one, but for one pass over the
// headings' texts (Outline spec, "Only the rows near the list's view exist").
//
// The box is a text field, so the keys that edit text act in it as in Find's box: the command
// table leaves Paste and Copy as Markdown to a field, the clean copy leaves a field's copy to the
// webview, and nothing in the page takes Ctrl+A or Ctrl+Z.
//
// The button is the `outline` command's (commands.ts), which only toggles the flyout. It is a
// title bar flyout (title-bar-flyout.ts), as the settings flyout is: that module places it under
// the button, sets the button's `aria-expanded`, closes it on a pointer down outside, keeps it
// and the settings flyout from being open together, and tells the title bar that one is open, so
// the bar stays in view in full screen (Outline ticket 05). Find closes it as it opens. Its own
// Esc goes before Find's, Stop's and full screen's, which ask whether it is open (Outline ticket
// 05), and so does where the focus goes as it closes (story 14).
//
// It always lists the document the reader is reading, or says why it lists nothing (Outline
// ticket 04): a reload keeps it open with its filter and its selected heading, by its id; another
// document, a return through History and a wait note for a new document close it. With nothing to
// list, "No headings in this document" or "No document", its box is disabled and the flyout takes
// the focus itself, so its keys still reach it.
import { foldText } from "./fold";
import {
  documentHeadings,
  headingsAround,
  whenHeadingsChange,
  type DocumentHeading,
  type HeadingList,
} from "./headings";
import { readingBlock, type ScrolledView } from "./reading-position";
import { titleBarFlyout, type TitleBarFlyout } from "./title-bar-flyout";
import {
  SCROLLER_SELECTOR,
  visitHeading,
  whenDocumentShown,
  type ShownReason,
} from "./view";
import { whenWaitNoteChanges } from "./wait-note";

/**
 * The height of each row of the list, in px. Fixed, so the list knows where every row is without
 * laying them out, and is as high as all of its rows without having them. The stylesheet takes it
 * from `ROW_HEIGHT_PROPERTY` (outline.css), so the two never differ.
 */
export const OUTLINE_ROW_HEIGHT = 28;

/** The custom property the flyout gives its rows' height in. */
const ROW_HEIGHT_PROPERTY = "--outline-row-height";

/** The rows kept as elements beyond each edge of the list's view, so a short scroll shows rows. */
const MARGIN_ROWS = 10;

const FLYOUT_ID = "outline";
const LIST_ID = "outline-list";
const ROW_ID_PREFIX = "outline-row-";

/** Puts the focus in the document, so the keys scroll it again, without scrolling it. */
function focusDocument(): void {
  document
    .querySelector<HTMLElement>(SCROLLER_SELECTOR)
    ?.focus({ preventScroll: true });
}

/**
 * Each heading's text folded for the filter, folded once: a list that grows keeps the headings it
 * had, and a rebuilt one has new ones, which the map lets go of with the list.
 */
const foldedTexts = new WeakMap<DocumentHeading, string>();

function foldedText(heading: DocumentHeading): string {
  let folded = foldedTexts.get(heading);
  if (folded === undefined) {
    folded = foldText(heading.text);
    foldedTexts.set(heading, folded);
  }
  return folded;
}

/** The flyout, its rows and which one is selected. */
class Outline {
  readonly element: HTMLElement;
  /** Hangs it from its button, opens and closes it, as the settings flyout is. */
  readonly flyout: TitleBarFlyout;
  readonly box: HTMLInputElement;
  readonly list: HTMLElement;
  /** As high as all of the rows, so the list's scroll bar is true; holds the rows that exist. */
  private readonly sizer: HTMLElement;
  /** Says why the list shows no rows, such as "No headings match"; empty while it shows some. */
  private readonly note: HTMLElement;
  /** The view and its scroller, once the view showed something. */
  private shown: ScrolledView | undefined;
  private headings: readonly DocumentHeading[] = [];
  /** Whether `headings` are all of the shown document's. */
  private complete = false;
  /** Whether the list the rows come from is of a document, as the list of headings says. */
  private ofDocument = false;
  /** Whether a wait note for a new document shows, so the document in view is being left. */
  private waiting = false;
  /**
   * Whether the rows are held for a reload: they stay as they were drawn, of the content the
   * reload replaced, until the new list of headings is complete (`takeReload`), so the Outline
   * neither drops the selection nor says the document has no headings while the list is built.
   */
  private holding = false;
  /**
   * Whether the reader cleared the box while the rows were held, so the reload's rows select the
   * reading position's heading: the held headings are gone from the view, and can't be placed
   * against it.
   */
  private selectReadingPositionOnTake = false;
  /**
   * The headings the filter keeps, as indices into `headings`, in order: the rows the list shows.
   * Undefined while the box is empty, when every heading is a row.
   */
  private kept: readonly number[] | undefined;
  /** The selected row, by its place among the rows shown. */
  private selected = 0;
  /**
   * How far the list is scrolled, in px, as the Outline last set it or the reader scrolled it: the
   * rows are drawn from it, so they never wait for the list's own scroll to be laid out.
   */
  private scrolled = 0;
  /** Where the focus was when the Outline opened, for closing without a choice (story 14). */
  private focusBefore: Element | null = null;

  constructor(signal?: AbortSignal) {
    this.element = document.createElement("div");
    this.element.id = FLYOUT_ID;
    this.element.className = "outline-flyout";
    this.element.setAttribute("role", "dialog");
    this.element.setAttribute("aria-label", "Outline");
    this.element.hidden = true;
    // Takes the focus while its box is disabled, which can't, so Esc and the command still work.
    this.element.tabIndex = -1;
    this.element.style.setProperty(
      ROW_HEIGHT_PROPERTY,
      `${String(OUTLINE_ROW_HEIGHT)}px`,
    );

    this.box = document.createElement("input");
    this.box.type = "text";
    this.box.className = "outline-filter";
    this.box.placeholder = "Filter headings";
    this.box.setAttribute("aria-label", "Filter headings");
    this.box.setAttribute("role", "combobox");
    this.box.setAttribute("aria-autocomplete", "list");
    // The list shows whenever the box does: it is no drop-down that opens apart from the flyout.
    this.box.setAttribute("aria-expanded", "true");
    this.box.setAttribute("aria-controls", LIST_ID);
    this.box.spellcheck = false;
    this.box.autocomplete = "off";

    this.list = document.createElement("div");
    this.list.id = LIST_ID;
    this.list.className = "outline-list";
    this.list.setAttribute("role", "listbox");
    this.list.setAttribute("aria-label", "Headings");
    this.sizer = document.createElement("div");
    this.sizer.className = "outline-rows";
    this.list.append(this.sizer);

    // Outside the list box, whose children are its options; there from the start, so a screen
    // reader announces each change of its text.
    this.note = document.createElement("div");
    this.note.className = "outline-note";
    this.note.setAttribute("role", "status");

    this.element.append(this.box, this.list, this.note);
    document.body.append(this.element);

    this.flyout = titleBarFlyout(
      {
        element: this.element,
        command: "outline",
        opened: () => {
          this.opened();
        },
        closed: (returnFocus, hadFocus) => {
          this.closed(returnFocus, hadFocus);
        },
        resized: () => {
          this.windowResized();
        },
      },
      signal,
    );
  }

  get isOpen(): boolean {
    return this.flyout.isOpen;
  }

  /**
   * The view's content was replaced. A reload, which is always of a rendered document, keeps the
   * Outline open, its rows held until the new list of headings is complete (`headingsChanged`);
   * another document or a return closes it, as it lists a document the reader is no longer
   * reading.
   */
  documentShown(shown: ScrolledView, reason: ShownReason): void {
    this.shown = shown;
    if (reason === "reload" && this.isOpen) this.holding = true;
    else this.close(false);
  }

  /**
   * A wait note for a new document showed or hid. Showing, it closes the Outline, whose rows are
   * of the document being left; hidden while the Outline is open, as after Stop, the Outline
   * lists the document in view again.
   */
  waitNoteChanged(shows: boolean): void {
    this.waiting = shows;
    if (shows) this.close(false);
    else if (this.isOpen) this.listAnew();
  }

  /** The flyout shows, under its button: it lists the document anew and takes the focus. */
  private opened(): void {
    this.focusBefore = document.activeElement;
    this.listAnew();
    if (this.box.disabled) this.element.focus({ preventScroll: true });
    else this.box.focus({ preventScroll: true });
  }

  /**
   * The rows of the shared list as it is now, through no filter, the reading position's heading
   * selected: the filter isn't remembered from one opening to the next (Outline spec, Out of
   * Scope).
   */
  private listAnew(): void {
    this.holding = false;
    this.selectReadingPositionOnTake = false;
    const list = documentHeadings();
    this.ofDocument = list.describesDocument;
    // A list of content the view no longer shows has no rows yet; its rebuild brings them.
    const listed = list.describesView() && !this.waiting;
    this.headings = listed ? list.headings : [];
    this.complete = listed && list.complete;
    this.box.value = "";
    this.showWholeList();
  }

  /**
   * Every heading a row, the reading position's selected in the middle of the list's view. While
   * the rows are held for a reload, the held selection stays, and the reload's rows select the
   * reading position's heading once they come.
   */
  private showWholeList(): void {
    if (this.holding) {
      this.selected = this.indexAt(this.selected) ?? 0;
      this.kept = undefined;
      this.selectReadingPositionOnTake = true;
      this.sizeList();
      this.keepSelectedInView();
      this.draw();
      return;
    }
    this.kept = undefined;
    this.selected = this.sectionAtReadingPosition();
    this.sizeList();
    const view = this.list.clientHeight;
    this.scrollListTo(
      this.selected * OUTLINE_ROW_HEIGHT + OUTLINE_ROW_HEIGHT / 2 - view / 2,
    );
    this.draw();
  }

  /**
   * The reader changed the box's text: the rows are the headings whose text contains it, both
   * folded as Find folds text, with the first of them selected, and an empty box gives back the
   * whole list. One pass over the headings' texts, plus the rows drawn.
   */
  filterChanged(): void {
    if (!this.isOpen) return;
    if (this.box.value === "") {
      this.showWholeList();
      return;
    }
    this.selectReadingPositionOnTake = false;
    this.kept = this.filtered();
    this.selected = 0;
    this.sizeList();
    this.scrollListTo(0);
    this.draw();
  }

  /** The indices of the headings whose folded text holds the box's, in order. */
  private filtered(): number[] {
    const query = foldText(this.box.value);
    const kept: number[] = [];
    this.headings.forEach((heading, index) => {
      if (foldedText(heading).includes(query)) kept.push(index);
    });
    return kept;
  }

  /** How many rows the list shows: the headings the filter keeps, or every heading. */
  private rowCount(): number {
    return this.kept?.length ?? this.headings.length;
  }

  /** The index into `headings` of the row at `position` among the rows shown. */
  private indexAt(position: number): number | undefined {
    const index = this.kept ? this.kept[position] : position;
    return index !== undefined && index < this.headings.length
      ? index
      : undefined;
  }

  /** The heading of the row at `position` among the rows shown. */
  private headingAt(position: number): DocumentHeading | undefined {
    const index = this.indexAt(position);
    return index === undefined ? undefined : this.headings[index];
  }

  /**
   * Closes the Outline. With `returnFocus`, as Esc and the command close it without a choice, the
   * focus goes back where it was when the Outline opened (story 14): to the button a keyboard
   * reader opened it from, or to Find's box, say, or else to the document when that is gone or
   * can't take it. Otherwise the focus is left to what closes it (a pointer down outside, the
   * settings flyout, Find, another document), unless it was in the Outline: the box it was in is
   * hidden now, so it goes to the document rather than nowhere, as after a choice (story 44).
   */
  close(returnFocus: boolean): void {
    this.flyout.close(returnFocus);
  }

  /** The flyout is hidden: it lets go of a held reload and puts the focus where it goes. */
  private closed(returnFocus: boolean, hadFocus: boolean): void {
    this.holding = false;
    this.selectReadingPositionOnTake = false;
    // Emptied, so the next opening's note is a change a screen reader announces.
    this.note.textContent = "";
    if (returnFocus) this.returnFocus();
    else if (hadFocus) focusDocument();
    this.focusBefore = null;
  }

  /** Puts the focus back where it was when the Outline opened, or else in the document. */
  private returnFocus(): void {
    const before = this.focusBefore;
    if (
      before instanceof HTMLElement &&
      before !== document.body &&
      before.isConnected &&
      before.closest("[hidden]") === null
    ) {
      before.focus({ preventScroll: true });
      // A disabled control, say, doesn't take it.
      if (document.activeElement === before) return;
    }
    focusDocument();
  }

  /**
   * The window's size changed while open, and the flyout was placed under its button again: the
   * list, whose view grew or shrank with the window, scrolls within its new ends and draws the
   * rows it shows.
   */
  private windowResized(): void {
    this.scrollListTo(this.scrolled);
    this.draw();
  }

  /**
   * The row of the section holding the reading position: the last heading at or before the block
   * at the top of the view, or the first row before any heading.
   */
  private sectionAtReadingPosition(): number {
    if (!this.shown) return 0;
    const { section } = headingsAround(this.headings, readingBlock(this.shown));
    return Math.max(0, section);
  }

  /**
   * The list grew or was rebuilt while open: its rows follow, through the filter, the selection
   * where it was. Held rows wait for a reload's list to be complete.
   */
  headingsChanged(): void {
    if (!this.isOpen || this.waiting) return;
    const list = documentHeadings();
    // A list being rebuilt is of no content yet: the rows drawn stay until it is.
    if (!list.describesView()) return;
    if (this.holding) {
      if (list.complete) this.takeReload(list);
      return;
    }
    this.takeList(list);
    if (this.kept) this.kept = this.filtered();
    this.selected = Math.min(this.selected, Math.max(0, this.rowCount() - 1));
    this.sizeList();
    this.draw();
  }

  private takeList(list: HeadingList): void {
    this.headings = list.headings;
    this.complete = list.complete;
    this.ofDocument = list.describesDocument;
  }

  /**
   * A reload's list is complete: the rows are its own through the filter, with the heading that
   * was selected in the held rows selected again, found by its id, or else the first kept row,
   * as when its text changed so that the filter no longer keeps it. A box the reader cleared
   * while the rows were held selects the reading position's heading instead.
   */
  private takeReload(list: HeadingList): void {
    const wanted = this.headingAt(this.selected)?.id;
    const atReadingPosition = this.selectReadingPositionOnTake;
    this.holding = false;
    this.selectReadingPositionOnTake = false;
    this.takeList(list);
    if (atReadingPosition) {
      this.showWholeList();
      return;
    }
    if (this.kept) this.kept = this.filtered();
    const found = list.headings.findIndex(({ id }) => id === wanted);
    const position =
      found < 0 ? 0 : this.kept ? this.kept.indexOf(found) : found;
    this.selected = Math.max(0, position);
    this.sizeList();
    this.scrollListTo(this.scrolled);
    this.keepSelectedInView();
    this.draw();
  }

  private sizeList(): void {
    this.sizer.style.height = `${String(this.rowCount() * OUTLINE_ROW_HEIGHT)}px`;
  }

  /** Scrolls the list to `top` px, within its ends. */
  private scrollListTo(top: number): void {
    const end = Math.max(
      0,
      this.rowCount() * OUTLINE_ROW_HEIGHT - this.list.clientHeight,
    );
    this.scrolled = Math.min(Math.max(0, top), end);
    this.list.scrollTop = this.scrolled;
  }

  /** The reader scrolled the list, with the wheel or its scroll bar. */
  listScrolled(): void {
    this.scrolled = this.list.scrollTop;
    this.draw();
  }

  /** How many rows the list's view holds, at least one: Page Up and Page Down move by it. */
  private pageRows(): number {
    return Math.max(1, Math.floor(this.list.clientHeight / OUTLINE_ROW_HEIGHT));
  }

  /** Selects the row `by` rows on, stopping at the ends, and scrolls it into the list's view. */
  move(by: number | "page" | "-page"): void {
    const count = this.rowCount();
    if (count === 0) return;
    // The reader's own choice of row outlasts a held reload.
    this.selectReadingPositionOnTake = false;
    const step =
      by === "page" ? this.pageRows() : by === "-page" ? -this.pageRows() : by;
    this.selected = Math.min(Math.max(0, this.selected + step), count - 1);
    this.keepSelectedInView();
    this.draw();
  }

  /** Scrolls the list as little as it takes to show the selected row whole. */
  private keepSelectedInView(): void {
    const top = this.selected * OUTLINE_ROW_HEIGHT;
    const view = this.list.clientHeight;
    if (top < this.scrolled) this.scrollListTo(top);
    else if (top + OUTLINE_ROW_HEIGHT > this.scrolled + view)
      this.scrollListTo(top + OUTLINE_ROW_HEIGHT - view);
  }

  /**
   * Goes to the heading of the row at `position` as a heading link does, through `visitHeading`:
   * it opens the collapsed sections around it, puts it at the top of the view and joins History.
   * With no such row, as when the filter keeps none, it does nothing.
   */
  choose(position: number): void {
    const heading = this.headingAt(position);
    if (!heading) return;
    // The focus is in the Outline, so it goes to the document (story 44).
    this.close(false);
    void visitHeading(heading.id);
  }

  chooseSelected(): void {
    this.choose(this.selected);
  }

  /**
   * Draws the rows in the list's view and a margin around them, and the selected one, and says
   * why there are none, if there are none.
   */
  private draw(): void {
    const count = this.rowCount();
    const view = this.list.clientHeight;
    const first = Math.max(
      0,
      Math.floor(this.scrolled / OUTLINE_ROW_HEIGHT) - MARGIN_ROWS,
    );
    const last = Math.min(
      count,
      Math.ceil((this.scrolled + view) / OUTLINE_ROW_HEIGHT) + MARGIN_ROWS,
    );
    const rows: HTMLElement[] = [];
    // The selected row exists even while scrolled out of view, so the box can name it.
    if (this.selected < first) rows.push(this.row(this.selected));
    for (let index = first; index < last; index++) rows.push(this.row(index));
    if (this.selected >= last && this.selected < count)
      rows.push(this.row(this.selected));
    this.sizer.replaceChildren(...rows);
    const nothingToList =
      this.waiting || !this.ofDocument
        ? "No document"
        : this.complete && this.headings.length === 0
          ? "No headings in this document"
          : undefined;
    this.enableBox(nothingToList === undefined);
    const noteText =
      nothingToList ?? (count === 0 && this.kept ? "No headings match" : "");
    // Set only when it changes, so a screen reader announces it once, not at every keystroke.
    if (this.note.textContent !== noteText) this.note.textContent = noteText;
    const selectedIndex = this.indexAt(this.selected);
    if (selectedIndex === undefined)
      this.box.removeAttribute("aria-activedescendant");
    else this.box.setAttribute("aria-activedescendant", rowId(selectedIndex));
  }

  /**
   * Enables the box while there are headings to filter, or disables it. The focus moves between
   * the box and the flyout with it, since a disabled box can't hold the focus, and the flyout's
   * keys must still reach it.
   */
  private enableBox(enabled: boolean): void {
    if (this.box.disabled === !enabled) return;
    const focused = document.activeElement;
    this.box.disabled = !enabled;
    if (!enabled && focused === this.box)
      this.element.focus({ preventScroll: true });
    else if (enabled && focused === this.element)
      this.box.focus({ preventScroll: true });
  }

  /**
   * The row at `position` among the rows shown: its heading's text cut with an ellipsis, its full
   * text the tooltip, indented by its level whatever the filter hides around it.
   */
  private row(position: number): HTMLElement {
    const index = this.indexAt(position);
    const heading = index === undefined ? undefined : this.headings[index];
    const row = document.createElement("div");
    row.className = "outline-row";
    if (index !== undefined) row.id = rowId(index);
    row.setAttribute("role", "option");
    row.dataset.position = String(position);
    row.style.top = `${String(position * OUTLINE_ROW_HEIGHT)}px`;
    row.setAttribute("aria-selected", String(position === this.selected));
    // Only some rows exist, so each says where it is among the rows shown.
    row.setAttribute("aria-setsize", String(this.rowCount()));
    row.setAttribute("aria-posinset", String(position + 1));
    if (heading) {
      row.dataset.level = String(heading.level);
      row.setAttribute(
        "aria-label",
        `${heading.text}, level ${String(heading.level)}`,
      );
      row.title = heading.text;
      const text = document.createElement("span");
      text.textContent = heading.text;
      row.append(text);
    }
    return row;
  }
}

/**
 * The id of the row of the heading at `index` in the list of headings. By the heading rather than
 * by the row's place, so a filter that selects another heading in the same place names another
 * row, which a screen reader announces.
 */
function rowId(index: number): string {
  return `${ROW_ID_PREFIX}${String(index)}`;
}

/** The Outline, while the page has it: the tests start it anew for each test. */
let outline: Outline | undefined;

/**
 * The `outline` command (Ctrl+Shift+O, its button and the right-click menu): opens the Outline,
 * or closes it and returns the focus where it was when it opened. Does nothing before
 * `startOutline`.
 */
export function toggleOutline(): void {
  outline?.flyout.toggle();
}

/** Closes the Outline, if it is open, leaving the focus to Find, which takes it as it opens. */
export function closeOutline(): void {
  outline?.close(false);
}

/**
 * Whether the Outline is open, for Esc's order, whose later listeners (Find, Stop and full
 * screen) defer to it (Outline ticket 05). False before `startOutline`.
 */
export function isOutlineOpen(): boolean {
  return outline?.isOpen ?? false;
}

/**
 * Draws the Outline, closed, and keeps it in step with the shown document. After the title bar,
 * whose button it opens under, and `startHeadings`, whose list it reads. The signal removes it
 * again, for the tests.
 */
export function startOutline(signal?: AbortSignal): void {
  const started = new Outline(signal);
  outline = started;
  const { element, list } = started;

  // Esc closes the Outline, and only the Outline, first in Esc's order, in the settings flyout's
  // place (the two are never open together; Outline ticket 05). It listens on the window, as
  // Find's, Stop's and full screen's Esc do, so it closes the Outline wherever the focus is; those
  // three defer to the open Outline, or to the key it took, whichever listener runs first. An
  // Esc that cancels an IME's composition in the box stays with the IME.
  addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !started.isOpen || event.isComposing)
        return;
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      started.close(true);
    },
    { signal },
  );

  element.addEventListener(
    "keydown",
    (event) => {
      if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey)
        return;
      switch (event.key) {
        case "ArrowDown":
          started.move(1);
          break;
        case "ArrowUp":
          started.move(-1);
          break;
        case "PageDown":
          started.move("page");
          break;
        case "PageUp":
          started.move("-page");
          break;
        case "Enter":
          started.chooseSelected();
          break;
        // The focus stays in the box while the Outline is open.
        case "Tab":
          break;
        default:
          return;
      }
      event.preventDefault();
    },
    { signal },
  );

  // A press on a row or the list keeps the focus in the box, so the keys go on working there.
  element.addEventListener(
    "mousedown",
    (event) => {
      if (event.target !== started.box) event.preventDefault();
    },
    { signal },
  );
  list.addEventListener(
    "click",
    (event) => {
      if (!(event.target instanceof Element)) return;
      const row = event.target.closest<HTMLElement>('[role="option"]');
      if (row) started.choose(Number(row.dataset.position));
    },
    { signal },
  );
  started.box.addEventListener(
    "input",
    () => {
      started.filterChanged();
    },
    { signal },
  );
  list.addEventListener(
    "scroll",
    () => {
      started.listScrolled();
    },
    { signal, passive: true },
  );

  const stopFollowingDocument = whenDocumentShown(({ view, reason }) => {
    started.documentShown(view, reason);
  });
  const stopFollowingHeadings = whenHeadingsChange(() => {
    started.headingsChanged();
  });
  const stopFollowingWaits = whenWaitNoteChanges((shows) => {
    started.waitNoteChanged(shows);
  });
  signal?.addEventListener("abort", () => {
    stopFollowingDocument();
    stopFollowingHeadings();
    stopFollowingWaits();
    element.remove();
    if (outline === started) outline = undefined;
  });
}
