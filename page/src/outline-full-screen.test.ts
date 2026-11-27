import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { isFindOpen } from "./find";
import {
  closeOutlineWindow,
  ctrlShiftO,
  filterBox,
  flyout,
  isFullScreenNow,
  isOpen,
  openOutlineWindow,
  outlineButton,
  press,
  pressF11,
  pressOutlineButton,
  readInTurn,
  showAt,
} from "./outline-test-support";
import {
  askedOfTheApp,
  giveAnotherDocument,
  movePointer,
  readSentLater,
  scroller,
  settle,
  shownWaitNote,
  titleBarShows,
  titleBarTopZone,
} from "./test-support";
import { WAIT_NOTE_MS } from "./wait-note";

// The Outline in full screen, and its place in Esc's order (Outline ticket 05): it keeps the
// title bar in view while it is open, as the settings flyout does, and the open Outline takes Esc
// before Find, Stop and full screen. Its window is described in outline-test-support.ts.

beforeEach(openOutlineWindow);

afterEach(closeOutlineWindow);

/** Shows the headings fixture and goes full screen, where the title bar is hidden. */
async function showInFullScreen(): Promise<void> {
  await showAt(1);
  await pressF11();
  expect(titleBarShows()).toBe(false);
}

/** How often the page asked the app to stop the document on its way. */
function stops(): number {
  return askedOfTheApp().filter((command) => command === "stop_document")
    .length;
}

// Full screen: the open Outline keeps the bar it hangs from.

test("in full screen Ctrl+Shift+O opens the Outline with the title bar in view, and closing it with nothing else keeping the bar hides the bar", async () => {
  await showInFullScreen();

  ctrlShiftO();
  expect(isOpen()).toBe(true);
  expect(titleBarShows()).toBe(true);

  // Opened with the shortcut, Esc gives the focus to the document, which doesn't keep the bar.
  press("Escape");
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(scroller());
  expect(titleBarShows()).toBe(false);
});

test("in full screen the Outline opened from its button keeps the title bar while the pointer moves into it, and a click on the document hides the bar", async () => {
  await showInFullScreen();

  // From the top edge to the button, a click, and on into the flyout, which hangs from the bar.
  movePointer(null, titleBarTopZone());
  movePointer(titleBarTopZone(), outlineButton());
  outlineButton().click();
  expect(isOpen()).toBe(true);
  movePointer(outlineButton(), flyout());
  expect(titleBarShows()).toBe(true);

  movePointer(flyout(), document.body);
  document.body.dispatchEvent(
    new PointerEvent("pointerdown", { bubbles: true }),
  );
  expect(isOpen()).toBe(false);
  expect(titleBarShows()).toBe(false);
});

test("in full screen Esc closes the Outline opened from its button, and leaves the bar to the focus on the button", async () => {
  await showInFullScreen();
  pressOutlineButton();
  expect(titleBarShows()).toBe(true);

  press("Escape");
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(outlineButton());
  expect(titleBarShows()).toBe(true);
  outlineButton().blur();
  expect(titleBarShows()).toBe(false);
});

test("in full screen the Outline opened in the settings flyout's place keeps the title bar, though the flyout it closed no longer does", async () => {
  await showInFullScreen();
  press(",", { ctrlKey: true, code: "Comma" });
  expect(titleBarShows()).toBe(true);

  ctrlShiftO();
  expect(isOpen()).toBe(true);
  expect(titleBarShows()).toBe(true);
  ctrlShiftO();
  expect(titleBarShows()).toBe(false);
});

test("in full screen the settings flyout opened in the Outline's place keeps the title bar, though the Outline it closed no longer does", async () => {
  await showInFullScreen();
  ctrlShiftO();
  expect(titleBarShows()).toBe(true);

  press(",", { ctrlKey: true, code: "Comma" });
  expect(isOpen()).toBe(false);
  expect(
    document.querySelector<HTMLElement>(
      '[role="dialog"][aria-label="Settings"]',
    )?.hidden,
  ).toBe(false);
  expect(titleBarShows()).toBe(true);

  // A click on the document closes the settings flyout, and nothing keeps the bar then.
  document.body.dispatchEvent(
    new PointerEvent("pointerdown", { bubbles: true }),
  );
  expect(titleBarShows()).toBe(false);
});

