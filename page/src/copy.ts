import { showNotice } from "./notice";

/**
 * GitHub's class name for what holds a code block's copy button, which github-markdown-css spaces
 * for the button.
 */
const COPY_BUTTON_HOLDER_CLASS = "zeroclipboard-container";

/**
 * Selects what holds a code block's copy button. One of the page's parts of a render
 * (`page-parts.ts`).
 */
export const COPY_BUTTON_HOLDER_SELECTOR = `.${COPY_BUTTON_HOLDER_CLASS}`;

/**
 * Marks the wrapper `addCopyButtons` puts around a code block, so `removeCopyButtons` takes away
 * only its own: sanitizing lets no document's element carry it.
 */
const COPY_BUTTON_WRAPPER_ATTRIBUTE = "data-copy-button-wrapper";

/** How long the button shows that it copied. */
const COPIED_MS = 2000;

/**
 * Gives each code block in the shown document a button that copies its code (ticket 07).
 *
 * The block is wrapped as on GitHub, `div.highlight > pre + div.zeroclipboard-container`, which
 * github-markdown-css spaces for the button. The button sits beside the `pre` rather than in it,
 * since a `pre` scrolls sideways and would take the button with it. It has no text, only an icon
 * and a label for screen readers, so Find and a copied selection never pick up its name.
 */
export function addCopyButtons(view: ParentNode): void {
  for (const pre of view.querySelectorAll("pre")) {
    const code = pre.querySelector("code");
    if (!code) continue;
    const container = document.createElement("div");
    container.className = COPY_BUTTON_HOLDER_CLASS;
    container.append(copyButton(code));
    const block = document.createElement("div");
    block.className = "highlight";
    block.toggleAttribute(COPY_BUTTON_WRAPPER_ATTRIBUTE, true);
    pre.replaceWith(block);
    block.append(pre, container);
  }
}

/**
 * Takes the copy buttons `addCopyButtons` gave the code blocks in `root` away again, with the
 * blocks' wrappers, so each `pre` is where the render had it.
 */
export function removeCopyButtons(root: ParentNode): void {
  for (const container of root.querySelectorAll(COPY_BUTTON_HOLDER_SELECTOR)) {
    const block = container.parentElement;
    const pre = container.previousElementSibling;
    container.remove();
    if (
      block?.hasAttribute(COPY_BUTTON_WRAPPER_ATTRIBUTE) &&
      pre?.localName === "pre"
    )
      block.replaceWith(pre);
  }
}

function copyButton(code: HTMLElement): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "copy-code";
  showCopied(button, false);
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  button.addEventListener("click", () => {
    void copyCode(code.textContent).then((copied) => {
      if (!copied) return;
      showCopied(button, true);
      // A copy made while the button still shows the last one starts the 2 s again.
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => {
        showCopied(button, false);
      }, COPIED_MS);
    });
  });
  return button;
}

/**
 * Writes code's `text` to the clipboard, and shows a Notice if it can't. Resolves to whether it
 * did, for the copy button, which shows it copied, and for Copy as Markdown of one code block's
 * selected text (copy-as-markdown ticket 02), which copies it as the button does.
 */
export function copyCode(text: string): Promise<boolean> {
  return navigator.clipboard.writeText(text).then(
    () => true,
    (error: unknown) => {
      showNotice(`Can't copy the code: ${String(error)}`);
      return false;
    },
  );
}

function showCopied(button: HTMLButtonElement, copied: boolean): void {
  const name = copied ? "Copied" : "Copy code";
  button.classList.toggle("copied", copied);
  button.setAttribute("aria-label", name);
  button.title = name;
}
