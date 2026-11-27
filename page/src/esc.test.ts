import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { opening, takeEsc } from "./esc";

// Esc's order and which overlays close each other as they open (image lightbox ticket 01), through
// esc.ts's public interface with fake takers. Each test registers its takers with one signal, which
// removes them again, as the page's other tests start a feature anew.

let stop: AbortController;

beforeEach(() => {
  stop = new AbortController();
});

afterEach(() => {
  stop.abort();
});

/** A taker that takes Esc now or not, and records the Escs it was given. */
function taker(takes = true) {
  return { takesEsc: vi.fn(() => takes), esc: vi.fn() };
}

/** A taker of an entry that another closes as it opens. */
function closableTaker(takes = true) {
  return { ...taker(takes), closeForAnother: vi.fn() };
}

/** Presses a key where the focus is, as the reader would, and returns the event. */
function press(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    key,
    ...init,
    bubbles: true,
    cancelable: true,
  });
  document.body.dispatchEvent(event);
  return event;
}

test("Esc goes to the first entry in the order that takes it now, and only to it", () => {
  const settings = closableTaker(false);
  const find = taker();
  const stopping = taker();
  const fullScreen = taker();
  takeEsc("settings", settings, stop.signal);
  takeEsc("find", find, stop.signal);
  takeEsc("stop", stopping, stop.signal);
  takeEsc("fullScreen", fullScreen, stop.signal);

  press("Escape");

  expect(find.esc).toHaveBeenCalledTimes(1);
  expect(settings.esc).not.toHaveBeenCalled();
  expect(stopping.esc).not.toHaveBeenCalled();
  expect(fullScreen.esc).not.toHaveBeenCalled();
  expect(stopping.takesEsc).not.toHaveBeenCalled();
});

test("an entry's turn is its place in the order, whichever registered first", () => {
  const fullScreen = taker();
  const outline = closableTaker();
  const find = taker();
  takeEsc("fullScreen", fullScreen, stop.signal);
  takeEsc("find", find, stop.signal);
  takeEsc("outline", outline, stop.signal);

  press("Escape");

  expect(outline.esc).toHaveBeenCalledTimes(1);
  expect(find.esc).not.toHaveBeenCalled();
  expect(fullScreen.esc).not.toHaveBeenCalled();
});

test("an Esc that no entry takes is left alone", () => {
  takeEsc("find", taker(false), stop.signal);
  expect(press("Escape").defaultPrevented).toBe(false);
});

test("an Esc an entry took has its default prevented", () => {
  takeEsc("find", taker(), stop.signal);
  expect(press("Escape").defaultPrevented).toBe(true);
});

test("a key other than Esc goes to no entry", () => {
  const find = taker();
  takeEsc("find", find, stop.signal);
  expect(press("a").defaultPrevented).toBe(false);
  expect(find.takesEsc).not.toHaveBeenCalled();
  expect(find.esc).not.toHaveBeenCalled();
});

test("an Esc that cancels an IME's composition goes to no entry", () => {
  const find = taker();
  takeEsc("find", find, stop.signal);
  const event = press("Escape", { isComposing: true });
  expect(event.defaultPrevented).toBe(false);
  expect(find.esc).not.toHaveBeenCalled();
});

test.each(["ctrlKey", "altKey", "shiftKey", "metaKey"] as const)(
  "an Esc with %s held goes to no entry",
  (modifier) => {
    const find = taker();
    takeEsc("find", find, stop.signal);
    const event = press("Escape", { [modifier]: true });
    expect(event.defaultPrevented).toBe(false);
    expect(find.esc).not.toHaveBeenCalled();
  },
);

test("an Esc already taken goes to no entry", () => {
  const find = taker();
  takeEsc("find", find, stop.signal);
  // A control inside a feature took it first, as the focused element's listener runs before the
  // window's.
  document.body.addEventListener(
    "keydown",
    (event) => {
      event.preventDefault();
    },
    { signal: stop.signal },
  );
  press("Escape");
  expect(find.esc).not.toHaveBeenCalled();
});

