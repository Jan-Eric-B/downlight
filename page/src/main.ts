import "github-markdown-css/github-markdown.css";
import "./accent.css";
import "./document.css";
import "./overview-ruler.css";
import "./title-bar.css";
import "./title-bar-flyout.css";
import "./settings-flyout.css";
import "./outline.css";
// Last, so that paper's rules win over every screen rule they replace.
import "./print.css";
import { startAccent } from "./accent";
import { startBackdrop } from "./backdrop";
import { startCleanCopy } from "./clean-copy";
import { startCommands } from "./commands";
import { startSelectionCounts } from "./counts";
import { startTaggingDrags } from "./drags";
import { startFind } from "./find";
import { startFullScreen } from "./full-screen";
import { startHeadingJumps } from "./heading-jumps";
import { startHeadings } from "./headings";
import { startKeepOnTop } from "./keep-on-top";
import { startLayout } from "./layout";
import { startLinks } from "./links";
import { startOutline } from "./outline";
import { startOverviewRuler } from "./overview-ruler";
import { startPrint } from "./print";
import { startSettings } from "./settings";
import { startSettingsFlyout } from "./settings-flyout";
import { epochMs, watchLongTasks } from "./timing";
import { startTitleBar } from "./title-bar";
import { startDocumentView } from "./view";

const scriptStart = epochMs();
// First: the parts below that read the settings as they start would throw before it
// (`settingsNow`, `whenSettingsChange`).
const hearingSettings = startSettings();
startBackdrop();
// Before the first `await` below, where the page can first paint, so a reader who chose Windows'
// accent color never sees amber first.
startAccent();
watchLongTasks();
startKeepOnTop();
startFullScreen();
startTitleBar();
// After the title bar: `titleBarFlyout` gives the gear its `aria-haspopup`, `aria-controls` and
// `aria-expanded` only as it starts.
startSettingsFlyout();
startCommands();
startPrint();
startCleanCopy();
startTaggingDrags();
startLinks();
startSelectionCounts();
startFind();
// Before the overview ruler, whose first redraw of a document then has the list's first slice
// (`startHeadings` says how).
startHeadings();
startHeadingJumps();
// After the title bar, as the settings flyout is: `titleBarFlyout` gives the Outline's button its
// ARIA attributes only as it starts.
startOutline();
startOverviewRuler();
// Before the document view starts: until then a layout change needs no landing, so the first
// paint is at the zoom level and width already rather than wrapping anew after it.
startLayout();
// Every part above that listens with `whenDocumentShown` starts before the view, which tells a
// listener only of the documents shown after it was added.
//
// The document view asks for its document only once the page hears the settings: the app holds a
// change made before the first request and sends it on that request (ticket 16's review).
await hearingSettings;
await startDocumentView(scriptStart);
