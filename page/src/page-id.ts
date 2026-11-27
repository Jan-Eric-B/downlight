/**
 * The start of every id the page gives its own elements (`PAGE_ID_PREFIX` in
 * core/src/sanitize.rs), so that no element of the document shares one: a heading's anchor never
 * holds `:`, and the core drops a raw HTML id that starts with it. The ARIA references and a link
 * to a heading then find their element by `getElementById`, whatever the document's headings are
 * named (page architecture ticket 01).
 */
const PAGE_ID_PREFIX = "downlight:";

/** The id of the page's own element `name`, which no element of the document can have. */
export function pageId(name: string): string {
  return `${PAGE_ID_PREFIX}${name}`;
}
