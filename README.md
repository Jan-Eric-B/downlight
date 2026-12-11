# <img src="app/icons/icon.svg" width="30" height="30" alt=""> Downlight

Downlight shows Markdown files on Windows the way GitHub does, for people who read more than they edit.

Downlight is an early pre-release, so expect rough edges and changes between versions.

Downlight is mostly written with AI. I maintain, test and use it myself.

Downlight shows a Markdown file the way GitHub renders it, in a window of its own, and shows it again at the same place whenever the file changes. It only reads: to change the file, Edit opens it in your editor, at the line you are reading when the editor takes one. Downlight is free software under the GNU General Public License v3.0 or later, so a program built from its code must be shared under the same license when it is distributed (see [License](#license)).

![Downlight showing a document with a tip, a task list, a table and highlighted code](docs/images/screenshot.png)

```powershell
downlight notes.md
```

A window opens and shows `notes.md`. Every file you name opens in a window of its own.

## Install

Downlight runs on Windows x64 and needs the Microsoft Edge WebView2 Runtime, which Windows 11 includes. Other systems aren't supported yet.

Download the installer, such as `Downlight_0.1.0_x64-setup.exe`, from the newest release on the [releases page](https://github.com/Jan-Eric-B/downlight/releases) and run it. It installs for your user only, without admin rights, and:

- adds Downlight to "Open with" and to Default apps for `.md`, `.markdown`, `.mdown`, `.mkd`, `.mkdn` and `.mdwn` files
- adds its folder to your `PATH`, so `downlight` works in a new terminal

The installer isn't code-signed yet, so Windows SmartScreen may say "Windows protected your PC". Choose **More info**, then **Run anyway**. To check the download first, download the release's `SHA256SUMS.txt` too and run this in PowerShell with the hash from it, which prints `True` when they match:

```powershell
(Get-FileHash .\Downlight_0.1.0_x64-setup.exe).Hash -eq '<hash from SHA256SUMS.txt>'
```

With Git Bash or WSL, `sha256sum -c SHA256SUMS.txt` in the download folder checks it.

It doesn't make itself the default. To open Markdown files with a double-click, choose Downlight for each extension in Windows Settings, under Apps, Default apps.

### Build from source

You need [Node.js](https://nodejs.org/) 24, [Rust](https://rustup.rs/) (stable), Git and the Windows prerequisites on [Tauri's prerequisites page](https://v2.tauri.app/start/prerequisites/). Then build the installer:

```powershell
git clone https://github.com/Jan-Eric-B/downlight.git
cd downlight
npm ci
npm run tauri build
```

The first build takes several minutes, and writes the installer to `target\release\bundle\nsis\`.

## Usage

Open a document in any of these ways:

- double-click a Markdown file, once Downlight is its default app
- run `downlight <file>` in a terminal
- press Ctrl+O in a window, or drop a file onto it
- press Ctrl+V to show the text on the clipboard as a document

Downlight opens any text file as Markdown, whatever its extension, and refuses binary files. When the file changes on disk, Downlight shows it again at the same reading position. Links to other Markdown files open in the same window, and Back returns.

The common commands and their shortcuts:

| Command | Shortcut |
| --- | --- |
| Find in the document | Ctrl+F, then F3 and Shift+F3 |
| Outline of the headings | Ctrl+Shift+O |
| Back and Forward | Alt+Left and Alt+Right |
| Edit in your editor | Ctrl+E |
| Copy as Markdown | Ctrl+Shift+C |
| Print, or save as PDF | Ctrl+P |
| Zoom in, out and reset | Ctrl+Plus, Ctrl+Minus and Ctrl+0 |
| Full screen | F11 |
| Keep on top | Ctrl+Alt+T |

Right-click the document for every command, with its shortcut beside it. Export to HTML, which saves the document as one HTML file with its local images inside, is there too.

While you read:

- code blocks with a language are highlighted as on GitHub
- task list items can be ticked, and the ticks are never written to the file
- Alt+Up and Alt+Down jump between headings
- the file name in the title bar shows the document's lines and words when you point at it, and selected text shows its words and characters at the bottom right
- a large document shows how long it has been on its way, and Esc stops it

## Configuration

Open the settings with the gear in the title bar, or Ctrl+Comma. Every window shares them, and Downlight keeps them in `%APPDATA%\io.github.jan-eric-b.downlight\settings.json`.

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| Editor | Program | The text file program | The program Edit opens a document in. |
| Zoom | 50 to 300 percent | 100 percent | The size of the document's text and images. |
| Theme | System, Light or Dark | System | Light or dark colors; System follows Windows. |
| Backdrop | Mica, Mica Alt, Acrylic or None | Mica | The material Windows draws behind the window. |
| Accent color | Amber or Windows | Amber | The color of links, the selection, Find's matches and ticks. |
| Full width | On or off | Off | The document fills the window instead of GitHub's reading width. |
| Overview ruler | On or off | On | The strip beside the scroll bar that marks headings and Find's matches. |
| Remote images | On or off | Off | Load a document's images from the web. While off, they show their alt text, so opening a document never tells a server that you read it. |

## Help

To ask a question or report a bug, open an issue on [GitHub](https://github.com/Jan-Eric-B/downlight/issues).

To report a security problem, follow [SECURITY.md](SECURITY.md) and report it privately, not in a public issue.

## Contributing

To build and test from a fresh clone, you need Node.js 24, Rust (stable, with rustfmt and Clippy), Tauri's prerequisites (see [Build from source](#build-from-source)), [cargo-deny](https://github.com/EmbarkStudios/cargo-deny) and [cargo-about](https://github.com/EmbarkStudios/cargo-about). `npm run check` runs the formatting, lints, type check, license checks and all tests, and a change is done when it passes. `npm run tauri dev` runs the app with the page reloading as you edit it.

```powershell
cargo install --locked cargo-deny
cargo install --locked cargo-about --features cli
npm ci
npm run check
npm run tauri dev
```

The terms Downlight's code and docs use are in [GLOSSARY.md](GLOSSARY.md), the rules for its code in [CODING_STANDARDS.md](CODING_STANDARDS.md), and the decisions behind it in [docs/adr](docs/adr/).

## License

GPL-3.0-or-later (GNU General Public License v3.0 or later), see [LICENSE](LICENSE).
