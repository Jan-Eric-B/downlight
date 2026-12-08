// The settings flyout (window design ticket 08): the reader's Theme, Backdrop, Accent color, View
// (overview ruler ticket 02, remote images ticket 01) and Edit with, under the title bar's gear,
// above the document rather than over the whole window, so each choice shows on the document at
// once. A choice is a `SettingChange`, which the app keeps in the settings and sends every window;
// the flyout shows the settings as every window hears them (`whenSettingsChange`), so a change
// from another window shows here too.
//
// The gear is the `settings` command's button (commands.ts), which only toggles the flyout. The
// flyout is a title bar flyout (title-bar-flyout.ts), which places it under the gear, closes it on
// a pointer down outside and as the Outline opens, gives it its place first in Esc's order
// (esc.ts), so Esc closes it wherever the focus is, and tells the title bar that it is open. The
// gear's open state, `aria-expanded`, is set there on the button found by its command, so the
// command table doesn't refresh it and neither module imports the other's internals (the review
// of window design tickets 04 to 07). What is its own here: its controls, its Tab, and the focus,
// which goes to the gear when the reader closes it.
import {
  ACCENT_COLORS,
  askApp,
  BACKDROPS,
  pageFlags,
  THEMES,
  type AccentColor,
  type Backdrop,
  type EditorChoices,
  type PageSettings,
  type Theme,
} from "./app";
import { chooseEditor } from "./edit";
import { showingWhy } from "./notice";
import { pageId } from "./page-id";
import { changeSetting, settingsNow, whenSettingsChange } from "./settings";
import { titleBarFlyout, type TitleBarFlyout } from "./title-bar-flyout";

const THEME_LABELS: Record<Theme, string> = {
  system: "System",
  light: "Light",
  dark: "Dark",
};

const BACKDROP_LABELS: Record<Backdrop, string> = {
  mica: "Mica",
  micaAlt: "Mica Alt",
  acrylic: "Acrylic",
  none: "None",
};

const ACCENT_COLOR_LABELS: Record<AccentColor, string> = {
  amber: "Amber",
  windows: "Windows",
};

/** Why Backdrop is disabled where the OS shows no backdrop, as on Windows 10. */
const NO_BACKDROP_REASON = "A backdrop needs Windows 11.";

const FLYOUT_ID = pageId("settings-flyout");

/** A choice of a group: a radio button with its label around it. */
function radio(
  name: string,
  value: string,
  label: string,
): { label: HTMLLabelElement; input: HTMLInputElement } {
  const input = document.createElement("input");
  input.type = "radio";
  input.name = name;
  input.value = value;
  const element = document.createElement("label");
  element.append(input, label);
  return { label: element, input };
}

/** A group of the flyout's controls, named by its legend. */
function fieldset(legend: string): HTMLFieldSetElement {
  const group = document.createElement("fieldset");
  const name = document.createElement("legend");
  name.textContent = legend;
  group.append(name);
  return group;
}

/**
 * A group of choices, one of `values` checked at a time, that runs `pick` with the value the
 * reader checks, and `show`s the value the settings hold.
 */
function choiceGroup<V extends string>(
  legend: string,
  values: readonly V[],
  labels: Record<V, string>,
  pick: (value: V) => void,
): { element: HTMLFieldSetElement; show(value: V): void } {
  const element = fieldset(legend);
  const choices = document.createElement("div");
  choices.className = "choices";
  const name = `settings-${legend.toLowerCase().replaceAll(" ", "-")}`;
  const inputs = values.map((value) => {
    const { label, input } = radio(name, value, labels[value]);
    input.addEventListener("change", () => {
      if (input.checked) pick(value);
    });
    choices.append(label);
    return input;
  });
  element.append(choices);
  return {
    element,
    show(value) {
      for (const input of inputs) input.checked = input.value === value;
    },
  };
}

/** A checkbox with its label around it, which runs `toggled` with what the box shows. */
function checkbox(
  label: string,
  toggled: (on: boolean) => void,
): { label: HTMLLabelElement; input: HTMLInputElement } {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.addEventListener("change", () => {
    toggled(input.checked);
  });
  const element = document.createElement("label");
  element.append(input, label);
  return { label: element, input };
}

/**
 * View: the Overview ruler checkbox (overview ruler ticket 02) and the Remote images one (remote
 * images ticket 01), each of which sets its setting to what the box shows once the reader toggles
 * it, and `show`s what the settings hold.
 */
function viewGroup(): {
  element: HTMLFieldSetElement;
  show(settings: PageSettings): void;
} {
  const element = fieldset("View");
  const choices = document.createElement("div");
  choices.className = "choices";
  const ruler = checkbox("Overview ruler", (on) => {
    void changeSetting({ setting: "overviewRuler", overviewRuler: on });
  });
  const remoteImages = checkbox("Remote images", (on) => {
    void changeSetting({ setting: "remoteImages", remoteImages: on });
  });
  remoteImages.label.title =
    "Load a document's images from the web. A server can tell when its image is loaded.";
  choices.append(ruler.label, remoteImages.label);
  element.append(choices);
  return {
    element,
    show(settings) {
      ruler.input.checked = settings.overviewRuler;
      remoteImages.input.checked = settings.remoteImages;
    },
  };
}

/**
 * Edit with: Default, named after the program Edit opens a document in without a chosen editor,
 * the chosen editor if Edit would open it, and Choose..., the app's file dialog. What it offers
 * comes from the app (`editor_choices`), asked for each time the flyout opens and after each
 * change here, since the editor is no setting the pages hear.
 */
