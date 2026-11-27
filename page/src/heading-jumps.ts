// The heading jump keys (Outline ticket 01): Alt+Down and Alt+Up go to the shown document's next
// and previous heading from the reading position, as a heading link goes to one but without a
// step in History. They read the shared list of headings, so they step to what the overview ruler
// marks and the Outline lists.
import {
  documentHeadings,
  headingsAround,
  type DocumentHeading,
} from "./headings";
import {
  closedSectionsAround,
  readingBlock,
  type ScrolledView,
} from "./reading-position";
import { jumpToHeading, whenDocumentShown } from "./view";

/** Which way a jump goes: 1 to the next heading, -1 to the previous one. */
type Way = 1 | -1;

/** The heading a jump went to, and where the view was once it landed there. */
interface LastJump {
  heading: HTMLHeadingElement;
  /** The scroller's scroll top once the jump landed, or undefined while it is on its way. */
  landedAt: number | undefined;
}

/** The jumps, with the view they scroll and the jump they made last. */
class HeadingJumps {
  /** The view and its scroller, once the view showed something: before, there is no heading. */
  private shown: ScrolledView | undefined;
  private last: LastJump | undefined;

  documentShown(shown: ScrolledView): void {
    this.shown = shown;
    this.last = undefined;
  }

  /**
   * The block the jump steps from. The view can't scroll a heading near the document's end to the
   * top, so the reading position may stay short of the heading the last jump went to: while the
   * view hasn't scrolled since, the jump steps from that heading, so repeated jumps go on through
   * the last headings. At the start of the document, a heading the document starts with is where
   * the reader is: going to it would only scroll the document's padding away.
   */
  private from(shown: ScrolledView): Element | undefined {
    const last = this.last;
    if (
      last?.heading.isConnected &&
      (last.landedAt === undefined ||
        last.landedAt === shown.scroller.scrollTop)
    )
      return last.heading;
    const block = readingBlock(shown);
    if (block !== undefined) return block;
    const first = shown.view.firstElementChild;
    return first instanceof HTMLHeadingElement ? first : undefined;
  }

  /** The heading `way` goes to from the reading position, or undefined past the ends. */
  private target(shown: ScrolledView, way: Way): DocumentHeading | undefined {
    const list = documentHeadings();
    // A reload's render is in view before its list is rebuilt, and the old list's headings are
    // gone with the content they were in.
    if (!list.describesView()) return undefined;
    const { headings } = list;
    // Next goes to the first heading after the block, not inside it; previous to the last one
    // before it, so that from inside a section it returns to the section's heading first.
    const around = headingsAround(headings, this.from(shown));
    let index = way === 1 ? around.next : around.previous;
    for (; index >= 0 && index < headings.length; index += way) {
      const heading = headings[index];
      // A heading in a closed section is skipped rather than opening what the reader left
      // closed (Outline spec, "Jump keys").
      if (heading && closedSectionsAround(heading.element).length === 0)
        return heading;
    }
    return undefined;
  }

  async jump(way: Way): Promise<void> {
    const shown = this.shown;
    if (!shown) return;
    const heading = this.target(shown, way);
    // Past the ends nothing happens, and nothing wraps round.
    if (!heading) return;
    const jump: LastJump = { heading: heading.element, landedAt: undefined };
    this.last = jump;
    await jumpToHeading(heading.id);
    if (this.last === jump) jump.landedAt = shown.scroller.scrollTop;
  }
}

/** The jumps, while the page has them: the tests start them anew for each test. */
let jumps: HeadingJumps | undefined;

/** Alt+Down: the shown document's next heading, h1 to h4, from the reading position. */
export function goToNextHeading(): void {
  void jumps?.jump(1);
}

/** Alt+Up: the previous heading, or the heading of the section the reading position is in. */
export function goToPreviousHeading(): void {
  void jumps?.jump(-1);
}

/**
 * Starts the heading jump keys, which follow the view's documents and read the list of headings
 * only as a key is pressed. The signal stops them, for the tests.
 */
export function startHeadingJumps(signal?: AbortSignal): void {
  const started = new HeadingJumps();
  jumps = started;
  const stopListening = whenDocumentShown(({ view }) => {
    started.documentShown(view);
  });
  signal?.addEventListener("abort", () => {
    stopListening();
    if (jumps === started) jumps = undefined;
  });
}
