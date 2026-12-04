//! Export (export-html ticket 01): the render in a window's view saved as one standalone HTML
//! file for someone else to open in a browser. The page builds the file, as shown and without its
//! own parts; the app asks where to save it, embeds each local image as a `data:` URL, reading it
//! through the core's [`local_image`](downlight_core::local_image) as the image scheme does, and
//! writes it. Export is the first feature that writes a file the reader chose, and it never writes
//! over the document it was made from.

use std::fmt;
use std::io;
use std::path::{Path, PathBuf};

use serde::Deserialize;
use tauri::{Manager as _, WebviewWindow};

use self::images::{MarkedImage, data_url, embed_images};
use crate::documents::{Documents, Showing, same_file};
use crate::notice::{NamedFile, Notice};
use crate::whole_file;

mod images;

/// The file the page built to export (`exportedFile` in `page/src/export.ts`): its HTML, each of
/// whose images has its `src` or `srcset` taken off and a marker named `marker` in its place, and
/// those images' attributes in the order of their markers. Serialized only for its contract
/// sample.
#[derive(Debug, Deserialize)]
#[cfg_attr(test, derive(serde::Serialize))]
pub struct ExportedFile {
    html: String,
    marker: String,
    images: Vec<MarkedImage>,
}

/// Exports `file`, which the calling window's page built of the render its view shows as
/// `showing`: shows the save dialog, then embeds the local images and writes the file. Answers
/// the notice that says it is written, or None when the reader chose no file or the window has
/// left the showing, whose file the dialog would start from; rejects with why it isn't written.
///
/// The dialog belongs to the window, so the window waits for it, and embedding and writing grow
/// with the document and its images, so all of it runs on a blocking thread, off the main thread.
#[tauri::command]
pub async fn export_document(
    window: WebviewWindow,
    showing: Showing,
    file: ExportedFile,
) -> Result<Option<Notice>, Notice> {
    let app = window.app_handle().clone();
    let exported = tauri::async_runtime::spawn_blocking(move || -> Result<_, ExportError> {
        let documents = app.state::<Documents>();
        let Some(document) = documents.document_path_shown_as(window.label(), showing) else {
            return Ok(None);
        };
        let start = DialogStart::of(
            &document,
            documents.is_pasted(&document),
            app.path().document_dir().ok(),
        );
        let mut dialog = rfd::FileDialog::new()
            .set_parent(&window)
            // The first extension is the one Windows adds to a name typed without one.
            .add_filter("HTML files", &["html", "htm"])
            .set_file_name(start.file_name);
        if let Some(folder) = start.folder {
            dialog = dialog.set_directory(folder);
        }
        // Windows' save dialog asks before it lets the reader choose a file that is there.
        let Some(chosen) = dialog.save_file() else {
            return Ok(None);
        };
        write_export(&document, &chosen, &file)?;
        Ok(Some(exported_notice(NamedFile::at(&chosen))))
    })
    .await
    .map_err(|source| ExportError::TaskFailed { source })?;
    Ok(exported?)
}

/// Where the save dialog starts: the folder it shows, if any, and the name it suggests.
#[derive(Debug, PartialEq, Eq)]
struct DialogStart {
    folder: Option<PathBuf>,
    file_name: String,
}

impl DialogStart {
    /// The start for exporting `document`: its own folder, or for a paste, whose folder is
    /// Downlight's temporary one, the reader's `documents_folder`; and its name with `.html` in
    /// place of its extension, `a.md` giving `a.html`.
    fn of(document: &Path, pasted: bool, documents_folder: Option<PathBuf>) -> Self {
        let folder = if pasted {
            documents_folder
        } else {
            document
                .parent()
                .filter(|folder| !folder.as_os_str().is_empty())
                .map(Path::to_path_buf)
        };
        let stem = document
            .file_stem()
            .map_or_else(|| "Export".into(), |stem| stem.to_string_lossy());
        Self {
            folder,
            file_name: format!("{stem}.html"),
        }
    }
}

/// Writes `file`, exported from `document`, to `chosen`, with each local image embedded as a
/// `data:` URL of its file (`embed_images`), whole or not at all (`whole_file`), unless `chosen` is
/// `document` itself: a document can be any text file, so one named `notes.html` would suggest
/// itself, and writing over it would lose the reader's file.
fn write_export(document: &Path, chosen: &Path, file: &ExportedFile) -> Result<(), ExportError> {
    if same_file(chosen, document) {
        return Err(ExportError::OverTheDocument(NamedFile::at(chosen)));
    }
    let embedded = embed_images(file, data_url)?;
    whole_file::write(chosen, embedded.as_bytes()).map_err(|source| ExportError::Write {
        file: chosen.to_owned(),
        source,
    })
}