function editWithGroup(): { element: HTMLFieldSetElement; refresh(): void } {
  const element = fieldset("Edit with");
  const choices = document.createElement("div");
  choices.className = "editors";
  const choose = document.createElement("button");
  choose.type = "button";
  choose.textContent = "Choose...";
  element.append(choices, choose);

  /** The latest request, so that an answer an earlier one overtook shows nothing. */
  let asked = 0;
  const refresh = () => {
    const request = ++asked;
    const answer = askApp("editor_choices");
    showingWhy(answer);
    void answer.then(
      (offered) => {
        if (request === asked) show(offered);
      },
      () => undefined,
    );
  };
  const show = ({ defaultName, editor }: EditorChoices) => {
    const name = "settings-edit-with";
    const byDefault = radio(
      name,
      "default",
      defaultName === null ? "Default" : `Default (${defaultName})`,
    );
    byDefault.input.checked = editor === null;
    byDefault.input.addEventListener("change", () => {
      void changeSetting({ setting: "clearEditor" }).then(refresh);
    });
    choices.replaceChildren(byDefault.label);
    if (editor !== null) {
      const chosen = radio(name, "editor", editor.name);
      chosen.label.title = editor.path;
      chosen.input.checked = true;
      choices.append(chosen.label);
    }
  };
  choose.addEventListener("click", () => {
    void chooseEditor().then(refresh);
  });
  return { element, refresh };
}

/**
 * The places the focus stops at with Tab, in order: each enabled button, and of each group of
 * radio buttons only its checked one, or its first while none is, as the browser's own Tab does.
 */
function tabStops(flyout: HTMLElement): HTMLElement[] {
  const stops: HTMLElement[] = [];
  const groupsSeen = new Set<string>();
  for (const control of flyout.querySelectorAll<
    HTMLInputElement | HTMLButtonElement
  >("input, button")) {
    if (control.disabled || control.closest("fieldset")?.disabled) continue;
    if (control instanceof HTMLInputElement && control.type === "radio") {
      if (groupsSeen.has(control.name)) continue;
      groupsSeen.add(control.name);
      const group = [
        ...flyout.querySelectorAll<HTMLInputElement>(
          `input[name="${control.name}"]`,
        ),
      ];
      stops.push(group.find((input) => input.checked) ?? control);
      continue;
    }
    stops.push(control);
  }
  return stops;
}

let flyout: TitleBarFlyout | undefined;

/**
 * The `settings` command (Ctrl+, and the gear): opens the flyout, or closes it and returns the
 * focus to the gear. Does nothing before `startSettingsFlyout`.
 */
export function toggleSettingsFlyout(): void {
  flyout?.toggle();
}

/**
 * Draws the settings flyout, closed, and keeps it in step with the settings. After
 * `startSettings`, which `settingsNow` needs as it draws, and the title bar, whose gear
 * `titleBarFlyout` gives its ARIA attributes only as it starts. The signal removes it again, for
 * the tests.
 */
export function startSettingsFlyout(signal?: AbortSignal): void {
  const element = document.createElement("div");
  element.id = FLYOUT_ID;
  element.className = "settings-flyout";
  element.setAttribute("role", "dialog");
  element.setAttribute("aria-label", "Settings");
  element.hidden = true;

  const theme = choiceGroup("Theme", THEMES, THEME_LABELS, (value) => {
    void changeSetting({ setting: "theme", theme: value });
  });
  const backdrop = choiceGroup(
    "Backdrop",
    BACKDROPS,
    BACKDROP_LABELS,
    (value) => {
      void changeSetting({ setting: "backdrop", backdrop: value });
    },
  );
  if (!pageFlags().backdropSupported) {
    backdrop.element.disabled = true;
    backdrop.element.title = NO_BACKDROP_REASON;
  }
  const accentColor = choiceGroup(
    "Accent color",
    ACCENT_COLORS,
    ACCENT_COLOR_LABELS,
    (value) => {
      void changeSetting({ setting: "accentColor", accentColor: value });
    },
  );
  const view = viewGroup();
  const editWith = editWithGroup();
  element.append(theme.element, backdrop.element);
  // Where the OS has no accent color of its own, Amber is the one choice left, and a group of one
  // choice is none (window design ticket 09).
  if (settingsNow().windowsAccent !== null) element.append(accentColor.element);
  element.append(view.element, editWith.element);
  document.body.append(element);

  const show = (settings: PageSettings) => {
    theme.show(settings.theme);
    backdrop.show(settings.backdrop);
    accentColor.show(settings.accentColor);
    view.show(settings);
  };
  const stopFollowing = whenSettingsChange(show);

  /** Where the focus was before the flyout opened, for a window without a gear. */
  let focusBefore: Element | null = null;

  const opened = titleBarFlyout(
    {
      element,
      command: "settings",
      opened() {
        focusBefore = document.activeElement;
        editWith.refresh();
        tabStops(element)[0]?.focus();
      },
      // Closed without a choice, the focus goes to the gear, unlike the Outline's, which returns
      // it where it was (Outline ticket 02); otherwise it is left where it is.
      closed(returnFocus) {
        if (!returnFocus) return;
        const gear = opened.button();
        if (gear) gear.focus();
        else if (focusBefore instanceof HTMLElement) focusBefore.focus();
      },
    },
    signal,
  );
  flyout = opened;

  element.addEventListener(
    "keydown",
    (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key !== "Tab") return;
      // The focus stays inside while the flyout is open, wrapping at either end.
      event.preventDefault();
      const stops = tabStops(element);
      if (stops.length === 0) return;
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const step = event.shiftKey ? -1 : 1;
      const next =
        at === -1
          ? event.shiftKey
            ? stops.length - 1
            : 0
          : (at + step + stops.length) % stops.length;
      stops[next]?.focus();
    },
    { signal },
  );

  signal?.addEventListener("abort", () => {
    stopFollowing();
    element.remove();
    if (flyout === opened) flyout = undefined;
  });
}
