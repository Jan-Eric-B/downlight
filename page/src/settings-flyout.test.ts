import { clearMocks, mockWindows } from "@tauri-apps/api/mocks";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  DEFAULT_SETTINGS,
  type EditorChoices,
  type PageSettings,
  type SettingChange,
} from "./app";
import { startCommands } from "./commands";
import { startFind } from "./find";
import { startSettings } from "./settings";
import { startSettingsFlyout } from "./settings-flyout";
import {
  askedOfTheApp,
  failingWith,
  fakeTheApp,
  fakeTitleBarLayout,
  openPageAt,
  settle,
  tell,
  titleBarButton,
  titleBarButtonRow,
  WINDOWS_GREEN,
  type FakeApp,
} from "./test-support";
import { startTitleBar } from "./title-bar";

/** How the fake app answers; a test changes an answer to make it fail or wait. */
let app: FakeApp;

/** Each change of the settings the page asked the app for, in turn. */
let changes: SettingChange[];

/** What the fake app answers for Edit with. */
let choices: EditorChoices;

let stop: AbortController;

const WITH_EDITOR: EditorChoices = {
  defaultName: "Notepad",
  editor: { name: "Notepad++", path: "C:\\Tools\\notepad++.exe" },
};

beforeEach(() => {
  mockWindows("document-0");
  changes = [];
  choices = WITH_EDITOR;
  app = {
    change_setting: ({ change }) => {
      changes.push(change);
      return null;
    },
    editor_choices: () => choices,
  };
  fakeTheApp(app);
  fakeTitleBarLayout();
  stop = new AbortController();
});

afterEach(() => {
  stop.abort();
  vi.unstubAllGlobals();
  clearMocks();
  openPageAt("");
  document.body.replaceChildren();
});

/** A reader's settings who changed none, on Windows, which has an accent color of its own. */
const ON_WINDOWS: PageSettings = {
  ...DEFAULT_SETTINGS,
  windowsAccent: WINDOWS_GREEN,
};

/**
 * Starts the page's title bar, commands and settings flyout, as in a window where the OS can
 * show a backdrop unless `backdropSupported` is false, with `settings`.
 */
async function startPage(
  settings: PageSettings = ON_WINDOWS,
  backdropSupported = true,
): Promise<void> {
  const flags = backdropSupported ? "titleBar&backdropSupported" : "titleBar";
  openPageAt(
    `?${flags}&settings=${encodeURIComponent(JSON.stringify(settings))}`,
  );
  await startSettings();
  startTitleBar(stop.signal);
  startCommands(stop.signal);
  startSettingsFlyout(stop.signal);
  await settle();
}

function gear(): HTMLButtonElement {
  return titleBarButton("Settings");
}

function flyout(): HTMLElement {
  const found = document.querySelector<HTMLElement>('[role="dialog"]');
  if (!found) throw new Error("The page has no settings flyout.");
  return found;
}

function isOpen(): boolean {
  return !flyout().hidden;
}

/** The group of the flyout's controls named `legend`. */
function group(legend: string): HTMLFieldSetElement {
  const found = [
    ...flyout().querySelectorAll<HTMLFieldSetElement>("fieldset"),
  ].find(
    (fieldset) => fieldset.querySelector("legend")?.textContent === legend,
  );
  if (!found) throw new Error(`The flyout has no ${legend}.`);
  return found;
}

/** The choices of the group `legend`, by their labels' text. */
function choicesIn(legend: string): string[] {
  return [...group(legend).querySelectorAll("label")].map(
    (label) => label.textContent,
  );
}

/** The choice labelled `label` in the group `legend`. */
function choice(legend: string, label: string): HTMLInputElement {
  const found = [...group(legend).querySelectorAll("label")].find(
    (candidate) => candidate.textContent === label,
  );
  const input = found?.querySelector("input");
  if (!input) throw new Error(`${legend} has no choice ${label}.`);
  return input;
}

/** The label of the checked choice in the group `legend`, if one is checked. */
function checkedIn(legend: string): string | undefined {
  const checked = group(legend).querySelector("input:checked");
  return checked?.closest("label")?.textContent;
}

