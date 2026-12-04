//! Export's images (export-html ticket 01): each local image in the exported file embedded as a
//! `data:` URL of its file, in place of the image scheme's address the page has for it.
//!
//! The app parses no HTML for them. The page takes each image's `src` or `srcset` off the file it
//! builds and puts in its place a marker, an attribute named by a token it makes anew for each
//! export, whose value is the image's place in the list it sends beside the file
//! ([`ExportedFile`]). A plain search finds the markers, and a document can't forge one, never
//! knowing the token. Since every image's address is off the file, one the app couldn't place
//! would never be written with the reader's path in it: the whole export fails instead.

use std::borrow::Cow;
use std::collections::HashMap;
use std::ops::Range;

use base64::Engine as _;
use base64::engine::general_purpose::STANDARD;
use downlight_core::{image_scheme_path, srcset_candidates};
use serde::Deserialize;

use super::{ExportError, ExportedFile};
use crate::image::{self, LARGEST_IMAGE, read_local_image};

/// How every marker's name starts, before the page's token (`exportedFile` in
/// `page/src/export.ts`).
const MARKER_START: &str = "data-image-";

/// An image's attribute as the page took it off the exported file. Serialized only for its
/// contract samples.
#[derive(Debug, Deserialize)]
#[cfg_attr(test, derive(serde::Serialize))]
pub struct MarkedImage {
    attribute: ImageAttribute,
    /// The attribute's value as the view's element has it, unescaped.
    value: String,
}

/// The attributes sanitizing lets a document's images keep that name images: an `<img>`'s `src`
/// and a `<source>`'s `srcset` (the core's `sanitize.rs`).
#[derive(Debug, Clone, Copy, Deserialize)]
#[cfg_attr(test, derive(serde::Serialize))]
#[serde(rename_all = "lowercase")]
pub enum ImageAttribute {
    Src,
    Srcset,
}

/// `file`'s HTML with each marker replaced by the attribute it stands for, each local image the
/// image scheme serves embedded as the `data:` URL `embed` gives for its URL path, or left out
/// where it gives none, so the image shows its alt text; the attribute goes too when none of its
/// images is left. Every other address, a remote image's among them, is written as it is. `embed`
/// is asked once for each image, however often the document names it. Fails when the markers
/// aren't those the list of images names.
pub(super) fn embed_images(
    file: &ExportedFile,
    embed: impl FnMut(&str) -> Option<String>,
) -> Result<String, ExportError> {
    let token = file.marker.strip_prefix(MARKER_START).unwrap_or_default();
    if token.is_empty()
        || !token
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
    {
        return Err(ExportError::MarkedWrongly);
    }
    let marker = format!(" {}=\"", file.marker);
    let mut embedding = Embedding {
        out: String::with_capacity(file.html.len()),
        origin: image::origin(),
        embed,
        embedded: HashMap::new(),
    };
    let mut rest = file.html.as_str();
    let mut images = file.images.iter().enumerate();
    while let Some(at) = rest.find(&marker) {
        embedding.out.push_str(&rest[..at]);
        let after = &rest[at + marker.len()..];
        let (index, after_index) = after.split_once('"').ok_or(ExportError::MarkedWrongly)?;
        let (expected, image) = images.next().ok_or(ExportError::MarkedWrongly)?;
        if index.parse::<usize>() != Ok(expected) {
            return Err(ExportError::MarkedWrongly);
        }
        embedding.write_attribute(image);
        rest = after_index;
    }
    if images.next().is_some() {
        return Err(ExportError::MarkedWrongly);
    }
    embedding.out.push_str(rest);
    Ok(embedding.out)
}

/// The exported file as `embed_images` writes it, and the local images it has looked up so far.
struct Embedding<E> {
    out: String,
    /// Where the page loads local images from, the origin of the image scheme's addresses.
    origin: String,
    embed: E,
    /// Each local image's URL path looked up so far, and where its `data:` URL is in `out`, or None
    /// for one that can't be embedded. An image the document names again is read and encoded only
    /// once, and its URL copied from where `out` already holds it: keeping the URLs themselves
    /// would hold every image twice, a third larger than its file each time, until the file is
    /// written, and a failed allocation aborts the process (ADR 0001).
    embedded: HashMap<String, Option<Range<usize>>>,
}