test("a held Esc's repeat is passed to the entry", () => {
  const find = taker();
  takeEsc("find", find, stop.signal);
  press("Escape");
  press("Escape", { repeat: true });
  expect(find.esc.mock.calls).toEqual([[false], [true]]);
});

test("opening Find closes the Outline and nothing else", () => {
  const settings = closableTaker();
  const outline = closableTaker();
  const find = taker();
  const stopping = taker();
  takeEsc("settings", settings, stop.signal);
  takeEsc("outline", outline, stop.signal);
  takeEsc("find", find, stop.signal);
  takeEsc("stop", stopping, stop.signal);

  opening("find");

  expect(outline.closeForAnother).toHaveBeenCalledTimes(1);
  expect(settings.closeForAnother).not.toHaveBeenCalled();
  for (const other of [settings, outline, find, stopping])
    expect(other.esc).not.toHaveBeenCalled();
});

test("opening the settings flyout closes the Outline, and opening the Outline closes the settings flyout", () => {
  const settings = closableTaker();
  const outline = closableTaker();
  takeEsc("settings", settings, stop.signal);
  takeEsc("outline", outline, stop.signal);

  opening("settings");
  expect(outline.closeForAnother).toHaveBeenCalledTimes(1);
  expect(settings.closeForAnother).not.toHaveBeenCalled();

  opening("outline");
  expect(settings.closeForAnother).toHaveBeenCalledTimes(1);
  expect(outline.closeForAnother).toHaveBeenCalledTimes(1);
});

test("opening an entry that closes nothing closes nothing", () => {
  const settings = closableTaker();
  const outline = closableTaker();
  takeEsc("settings", settings, stop.signal);
  takeEsc("outline", outline, stop.signal);

  opening("stop");
  opening("fullScreen");

  expect(settings.closeForAnother).not.toHaveBeenCalled();
  expect(outline.closeForAnother).not.toHaveBeenCalled();
});

test("opening an entry whose closed entries never registered is harmless", () => {
  expect(() => {
    opening("find");
  }).not.toThrow();
});

test("registering a place again replaces the taker there", () => {
  const before = taker();
  const after = taker();
  takeEsc("find", before, stop.signal);
  takeEsc("find", after, stop.signal);

  press("Escape");

  expect(after.esc).toHaveBeenCalledTimes(1);
  expect(before.esc).not.toHaveBeenCalled();
});

test("aborting the old registration's signal leaves the taker that replaced it", () => {
  const first = new AbortController();
  const before = taker();
  const after = taker();
  takeEsc("find", before, first.signal);
  takeEsc("find", after, stop.signal);

  first.abort();
  press("Escape");

  expect(after.esc).toHaveBeenCalledTimes(1);
});

test("aborting the signal removes the taker", () => {
  const find = taker();
  const fullScreen = taker();
  const registration = new AbortController();
  takeEsc("find", find, registration.signal);
  takeEsc("fullScreen", fullScreen, stop.signal);

  registration.abort();
  press("Escape");

  expect(find.esc).not.toHaveBeenCalled();
  expect(fullScreen.esc).toHaveBeenCalledTimes(1);
});

test("aborting the last taker's signal leaves Esc alone", () => {
  const find = taker();
  takeEsc("find", find, stop.signal);
  stop.abort();
  expect(press("Escape").defaultPrevented).toBe(false);
  expect(find.takesEsc).not.toHaveBeenCalled();
});

test("a taker registered with a signal already aborted takes no Esc", () => {
  const find = taker();
  const aborted = new AbortController();
  aborted.abort();

  takeEsc("find", find, aborted.signal);
  const event = press("Escape");

  expect(event.defaultPrevented).toBe(false);
  expect(find.takesEsc).not.toHaveBeenCalled();
  expect(find.esc).not.toHaveBeenCalled();
});