/// "Exported **a.html** in C:\docs", for the `file` written.
fn exported_notice(file: NamedFile) -> Notice {
    Notice::naming("Exported ", file, "")
}

/// A sample of each answer and failure of [`export_document`], by name, which the page's tests
/// drive through the page, and of the file it takes, which they check the one the page sends
/// against (`app/src/contract.rs`): the file written, no file chosen, the document's own file
/// chosen, and a file with its images marked.
#[cfg(test)]
pub fn contract_samples() -> serde_json::Result<serde_json::Value> {
    let chose_nothing: Option<Notice> = None;
    Ok(serde_json::json!({
        "exported": serde_json::to_value(Some(exported_notice(NamedFile::sample_named("a.html"))))?,
        "choseNothing": serde_json::to_value(chose_nothing)?,
        "overTheDocument": serde_json::to_value(Notice::from(ExportError::OverTheDocument(
            NamedFile::sample(false)
        )))?,
        "file": serde_json::to_value(images::contract_sample())?,
    }))
}

/// Why Export wrote no file. The page shows the reader the notice it turns into.
#[derive(Debug)]
pub enum ExportError {
    /// The reader chose the file of the document the export was made from.
    OverTheDocument(NamedFile),
    /// The page's file doesn't mark its images as its list of them says: a marker missing, one
    /// more, one out of order, or a name that isn't a marker's. A bug in the page, never the
    /// document's doing.
    MarkedWrongly,
    /// The file couldn't be written, as to a folder the reader may not write to, or a full disk.
    Write { file: PathBuf, source: io::Error },
    /// The background task that exports panicked or was cancelled.
    TaskFailed { source: tauri::Error },
}

impl fmt::Display for ExportError {
    /// What went wrong, for a log: the reader is told the notice instead, and the cause is
    /// [`source`](std::error::Error::source).
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::OverTheDocument(_) => f.write_str("the chosen file is the document's own"),
            Self::MarkedWrongly => f.write_str("the page's file doesn't mark its images"),
            Self::Write { .. } => f.write_str("the export wasn't written"),
            Self::TaskFailed { .. } => f.write_str("the export's task failed"),
        }
    }
}

impl std::error::Error for ExportError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Self::OverTheDocument(_) | Self::MarkedWrongly => None,
            Self::Write { source, .. } => Some(source),
            Self::TaskFailed { source } => Some(source),
        }
    }
}

impl From<ExportError> for Notice {
    fn from(error: ExportError) -> Self {
        match error {
            ExportError::OverTheDocument(file) => Self::naming(
                "Can't export over ",
                file,
                ", the document itself. Choose another file.",
            ),
            ExportError::MarkedWrongly => {
                "Exporting failed: the document's images couldn't be told apart in it.".into()
            }
            ExportError::Write { file, source } => Self::naming(
                "Can't export to ",
                NamedFile::at(&file),
                format!(": {source}"),
            ),
            ExportError::TaskFailed { source } => format!("Exporting failed: {source}").into(),
        }
    }
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::images::tests::{DOT_PNG, Folder, data_url_of, image_url, marked, slot, src};
    use super::*;

    /// The names of the files in `folder`, sorted.
    fn files_in(folder: &Folder) -> Vec<String> {
        let mut names: Vec<_> = fs::read_dir(&folder.0)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        names.sort();
        names
    }

    /// A file the page built without images.
    fn without_images(html: &str) -> ExportedFile {
        marked(html, Vec::new())
    }