/** View's Overview ruler checkbox. */
function overviewRuler(): HTMLInputElement {
  const box = choice("View", "Overview ruler");
  expect(box.type).toBe("checkbox");
  return box;
}

/** View's Remote images checkbox. */
function remoteImages(): HTMLInputElement {
  const box = choice("View", "Remote images");
  expect(box.type).toBe("checkbox");
  return box;
}

function chooseButton(): HTMLButtonElement {
  const found = [...group("Edit with").querySelectorAll("button")].find(
    (button) => button.textContent === "Choose...",
  );
  if (!found) throw new Error("Edit with has no Choose... button.");
  return found;
}

/** Presses `key` where the focus is, as the reader would, and returns the event. */
function press(key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  (document.activeElement ?? document.body).dispatchEvent(event);
  return event;
}

/** Opens the flyout with the gear and waits until Edit with shows the app's choices. */
async function openWithTheGear(): Promise<void> {
  gear().click();
  await vi.waitFor(() => {
    expect(choicesIn("Edit with").length).toBeGreaterThan(0);
  });
}

test("Settings joins Full width and Keep on top in the title bar, before the window's own buttons", async () => {
  await startPage();
  expect(titleBarButtonRow().slice(-7)).toEqual([
    "Full width",
    "Keep on top",
    "Settings",
    "|",
    "Minimize",
    "Maximize",
    "Close",
  ]);
  expect(gear().title).toBe("Settings (Ctrl+,)");
});

test("the gear opens the flyout with Theme, Backdrop, Accent color, View and Edit with, above the document rather than in the title bar", async () => {
  await startPage();
  expect(isOpen()).toBe(false);
  expect(gear().getAttribute("aria-expanded")).toBe("false");

  await openWithTheGear();
  expect(isOpen()).toBe(true);
  expect(gear().getAttribute("aria-expanded")).toBe("true");
  expect(flyout().closest(".title-bar")).toBeNull();
  expect(
    [...flyout().querySelectorAll("legend")].map(
      (legend) => legend.textContent,
    ),
  ).toEqual(["Theme", "Backdrop", "Accent color", "View", "Edit with"]);
  expect(choicesIn("Theme")).toEqual(["System", "Light", "Dark"]);
  expect(choicesIn("Backdrop")).toEqual([
    "Mica",
    "Mica Alt",
    "Acrylic",
    "None",
  ]);
  expect(choicesIn("Accent color")).toEqual(["Amber", "Windows"]);
});

test("where the OS has no accent color of its own, the flyout offers no choice of accent color", async () => {
  await startPage(DEFAULT_SETTINGS);
  await openWithTheGear();
  expect(
    [...flyout().querySelectorAll("legend")].map(
      (legend) => legend.textContent,
    ),
  ).toEqual(["Theme", "Backdrop", "View", "Edit with"]);
});