// Esc's order: the Outline, Find, Stop, then full screen.

test("Esc with the Outline open in full screen closes only the Outline, and the next Esc leaves full screen", async () => {
  await showInFullScreen();
  ctrlShiftO();

  const event = press("Escape");
  await settle();
  expect(event.defaultPrevented).toBe(true);
  expect(isOpen()).toBe(false);
  expect(isFullScreenNow()).toBe(true);

  press("Escape");
  await vi.waitFor(() => {
    expect(isFullScreenNow()).toBe(false);
  });
});

test("Esc with the Outline and Find open closes only the Outline, and the next Esc closes Find", async () => {
  await showInFullScreen();
  press("f", { ctrlKey: true, code: "KeyF" });
  ctrlShiftO();
  expect(isFindOpen()).toBe(true);

  press("Escape");
  await settle();
  expect(isOpen()).toBe(false);
  expect(isFindOpen()).toBe(true);
  expect(isFullScreenNow()).toBe(true);

  press("Escape");
  await settle();
  expect(isFindOpen()).toBe(false);
  expect(isFullScreenNow()).toBe(true);
});

test("Esc with the Outline open over a document on its way closes only the Outline, and the next Esc stops the document", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  readInTurn(
    () => Promise.resolve('<h2 id="lamps" data-sourcepos="1:1-1:8">Lamps</h2>'),
    readSentLater(() => undefined),
  );
  await showInFullScreen();
  await giveAnotherDocument();
  await vi.advanceTimersByTimeAsync(WAIT_NOTE_MS);
  await vi.waitFor(() => {
    expect(shownWaitNote()).not.toBeNull();
  });
  ctrlShiftO();
  expect(isOpen()).toBe(true);

  press("Escape");
  await settle();
  expect(isOpen()).toBe(false);
  expect(stops()).toBe(0);
  expect(shownWaitNote()).not.toBeNull();
  expect(isFullScreenNow()).toBe(true);

  press("Escape");
  await vi.waitFor(() => {
    expect(stops()).toBe(1);
  });
  expect(isFullScreenNow()).toBe(true);
});

test("Esc with the Outline open and the focus outside it still closes only the Outline", async () => {
  await showInFullScreen();
  press("f", { ctrlKey: true, code: "KeyF" });
  ctrlShiftO();
  // However the focus left the flyout, the Outline is nearest while it is open.
  filterBox().blur();
  expect(isOpen()).toBe(true);
  expect(flyout().contains(document.activeElement)).toBe(false);

  const event = press("Escape");
  await settle();
  expect(event.defaultPrevented).toBe(true);
  expect(isOpen()).toBe(false);
  expect(isFindOpen()).toBe(true);
  expect(isFullScreenNow()).toBe(true);
});

test("Esc with the Outline open and its filter box disabled closes only the Outline", async () => {
  readInTurn(() => Promise.resolve('<p data-sourcepos="1:1-1:5">Plain</p>'));
  await showInFullScreen();
  press("f", { ctrlKey: true, code: "KeyF" });
  ctrlShiftO();
  expect(filterBox().disabled).toBe(true);

  press("Escape");
  await settle();
  expect(isOpen()).toBe(false);
  expect(isFindOpen()).toBe(true);
  expect(isFullScreenNow()).toBe(true);
});

test("an Esc that cancels an IME's composition in the filter box leaves the Outline open", async () => {
  await showInFullScreen();
  ctrlShiftO();

  const event = press("Escape", { isComposing: true });
  await settle();
  expect(event.defaultPrevented).toBe(false);
  expect(isOpen()).toBe(true);
  expect(isFullScreenNow()).toBe(true);
});