impl<E: FnMut(&str) -> Option<String>> Embedding<E> {
    /// Writes `image`'s attribute with a space before it, each of its local images embedded or
    /// left out, or nothing when none of its images is left.
    fn write_attribute(&mut self, image: &MarkedImage) {
        let start = self.out.len();
        let written = match image.attribute {
            ImageAttribute::Src => {
                self.out.push_str(" src=\"");
                self.write_image(&image.value, "")
            }
            ImageAttribute::Srcset => {
                self.out.push_str(" srcset=\"");
                let mut written = false;
                for (address, descriptors) in srcset_candidates(&image.value) {
                    // Each candidate is written as soon as it is looked up, so a second one that
                    // names the same image finds it in `out`.
                    if self.write_image(address, if written { ", " } else { "" }) {
                        written = true;
                        if !descriptors.is_empty() {
                            self.out.push(' ');
                            self.out.push_str(&escape(descriptors));
                        }
                    }
                }
                written
            }
        };
        if written {
            self.out.push('"');
        } else {
            // Nothing written since `start` is in `embedded`: only an image written is.
            self.out.truncate(start);
        }
    }

    /// Writes the image at `address` after `separator`, escaped as an attribute's value: a local
    /// one as its `data:` URL with the fragment its address had, which shows it in one theme only,
    /// and any other as it is. Answers whether it wrote it, false for a local image that can't be
    /// embedded: one the image scheme would answer Not Found for.
    fn write_image(&mut self, address: &str, separator: &str) -> bool {
        let Some((url_path, fragment)) = image_scheme_path(address, &self.origin) else {
            self.out.push_str(separator);
            self.out.push_str(&escape(address));
            return true;
        };
        match self.embedded.get(url_path) {
            Some(None) => return false,
            Some(Some(written)) => {
                let written = written.clone();
                self.out.push_str(separator);
                self.out.extend_from_within(written);
            }
            None => {
                let Some(data_url) = (self.embed)(url_path) else {
                    self.embedded.insert(url_path.to_owned(), None);
                    return false;
                };
                self.out.push_str(separator);
                let start = self.out.len();
                self.out.push_str(&escape(&data_url));
                self.embedded
                    .insert(url_path.to_owned(), Some(start..self.out.len()));
            }
        }
        self.out.push_str(&escape(fragment));
        true
    }
}

/// `value` escaped as an attribute's value in `"`, as the page's serializer escapes one, in one
/// pass, and borrowed when it holds nothing to escape, as a `data:` URL never does: its base64 is
/// never copied here.
fn escape(value: &str) -> Cow<'_, str> {
    let escapes = |c: char| matches!(c, '&' | '"' | '\u{a0}' | '<' | '>');
    let Some(first) = value.find(escapes) else {
        return Cow::Borrowed(value);
    };
    let mut escaped = String::with_capacity(value.len() + 16);
    escaped.push_str(&value[..first]);
    for c in value[first..].chars() {
        match c {
            '&' => escaped.push_str("&amp;"),
            '"' => escaped.push_str("&quot;"),
            '\u{a0}' => escaped.push_str("&nbsp;"),
            '<' => escaped.push_str("&lt;"),
            '>' => escaped.push_str("&gt;"),
            c => escaped.push(c),
        }
    }
    Cow::Owned(escaped)
}

/// The local image a path of the image scheme's URLs names as a `data:` URL with its media type,
/// or None for anything the scheme answers Not Found: what isn't a readable local image, an image
/// on a network share, or one larger than the scheme serves, which the view doesn't show either.
/// The cap guards Export as it guards the scheme: the URL is a third larger than the file, and the
/// export holds it beside the file's other text.
pub(super) fn data_url(url_path: &str) -> Option<String> {
    data_url_within(url_path, LARGEST_IMAGE)
}

