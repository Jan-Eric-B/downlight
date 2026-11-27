// A flyout that hangs from a title bar button: the settings flyout under the gear (window design
// ticket 08) and the Outline under its button (Outline ticket 02). What the two share is here, so
// each of their modules keeps only its contents, its keys and where the focus goes: the shell
// (title-bar-flyout.css), its place under the button, the button's `aria-expanded`, the close on
// a pointer down outside, only one of them open at a time, and the one signal the title bar and
// full screen's Esc follow (full screen ticket 04, Outline ticket 05).
//
// The button is its command's (commands.ts), found by the command, so the command table doesn't
// refresh its open state and this module imports no other: the flyouts' own modules import it,
// and neither imports the other.

/** The commands whose title bar buttons a flyout hangs from. */
export type FlyoutCommand = "outline" | "settings";

/** What a flyout's own module adds to the shared one. */
export interface FlyoutParts {
  /** The flyout, in the page and hidden, with its id, its role and its label. */
  readonly element: HTMLElement;
  /** The command whose button it hangs from. */
  readonly command: FlyoutCommand;
  /** Runs once it shows: fills it and takes the focus, which is still where it was before. */
  opened(): void;
  /**
   * Runs once it is hidden, before the signal says so, to put the focus where it goes: with
   * `returnFocus` as the reader closed it without a choice (Esc, its command), and with
   * `hadFocus` when the focus was inside it, which is hidden now.
   */
  closed(returnFocus: boolean, hadFocus: boolean): void;
  /** Runs once a resize of the window placed it again while open, as the Outline's rows redraw. */
  resized?(): void;
}

export interface TitleBarFlyout {
  readonly isOpen: boolean;
  /** Its button, as the title bar draws it, or null without a title bar (other systems). */
  button(): HTMLButtonElement | null;
  /** Shows it under its button, closing the other title bar flyout, which leaves it the focus. */
  open(): void;
  /**
   * Hides it, if it is open. `returnFocus` is the reader's closing without a choice; otherwise
   * the focus is left to what closes it (a pointer down outside, a choice, Find).
   */
  close(returnFocus: boolean): void;
  /** Its command: opens it, or closes it and returns the focus. */
  toggle(): void;
}

type ToggleListener = (open: boolean) => void;

const toggleListeners = new Set<ToggleListener>();

/** The open title bar flyout: never more than one, as they hang from the same bar. */
let openFlyout: TitleBarFlyout | undefined;

/**
 * Whether a title bar flyout is open, for Esc's order, whose later listeners defer to it (full
 * screen ticket 02, Outline ticket 05).
 */
export function isTitleBarFlyoutOpen(): boolean {
  return openFlyout !== undefined;
}

/**
 * Runs `listener` with whether a title bar flyout is open each time that changes, for the title
 * bar, which stays in view in full screen while a flyout hanging from its buttons is open (full
 * screen ticket 04, Outline ticket 05). On closing, it runs once the focus is where it goes, so a
 * title bar that keeps the focus on its button in view never slides away in between. Opening one
 * flyout in the other's place changes nothing it tells. Returns a function that removes it.
 */
export function whenTitleBarFlyoutToggles(
  listener: ToggleListener,
): () => void {
  toggleListeners.add(listener);
  return () => {
    toggleListeners.delete(listener);
  };
}

function tellToggled(open: boolean): void {
  for (const listener of toggleListeners) listener(open);
}

/**
 * Makes `parts.element` a title bar flyout under its command's button. After the title bar, whose
 * button it sets up. The signal removes its listeners again, for the tests.
 */
export function titleBarFlyout(
  parts: FlyoutParts,
  signal?: AbortSignal,
): TitleBarFlyout {
  const { element } = parts;
  element.classList.add("title-bar-flyout");

  const button = () =>
    document.querySelector<HTMLButtonElement>(
      `button[data-command="${parts.command}"]`,
    );

  /** Under its button, its right edge level with the button's. */
  const place = () => {
    const anchor = button();
    if (!anchor) return;
    const right = Math.max(
      0,
      innerWidth - anchor.getBoundingClientRect().right,
    );
    element.style.right = `${String(right)}px`;
  };

  const flyout: TitleBarFlyout = {
    get isOpen() {
      return !element.hidden;
    },
    button,
    open() {
      if (flyout.isOpen) return;
      const other = openFlyout;
      // Taken first, so the other closes without the signal: a flyout stays open throughout.
      openFlyout = flyout;
      // The two never hang from the title bar together (Outline ticket 02); the one opening takes
      // the focus.
      other?.close(false);
      place();
      element.hidden = false;
      button()?.setAttribute("aria-expanded", "true");
      if (other === undefined) tellToggled(true);
      parts.opened();
    },
    close(returnFocus) {
      if (!flyout.isOpen) return;
      const hadFocus = element.contains(document.activeElement);
      element.hidden = true;
      button()?.setAttribute("aria-expanded", "false");
      parts.closed(returnFocus, hadFocus);
      if (openFlyout !== flyout) return;
      openFlyout = undefined;
      tellToggled(false);
    },
    toggle() {
      if (flyout.isOpen) flyout.close(true);
      else flyout.open();
    },
  };

  const anchor = button();
  anchor?.setAttribute("aria-haspopup", "dialog");
  anchor?.setAttribute("aria-controls", element.id);
  anchor?.setAttribute("aria-expanded", "false");

  // A click outside closes it and leaves the focus where the click puts it. A click on its button
  // is the button's: it closes the flyout itself.
  addEventListener(
    "pointerdown",
    (event) => {
      if (!flyout.isOpen || !(event.target instanceof Node)) return;
      if (element.contains(event.target)) return;
      if (button()?.contains(event.target)) return;
      flyout.close(false);
    },
    { signal, capture: true },
  );

  addEventListener(
    "resize",
    () => {
      if (!flyout.isOpen) return;
      place();
      parts.resized?.();
    },
    { signal },
  );

  signal?.addEventListener("abort", () => {
    if (openFlyout === flyout) openFlyout = undefined;
  });
  return flyout;
}
