// Two things are decided here and nowhere else: the order Esc closes things in, and which overlays
// close each other as they open (why Find closes the Outline, and why the settings flyout and the
// Outline close each other). Esc closes what is nearest first, one thing per press (full screen
// ticket 02, Outline ticket 05, image lightbox ticket 01): one keydown listener walks the list
// below and gives the key to the first entry that takes it now, so no feature asks another whether
// it is open. Each feature registers itself by its place in the list and knows none of the others,
// and this module imports none of them.

/**
 * Esc's order, nearest first, and what each entry closes as it opens. The title bar flyouts are
 * never open together, so their order between them never shows.
 */
const ESC_ORDER = [
  // The two title bar flyouts hang from the same bar (Outline ticket 02).
  { place: "settings", closesAsItOpens: ["outline"] },
  { place: "outline", closesAsItOpens: ["settings"] },
  // The lightbox goes here, after the title bar flyouts and before Find (image lightbox ticket 02).
  // Typing goes to the find box, not the Outline's filter (Outline ticket 02).
  { place: "find", closesAsItOpens: ["outline"] },
  // Stop, while the wait note can stop the document on its way (ticket 38).
  { place: "stop", closesAsItOpens: [] },
  { place: "fullScreen", closesAsItOpens: [] },
] as const;

/** A place in Esc's order. */
export type EscPlace = (typeof ESC_ORDER)[number]["place"];

/** The places some entry closes as it opens, which so have to be able to close. */
type ClosedByAnother = (typeof ESC_ORDER)[number]["closesAsItOpens"][number];

/** What every entry registers in its place in Esc's order. */
interface EscTakerBase {
  /** Whether it takes Esc now: while it is open, or for Stop, while the document can stop. */
  takesEsc(): boolean;
  /**
   * Takes Esc, as the reader closes it without a choice. `repeat` is a held Esc's repeat, which
   * comes to it too once the entries before it have closed.
   */
  esc(repeat: boolean): void;
}

/**
 * What a feature registers in its `place`: the list says which places another entry closes as it
 * opens, and those also say how to close.
 */
export type EscTaker<Place extends EscPlace = EscPlace> = EscTakerBase &
  (Place extends ClosedByAnother
    ? {
        /** Closes it as an entry that closes it opens, the focus left to that one. */
        closeForAnother(): void;
      }
    : { closeForAnother?: never });

const takers = new Map<EscPlace, EscTakerBase & { closeForAnother?(): void }>();

function heardEsc(event: KeyboardEvent): void {
  // An Esc that cancels an IME's composition stays with the IME, one with a modifier held is
  // another key, and one already taken was meant for what took it.
  if (event.key !== "Escape" || event.isComposing || event.defaultPrevented)
    return;
  if (event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
  for (const { place } of ESC_ORDER) {
    const taker = takers.get(place);
    if (!taker?.takesEsc()) continue;
    event.preventDefault();
    taker.esc(event.repeat);
    return;
  }
}

/**
 * Registers `taker` in its `place` in Esc's order, in the place of any taker before it there, as
 * the tests start a feature anew. The signal removes it again; one that has already aborted
 * registers nothing. The one listener listens on the window, so Esc reaches the entries wherever
 * the focus is. An entry's turn is its place in the list, not when it registered, so the features
 * start in any order.
 */
export function takeEsc<Place extends EscPlace>(
  place: Place,
  taker: EscTaker<Place>,
  signal?: AbortSignal,
): void {
  if (signal?.aborted) return;
  if (takers.size === 0) addEventListener("keydown", heardEsc);
  takers.set(place, taker);
  signal?.addEventListener("abort", () => {
    if (takers.get(place) !== taker) return;
    takers.delete(place);
    if (takers.size === 0) removeEventListener("keydown", heardEsc);
  });
}

/** Runs as the entry at `place` opens: closes the entries the list says it closes. */
export function opening(place: EscPlace): void {
  for (const entry of ESC_ORDER) {
    if (entry.place !== place) continue;
    for (const closed of entry.closesAsItOpens)
      takers.get(closed)?.closeForAnother?.();
  }
}