/// [`data_url`] with the largest image passed in, so a test needs no large file.
fn data_url_within(url_path: &str, largest: u64) -> Option<String> {
    let image = read_local_image(url_path, largest)?;
    let prefix = ["data:", image.media_type, ";base64,"];
    // Sized once, so the URL, which can be hundreds of MB, is never grown by copying it.
    let length = prefix.iter().map(|part| part.len()).sum::<usize>()
        + base64::encoded_len(image.bytes.len(), true)?;
    let mut url = String::with_capacity(length);
    for part in prefix {
        url.push_str(part);
    }
    STANDARD.encode_string(&image.bytes, &mut url);
    Some(url)
}

/// A sample of the file the page sends `export_document`, its images marked, which the page's
/// tests check the one it sends against (`app/src/contract.rs`): a local image's `src`, and a
/// `srcset` of a local and a remote image.
#[cfg(test)]
pub(super) fn contract_sample() -> ExportedFile {
    // A new attribute stops the build here: give it a sample below, then name it here.
    let _sampled = |attribute: ImageAttribute| match attribute {
        ImageAttribute::Src | ImageAttribute::Srcset => {}
    };
    let marker = "data-image-0b1e3f6c-0000-4000-8000-100000000000";
    ExportedFile {
        html: format!(
            r#"<p><img alt="Logo" {marker}="0"></p><picture><source media="(prefers-color-scheme: dark)" {marker}="1"><img alt="Dark logo"></picture>"#
        ),
        marker: marker.to_owned(),
        images: vec![
            MarkedImage {
                attribute: ImageAttribute::Src,
                value: "http://image.localhost/C:/docs/logo.png?modified=1700000000000000100"
                    .to_owned(),
            },
            MarkedImage {
                attribute: ImageAttribute::Srcset,
                value:
                    "http://image.localhost/C:/docs/dark.png 1x, https://example.com/dark@2x.png 2x"
                        .to_owned(),
            },
        ],
    }
}

#[cfg(test)]
pub(super) mod tests {
    use std::cell::Cell;
    use std::fs;
    use std::path::{Path, PathBuf};

    use super::*;

    /// The smallest PNG there is, as bytes, for an image that must embed.
    pub(in crate::export) const DOT_PNG: &[u8] = &[
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44,
        0x52,
    ];

    /// The marker these tests' files carry, as the page names one.
    const MARKER: &str = "data-image-6f1c2a7e-5b3d-4e8f-9a0b-c1d2e3f4a5b6";

    /// A folder of the test's own, empty, which the test removes at its end.
    pub(in crate::export) struct Folder(pub(in crate::export) PathBuf);

    impl Folder {
        pub(in crate::export) fn new(test: &str) -> Self {
            let folder = std::env::temp_dir()
                .join(format!("downlight-export-{}-{test}", std::process::id()));
            let _ = fs::remove_dir_all(&folder);
            fs::create_dir_all(&folder).unwrap();
            Self(folder)
        }

        pub(in crate::export) fn join(&self, name: &str) -> PathBuf {
            self.0.join(name)
        }
    }

    impl Drop for Folder {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    /// The image scheme's URL for the file at `path`, as rendering writes it, with what rendering
    /// adds after the path.
    pub(in crate::export) fn image_url(path: &Path, after: &str) -> String {
        let url_path = tauri::Url::from_file_path(path).unwrap().path().to_owned();
        format!("{}{url_path}{after}", image::origin())
    }

    pub(in crate::export) fn data_url_of(media_type: &str, bytes: &[u8]) -> String {
        format!("data:{media_type};base64,{}", STANDARD.encode(bytes))
    }