    #[test]
    fn export_is_written_with_its_images_embedded() {
        let folder = Folder::new("written");
        let document = folder.join("a.md");
        fs::write(&document, "# A").unwrap();
        let logo = folder.join("logo.png");
        fs::write(&logo, DOT_PNG).unwrap();
        let chosen = folder.join("a.html");
        let page = r#"<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>a.md</title></head><body class="markdown-body"><p><img alt="Logo"{image}> ä</p></body></html>
"#;
        let file = marked(
            &page.replace("{image}", &slot(0)),
            vec![src(&image_url(&logo, ""))],
        );
        write_export(&document, &chosen, &file).unwrap();
        assert_eq!(
            fs::read_to_string(&chosen).unwrap(),
            page.replace(
                "{image}",
                &format!(r#" src="{}""#, data_url_of("image/png", DOT_PNG))
            )
        );
        assert_eq!(fs::read_to_string(&document).unwrap(), "# A");
        // No temporary file is left beside it.
        assert_eq!(files_in(&folder), ["a.html", "a.md", "logo.png"]);
    }

    #[test]
    fn export_over_a_file_that_is_there_replaces_it() {
        let folder = Folder::new("replaced");
        let document = folder.join("a.md");
        fs::write(&document, "# A").unwrap();
        let chosen = folder.join("a.html");
        fs::write(&chosen, "an older export, longer than the new one").unwrap();
        write_export(&document, &chosen, &without_images("<p>A</p>")).unwrap();
        assert_eq!(fs::read_to_string(&chosen).unwrap(), "<p>A</p>");
        assert_eq!(files_in(&folder), ["a.html", "a.md"]);
    }

    // Written with the image's marker as it is, the file would carry the page's list of images
    // nowhere, and the image no address: better no file and a notice.
    #[test]
    fn export_whose_images_are_marked_wrongly_writes_no_file_and_says_so() {
        let folder = Folder::new("marked-wrongly");
        let document = folder.join("a.md");
        fs::write(&document, "# A").unwrap();
        let chosen = folder.join("a.html");
        let file = marked("<p>A</p>", vec![src("https://example.com/sun.png")]);
        let failed = write_export(&document, &chosen, &file);
        let Err(error @ ExportError::MarkedWrongly) = failed else {
            panic!("expected the images marked wrongly, got {failed:?}");
        };
        assert_eq!(
            Notice::from(error).to_string(),
            "Exporting failed: the document's images couldn't be told apart in it."
        );
        assert_eq!(files_in(&folder), ["a.md"]);
    }

    #[test]
    fn export_over_the_shown_document_s_own_file_is_refused_and_leaves_it_as_it_was() {
        let folder = Folder::new("own-file");
        let document = folder.join("notes.html");
        fs::write(&document, "# Notes").unwrap();
        // Named as the dialog may give it back: through `..`, and in another case, which Windows'
        // file names ignore.
        #[cfg_attr(not(windows), expect(unused_mut, reason = "only Windows ignores case"))]
        let mut chosen_as = vec![
            document.clone(),
            folder.join("sub").join("..").join("notes.html"),
        ];
        #[cfg(windows)]
        chosen_as.push(folder.join("NOTES.HTML"));
        fs::create_dir_all(folder.join("sub")).unwrap();
        for chosen in chosen_as {
            let refused = write_export(&document, &chosen, &without_images("<p>Notes</p>"))
                .map_err(|error| Notice::from(error).to_string());
            assert_eq!(
                refused,
                Err(format!(
                    "Can't export over {}, the document itself. Choose another file.",
                    NamedFile::at(&chosen)
                )),
                "{}",
                chosen.display()
            );
            assert_eq!(fs::read_to_string(&document).unwrap(), "# Notes");
        }
        assert_eq!(files_in(&folder), ["notes.html", "sub"]);
    }

    #[test]
    fn export_to_a_folder_that_is_gone_says_why() {
        let folder = Folder::new("gone-folder");
        let document = folder.join("a.md");
        fs::write(&document, "# A").unwrap();
        let chosen = folder.join("gone").join("a.html");
        let failed = write_export(&document, &chosen, &without_images("<p>A</p>"));
        let Err(error @ ExportError::Write { .. }) = failed else {
            panic!("expected a write error, got {failed:?}");
        };
        let notice = Notice::from(error).to_string();
        assert!(
            notice.starts_with(&format!("Can't export to {}: ", NamedFile::at(&chosen))),
            "{notice}"
        );
        assert_eq!(files_in(&folder), ["a.md"]);
    }

    #[test]
    fn written_export_is_told_by_its_file() {
        let file = Path::new(env!("CARGO_MANIFEST_DIR")).join("a.html");
        assert_eq!(
            exported_notice(NamedFile::at(&file)).to_string(),
            format!("Exported {}", NamedFile::at(&file))
        );
    }

    #[test]
    fn dialog_starts_in_the_document_s_folder_with_its_name_as_html() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR"));
        for (name, suggested) in [
            ("a.md", "a.html"),
            ("notes.markdown", "notes.html"),
            ("notes.html", "notes.html"),
            ("v1.2 notes.md", "v1.2 notes.html"),
            ("LICENSE", "LICENSE.html"),
        ] {
            let documents = folder.join("documents");
            assert_eq!(
                DialogStart::of(&folder.join(name), false, Some(documents)),
                DialogStart {
                    folder: Some(folder.to_owned()),
                    file_name: suggested.to_owned(),
                },
                "{name}"
            );
        }
    }

    #[test]
    fn dialog_for_a_paste_starts_in_documents() {
        let paste = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("pasted")
            .join("Pasted 2026-11-27 10.00.00.md");
        let documents_folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("documents");
        assert_eq!(
            DialogStart::of(&paste, true, Some(documents_folder.clone())),
            DialogStart {
                folder: Some(documents_folder),
                file_name: "Pasted 2026-11-27 10.00.00.html".to_owned(),
            }
        );
        // Without a Documents folder, the dialog starts where Windows starts it.
        assert_eq!(DialogStart::of(&paste, true, None).folder, None);
    }
}