test("the gear again closes the flyout, and the focus returns to the gear", async () => {
  await startPage();
  await openWithTheGear();
  gear().click();
  expect(isOpen()).toBe(false);
  expect(gear().getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(gear());
});

test("Ctrl+, opens the flyout and closes it again", async () => {
  await startPage();
  press(",", { ctrlKey: true, code: "Comma" });
  expect(isOpen()).toBe(true);
  press(",", { ctrlKey: true, code: "Comma" });
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(gear());
});

test("Esc closes the flyout and returns the focus to the gear, and leaves an open find bar open", async () => {
  await startPage();
  startFind(stop.signal);
  press("f", { ctrlKey: true, code: "KeyF" });
  await openWithTheGear();
  const event = press("Escape");
  expect(event.defaultPrevented).toBe(true);
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(gear());
  expect(document.querySelector<HTMLElement>(".find-bar")?.hidden).toBe(false);
});

test("Esc closes the flyout with the focus outside it, and returns the focus to the gear", async () => {
  await startPage();
  await openWithTheGear();
  // As a click on the flyout where nothing takes the focus, such as its padding, leaves it.
  if (document.activeElement instanceof HTMLElement)
    document.activeElement.blur();
  expect(flyout().contains(document.activeElement)).toBe(false);

  const event = press("Escape");
  expect(event.defaultPrevented).toBe(true);
  expect(isOpen()).toBe(false);
  expect(document.activeElement).toBe(gear());
});

test("a click outside closes the flyout, and a click inside doesn't", async () => {
  await startPage();
  await openWithTheGear();
  group("Theme").dispatchEvent(
    new MouseEvent("pointerdown", { bubbles: true }),
  );
  expect(isOpen()).toBe(true);
  document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
  expect(isOpen()).toBe(false);
  expect(gear().getAttribute("aria-expanded")).toBe("false");
});

test("opening puts the focus on the reader's theme, and Tab moves through the controls and stays inside", async () => {
  await startPage({ ...ON_WINDOWS, theme: "dark", backdrop: "acrylic" });
  await openWithTheGear();
  const theme = choice("Theme", "Dark");
  expect(document.activeElement).toBe(theme);

  // One stop per group, at its checked choice, as the browser's own Tab does with radio buttons,
  // and one at each checkbox.
  const stops = [
    theme,
    choice("Backdrop", "Acrylic"),
    choice("Accent color", "Amber"),
    overviewRuler(),
    remoteImages(),
    choice("Edit with", "Notepad++"),
    chooseButton(),
  ];
  for (const next of [...stops.slice(1), stops[0]]) {
    expect(press("Tab").defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(next);
  }
  press("Tab", { shiftKey: true });
  expect(document.activeElement).toBe(chooseButton());
});

test("each choice asks the app to set that value for every window, and the choice the settings hold asks nothing", async () => {
  await startPage();
  await openWithTheGear();
  // Checked already.
  choice("Accent color", "Amber").click();
  choice("Theme", "Light").click();
  choice("Backdrop", "Mica Alt").click();
  choice("Accent color", "Windows").click();
  await settle();
  expect(changes).toEqual([
    { setting: "theme", theme: "light" },
    { setting: "backdrop", backdrop: "micaAlt" },
    { setting: "accentColor", accentColor: "windows" },
  ]);
});

test("the flyout shows the settings as they are, and follows a change from any window", async () => {
  await startPage({ ...ON_WINDOWS, theme: "light", backdrop: "none" });
  await openWithTheGear();
  expect([
    checkedIn("Theme"),
    checkedIn("Backdrop"),
    checkedIn("Accent color"),
  ]).toEqual(["Light", "None", "Amber"]);
  await tell("settings", {
    ...ON_WINDOWS,
    theme: "dark",
    backdrop: "mica",
    accentColor: "windows",
  });
  expect([
    checkedIn("Theme"),
    checkedIn("Backdrop"),
    checkedIn("Accent color"),
  ]).toEqual(["Dark", "Mica", "Windows"]);
});

test("View's Overview ruler is checked while the settings show the ruler, and follows a change from any window", async () => {
  await startPage();
  await openWithTheGear();
  expect(choicesIn("View")).toEqual(["Overview ruler", "Remote images"]);
  expect(overviewRuler().checked).toBe(true);

  await tell("settings", { ...ON_WINDOWS, overviewRuler: false });
  expect(overviewRuler().checked).toBe(false);
  await tell("settings", { ...ON_WINDOWS, overviewRuler: true });
  expect(overviewRuler().checked).toBe(true);
});

test("a window opened with the ruler switched off shows Overview ruler unchecked", async () => {
  await startPage({ ...ON_WINDOWS, overviewRuler: false });
  await openWithTheGear();
  expect(overviewRuler().checked).toBe(false);
});

test("toggling Overview ruler asks the app to set the ruler to what the box shows for every window", async () => {
  await startPage();
  await openWithTheGear();
  overviewRuler().click();
  await settle();
  expect(changes).toEqual([{ setting: "overviewRuler", overviewRuler: false }]);

  // The app sends the new settings, which every window shows; then it is checked again.
  await tell("settings", { ...ON_WINDOWS, overviewRuler: false });
  overviewRuler().click();
  await settle();
  expect(changes).toEqual([
    { setting: "overviewRuler", overviewRuler: false },
    { setting: "overviewRuler", overviewRuler: true },
  ]);
});

test("View's Remote images is unchecked for a reader who never switched them on, and follows a change from any window", async () => {
  await startPage();
  await openWithTheGear();
  expect(remoteImages().checked).toBe(false);

  await tell("settings", { ...ON_WINDOWS, remoteImages: true });
  expect(remoteImages().checked).toBe(true);
  await tell("settings", { ...ON_WINDOWS, remoteImages: false });
  expect(remoteImages().checked).toBe(false);
});

test("a window opened with remote images switched on shows Remote images checked", async () => {
  await startPage({ ...ON_WINDOWS, remoteImages: true });
  await openWithTheGear();
  expect(remoteImages().checked).toBe(true);
});

test("Remote images says what loading them means", async () => {
  await startPage();
  await openWithTheGear();
  expect(remoteImages().closest("label")?.title).toBe(
    "Load a document's images from the web. A server can tell when its image is loaded.",
  );
});

test("toggling Remote images asks the app to set them to what the box shows for every window", async () => {
  await startPage();
  await openWithTheGear();
  remoteImages().click();
  await settle();
  expect(changes).toEqual([{ setting: "remoteImages", remoteImages: true }]);

  await tell("settings", { ...ON_WINDOWS, remoteImages: true });
  remoteImages().click();
  await settle();
  expect(changes).toEqual([
    { setting: "remoteImages", remoteImages: true },
    { setting: "remoteImages", remoteImages: false },
  ]);
});

test("where the OS shows no backdrop, Backdrop is disabled and says why", async () => {
  await startPage(DEFAULT_SETTINGS, false);
  await openWithTheGear();
  expect(group("Backdrop").disabled).toBe(true);
  expect(group("Backdrop").title).toBe("A backdrop needs Windows 11.");
});

test("Edit with offers Default by its program's name and the chosen editor, which is checked, with its file as the tooltip", async () => {
  await startPage();
  await openWithTheGear();
  expect(choicesIn("Edit with")).toEqual(["Default (Notepad)", "Notepad++"]);
  expect(checkedIn("Edit with")).toBe("Notepad++");
  expect(choice("Edit with", "Notepad++").closest("label")?.title).toBe(
    "C:\\Tools\\notepad++.exe",
  );
});

test("Edit with without a chosen editor checks Default, named alone when the system names no program", async () => {
  choices = { defaultName: null, editor: null };
  await startPage();
  await openWithTheGear();
  expect(choicesIn("Edit with")).toEqual(["Default"]);
  expect(checkedIn("Edit with")).toBe("Default");
});

test("Default asks the app to forget the chosen editor, and Edit with shows what the app has then", async () => {
  await startPage();
  await openWithTheGear();
  choices = { defaultName: "Notepad", editor: null };
  choice("Edit with", "Default (Notepad)").click();
  await vi.waitFor(() => {
    expect(choicesIn("Edit with")).toEqual(["Default (Notepad)"]);
  });
  expect(changes).toEqual([{ setting: "clearEditor" }]);
});

test("Choose... opens the app's dialog once while it is up, and Edit with shows the editor chosen in it", async () => {
  let closeDialog = () => {};
  app.choose_editor = () =>
    new Promise((resolve) => {
      closeDialog = () => {
        resolve(null);
      };
    });
  choices = { defaultName: "Notepad", editor: null };
  await startPage();
  await openWithTheGear();
  chooseButton().click();
  chooseButton().click();
  await settle();
  expect(
    askedOfTheApp().filter((command) => command === "choose_editor"),
  ).toHaveLength(1);

  choices = WITH_EDITOR;
  closeDialog();
  await vi.waitFor(() => {
    expect(checkedIn("Edit with")).toBe("Notepad++");
  });
});

test("an editor that couldn't be chosen says why", async () => {
  app.choose_editor = () =>
    failingWith(
      "Downlight can't be the editor: Edit opens the document in another program.",
    );
  await startPage();
  await openWithTheGear();
  chooseButton().click();
  await vi.waitFor(() => {
    expect(document.querySelector(".notice")?.textContent).toContain(
      "Downlight can't be the editor",
    );
  });
});