    /// The marker of the image at `index`, as the page puts it in place of the image's attribute.
    pub(in crate::export) fn slot(index: usize) -> String {
        format!(r#" {MARKER}="{index}""#)
    }

    pub(in crate::export) fn src(value: &str) -> MarkedImage {
        MarkedImage {
            attribute: ImageAttribute::Src,
            value: value.to_owned(),
        }
    }

    fn srcset(value: &str) -> MarkedImage {
        MarkedImage {
            attribute: ImageAttribute::Srcset,
            value: value.to_owned(),
        }
    }

    /// The file the page sends, `html` with `images` marked in it by [`slot`].
    pub(in crate::export) fn marked(html: &str, images: Vec<MarkedImage>) -> ExportedFile {
        ExportedFile {
            html: html.to_owned(),
            marker: MARKER.to_owned(),
            images,
        }
    }

    /// `html` with `images` embedded as Export embeds them, reading their files.
    fn embedded(html: &str, images: Vec<MarkedImage>) -> String {
        embed_images(&marked(html, images), data_url).unwrap()
    }

    /// `html` with `images` embedded, `embed` counting how often it is asked and answering a
    /// `data:` URL for the URL path `/a.png` only.
    fn embedded_counting(html: &str, images: Vec<MarkedImage>, reads: &Cell<usize>) -> String {
        embed_images(&marked(html, images), |url_path| {
            reads.set(reads.get() + 1);
            (url_path == "/a.png").then(|| "data:image/png;base64,AA==".to_owned())
        })
        .unwrap()
    }

    #[test]
    fn local_image_becomes_a_data_url_with_its_media_type() {
        let folder = Folder::new("src");
        let logo = folder.join("the logo.png");
        fs::write(&logo, DOT_PNG).unwrap();
        let html = embedded(
            &format!(r#"<p><img alt="Logo"{}></p>"#, slot(0)),
            vec![src(&image_url(&logo, "?modified=1700000000000000100"))],
        );
        assert_eq!(
            html,
            format!(
                r#"<p><img alt="Logo" src="{}"></p>"#,
                data_url_of("image/png", DOT_PNG)
            )
        );
    }

    #[test]
    fn local_image_keeps_the_fragment_that_shows_it_in_one_theme_only() {
        let folder = Folder::new("fragment");
        let logo = folder.join("dark.svg");
        fs::write(&logo, "<svg/>").unwrap();
        let html = embedded(
            &format!(r#"<img alt="Logo"{}>"#, slot(0)),
            vec![src(&image_url(&logo, "?modified=1#gh-dark-mode-only"))],
        );
        assert_eq!(
            html,
            format!(
                r#"<img alt="Logo" src="{}#gh-dark-mode-only">"#,
                data_url_of("image/svg+xml", b"<svg/>")
            )
        );
    }

    #[test]
    fn image_named_twice_is_embedded_in_both_places() {
        let folder = Folder::new("twice");
        let logo = folder.join("logo.png");
        fs::write(&logo, DOT_PNG).unwrap();
        let light = image_url(&logo, "?modified=1");
        let dark = image_url(&logo, "?modified=1#gh-dark-mode-only");
        let html = embedded(
            &format!(
                r#"<img alt="One"{}><source{}><img alt="Two"{}>"#,
                slot(0),
                slot(1),
                slot(2)
            ),
            vec![src(&light), srcset(&format!("{light} 2x")), src(&dark)],
        );
        let png = data_url_of("image/png", DOT_PNG);
        assert_eq!(
            html,
            format!(
                r#"<img alt="One" src="{png}"><source srcset="{png} 2x"><img alt="Two" src="{png}#gh-dark-mode-only">"#
            )
        );
    }

    // A large image's file is read and encoded once, however often the document names it.
    #[test]
    fn image_named_twice_is_read_once() {
        let origin = image::origin();
        let reads = Cell::new(0);
        let html = embedded_counting(
            &format!(
                "<img{}><img{}><img{}><img{}>",
                slot(0),
                slot(1),
                slot(2),
                slot(3)
            ),
            vec![
                src(&format!("{origin}/a.png")),
                src(&format!("{origin}/a.png?modified=2")),
                src(&format!("{origin}/gone.png")),
                src(&format!("{origin}/gone.png")),
            ],
            &reads,
        );
        assert_eq!(
            html,
            r#"<img src="data:image/png;base64,AA=="><img src="data:image/png;base64,AA=="><img><img>"#
        );
        assert_eq!(reads.get(), 2);
    }

    #[test]
    fn image_named_twice_in_one_srcset_is_read_once() {
        let origin = image::origin();
        let reads = Cell::new(0);
        let html = embedded_counting(
            &format!("<source{}>", slot(0)),
            vec![srcset(&format!(
                "{origin}/a.png 1x, {origin}/a.png?modified=2 2x"
            ))],
            &reads,
        );
        assert_eq!(
            html,
            r#"<source srcset="data:image/png;base64,AA== 1x, data:image/png;base64,AA== 2x">"#
        );
        assert_eq!(reads.get(), 1);
    }

    #[test]
    fn image_larger_than_the_image_scheme_serves_loses_its_src() {
        let folder = Folder::new("too-large");
        let within = folder.join("within.png");
        fs::write(&within, vec![0; 1024]).unwrap();
        let over = folder.join("over.png");
        fs::write(&over, vec![0; 1025]).unwrap();
        let html = embed_images(
            &marked(
                &format!(
                    r#"<img alt="Within"{}><img alt="Over"{}>"#,
                    slot(0),
                    slot(1)
                ),
                vec![src(&image_url(&within, "")), src(&image_url(&over, ""))],
            ),
            |url_path| data_url_within(url_path, 1024),
        )
        .unwrap();
        assert_eq!(
            html,
            format!(
                r#"<img alt="Within" src="{}"><img alt="Over">"#,
                data_url_of("image/png", &[0; 1024])
            )
        );
    }

    #[test]
    fn images_whose_values_hold_what_an_attribute_escapes_are_written_escaped() {
        let folder = Folder::new("escaped");
        let logo = folder.join("R&D logo.png");
        fs::write(&logo, DOT_PNG).unwrap();
        // The page sends the values as the view's elements have them, unescaped.
        let html = embedded(
            &format!(r#"<img alt="R&amp;D"{}><source{}>"#, slot(0), slot(1)),
            vec![
                src(&image_url(&logo, "?modified=1")),
                srcset(r#"https://example.com/a.webp?x=1&y="2" 1x"#),
            ],
        );
        assert_eq!(
            html,
            format!(
                r#"<img alt="R&amp;D" src="{}"><source srcset="https://example.com/a.webp?x=1&amp;y=&quot;2&quot; 1x">"#,
                data_url_of("image/png", DOT_PNG)
            )
        );
    }

    #[test]
    fn local_images_in_srcset_become_data_urls_and_keep_their_descriptors() {
        let folder = Folder::new("srcset");
        let dark = folder.join("dark.webp");
        fs::write(&dark, b"dark").unwrap();
        let missing = folder.join("missing.webp");
        let html = embedded(
            &format!(
                r#"<picture><source media="(prefers-color-scheme: dark)"{}><img alt="Logo"></picture>"#,
                slot(0)
            ),
            vec![srcset(&format!(
                "{} 2x, https://example.com/a.webp 1x, {} 3x",
                image_url(&dark, "?modified=1"),
                image_url(&missing, "")
            ))],
        );
        assert_eq!(
            html,
            format!(
                r#"<picture><source media="(prefers-color-scheme: dark)" srcset="{} 2x, https://example.com/a.webp 1x"><img alt="Logo"></picture>"#,
                data_url_of("image/webp", b"dark")
            )
        );
    }

    #[test]
    fn source_whose_images_are_all_missing_loses_its_srcset() {
        let folder = Folder::new("srcset-missing");
        let html = embedded(
            &format!(r#"<source{} type="image/png">"#, slot(0)),
            vec![srcset(&image_url(&folder.join("missing.png"), " 2x"))],
        );
        assert_eq!(html, r#"<source type="image/png">"#);
    }

    #[test]
    fn missing_image_loses_its_src_and_keeps_its_alt() {
        let folder = Folder::new("missing");
        let html = embedded(
            &format!(r#"<p>A <img alt="Gone"{}> lamp</p>"#, slot(0)),
            vec![src(&image_url(&folder.join("gone.png"), ""))],
        );
        assert_eq!(html, r#"<p>A <img alt="Gone"> lamp</p>"#);
    }

    #[test]
    fn image_that_is_not_an_image_file_loses_its_src() {
        let folder = Folder::new("not-an-image");
        let notes = folder.join("notes.md");
        fs::write(&notes, "# Notes").unwrap();
        let html = embedded(
            &format!(r#"<img alt="Notes"{}>"#, slot(0)),
            vec![src(&image_url(&notes, ""))],
        );
        assert_eq!(html, r#"<img alt="Notes">"#);
    }

    // Rendering never writes a share's image as one of the scheme's addresses, but what the page
    // sends is checked again, as the image scheme checks each request; the core's own tests show
    // its check never touches the share. A share's path is Windows'.
    #[cfg(windows)]
    #[test]
    fn image_on_a_network_share_does_not_load_and_loses_its_src() {
        let origin = image::origin();
        let html = embedded(
            &format!(r#"<img alt="Shared"{}><source{}>"#, slot(0), slot(1)),
            vec![
                src(&format!("{origin}//server/share/logo.png")),
                srcset(&format!("{origin}/%5C%5Cserver%5Cshare%5Clogo.png 2x")),
            ],
        );
        assert_eq!(html, r#"<img alt="Shared"><source>"#);
    }

    #[test]
    fn remote_and_embedded_images_keep_their_addresses() {
        let html = embedded(
            &format!(r#"<img alt="Sun"{}><img alt="Dot"{}>"#, slot(0), slot(1)),
            vec![
                src("https://example.com/sun.png?a=1&b=2"),
                src("data:image/png;base64,iVBORw0KGgo="),
            ],
        );
        assert_eq!(
            html,
            r#"<img alt="Sun" src="https://example.com/sun.png?a=1&amp;b=2"><img alt="Dot" src="data:image/png;base64,iVBORw0KGgo=">"#
        );
    }

    #[test]
    fn image_address_and_marker_written_in_the_text_stay_text() {
        let folder = Folder::new("text");
        let logo = folder.join("logo.png");
        fs::write(&logo, DOT_PNG).unwrap();
        let src_text = image_url(&logo, "");
        // As the page writes a code block that shows an image's tag: a `"` in text isn't escaped.
        // The token of another export is all a document could know.
        let html = format!(
            r#"<pre><code>&lt;img src="{src_text}" data-image-0="0"&gt;</code></pre><img alt="Logo"{}>"#,
            slot(0)
        );
        assert_eq!(
            embedded(&html, vec![src("https://example.com/logo.png")]),
            format!(
                r#"<pre><code>&lt;img src="{src_text}" data-image-0="0"&gt;</code></pre><img alt="Logo" src="https://example.com/logo.png">"#
            )
        );
    }

    #[test]
    fn links_stay_as_the_document_wrote_them() {
        let html = r##"<a href="docs/guide.md#install">Guide</a> <a href="#install">Install</a>"##;
        assert_eq!(embedded(html, Vec::new()), html);
    }

    // A marker the page left out, or one more than it listed, would be written as it is, or an
    // image left without its address: the export fails rather than guess.
    #[test]
    fn file_whose_markers_are_not_those_of_its_images_is_marked_wrongly() {
        let one = || vec![src("https://example.com/sun.png")];
        let two = || {
            vec![
                src("https://example.com/sun.png"),
                src("https://example.com/moon.png"),
            ]
        };
        for (html, images, marker) in [
            (String::from("<img>"), one(), MARKER),
            (format!("<img{}><img{}>", slot(0), slot(1)), one(), MARKER),
            (format!("<img{}><img{}>", slot(1), slot(0)), two(), MARKER),
            (format!("<img{}>", slot(0)), one(), "data-image-"),
            (format!("<img{}>", slot(0)), one(), "src"),
            (format!("<img{}>", slot(0)), one(), "data-image-a\"b"),
        ] {
            let file = ExportedFile {
                html: html.clone(),
                marker: marker.to_owned(),
                images,
            };
            assert!(
                matches!(
                    embed_images(&file, data_url),
                    Err(ExportError::MarkedWrongly)
                ),
                "{marker}: {html}"
            );
        }
    }

    // The sample names the image scheme's origin on Windows.
    #[cfg(windows)]
    #[test]
    fn contract_sample_embeds_its_local_images_and_keeps_its_remote_one() {
        let html = embed_images(&contract_sample(), |url_path| {
            let name = url_path.strip_prefix("/C:/docs/")?.trim_end_matches(".png");
            Some(format!("data:image/png;base64,{name}"))
        })
        .unwrap();
        assert_eq!(
            html,
            r#"<p><img alt="Logo" src="data:image/png;base64,logo"></p><picture><source media="(prefers-color-scheme: dark)" srcset="data:image/png;base64,dark 1x, https://example.com/dark@2x.png 2x"><img alt="Dark logo"></picture>"#
        );
    }
}
