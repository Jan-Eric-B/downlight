// The headings fixture (`core/tests/fixtures/headings.md`) as the page's tests lay it out, for
// the tests of the overview ruler's heading marks, the heading jump keys and the Outline. Its
// listed headings start on lines 1 (h1), 5 (h2), 9 (h3), 13 (h4), 25 (h2), 31 (h3 in a list), 35
// (h2 in a quote), 42 (h3 in a closed section), 50 (h2) and 54 (h2); its h5 is on line 17, its h6
// on 21 and its raw HTML h2 without an id on 48.

/**
 * The fixture's raw HTML, which the core gives no line numbers, on the lines the file has it, as
 * `layOut` takes it.
 */
export const HEADINGS_RAW_HTML: Record<string, [number, number]> = {
  details: [39, 46],
  "h2:not([id])": [48, 48],
};
