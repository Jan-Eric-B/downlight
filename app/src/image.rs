//! The image scheme, Downlight's own: the page loads a document's local images through it, never
//! from the file system directly. Rendering writes the images' URLs (the core's `ImageSources`);
//! the scheme serves the files they name.

use std::borrow::Cow;
use std::fs::File;
use std::io::{self, Read};
use std::path::Path;

use tauri::http::header::{
    CONTENT_SECURITY_POLICY, CONTENT_TYPE, HeaderValue, X_CONTENT_TYPE_OPTIONS,
};
use tauri::http::{Request, Response, StatusCode};
use tauri::{Runtime, UriSchemeContext, UriSchemeResponder};

use crate::disk::Disk;
use crate::platform;

/// The scheme's name, which the page sees as `http://image.localhost` on Windows.
pub const SCHEME: &str = "image";

/// Where the page loads local images from, the origin of the image scheme's URLs.
pub fn origin() -> String {
    platform::custom_scheme_origin(SCHEME)
}

/// An image is only ever shown in an `<img>`, where none of this applies. Should one be opened
/// on its own, an SVG would be a page: this keeps it from running scripts or loading anything.
const IMAGE_POLICY: &str = "default-src 'none'; style-src 'unsafe-inline'; sandbox";

/// Answers the page's request for a local image. The file is read on a blocking thread, off the
/// main thread, so a large image never holds up the windows.
pub fn serve<R: Runtime>(
    _: UriSchemeContext<'_, R>,
    request: Request<Vec<u8>>,
    responder: UriSchemeResponder,
) {
    let url_path = request.uri().path().to_owned();
    tauri::async_runtime::spawn_blocking(move || responder.respond(response_to(&url_path)));
}

/// The largest local image file the image scheme serves, in bytes: well past any real image, so
/// only a pathological file is skipped (ticket 31). A failed allocation aborts the process and
/// closes every window (ADR 0001), and a downloaded archive can carry a zero-filled `x.png` of
/// many GB that compresses to almost nothing. Export embeds no larger one either.
pub(crate) const LARGEST_IMAGE: u64 = 256 * 1024 * 1024;

/// The image a path names, or Not Found for anything that isn't a readable local image: a
/// missing image shows as missing in the page, as it does in a browser.
fn response_to(url_path: &str) -> Response<Cow<'static, [u8]>> {
    response_within(url_path, LARGEST_IMAGE)
}

/// [`response_to`] with the largest image passed in, so a test needs no large file. A larger one
/// is Not Found too, and shows as missing.
fn response_within(url_path: &str, largest: u64) -> Response<Cow<'static, [u8]>> {
    let Some(image) = read_local_image(url_path, largest) else {
        let mut response = Response::new(Cow::Borrowed(&[][..]));
        *response.status_mut() = StatusCode::NOT_FOUND;
        return response;
    };
    let mut response = Response::new(Cow::Owned(image.bytes));
    let headers = response.headers_mut();
    headers.insert(CONTENT_TYPE, HeaderValue::from_static(image.media_type));
    headers.insert(
        CONTENT_SECURITY_POLICY,
        HeaderValue::from_static(IMAGE_POLICY),
    );
    headers.insert(X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
    response
}

/// A local image's file as read: its media type and its bytes.
pub(crate) struct ImageFile {
    pub(crate) media_type: &'static str,
    pub(crate) bytes: Vec<u8>,
}

/// The local image a path of the image scheme's URLs names, read whole, or None for anything that
/// isn't a readable local image no larger than `largest` bytes: for the scheme, and for Export,
/// which embeds what the scheme would serve (export-html ticket 01).
pub(crate) fn read_local_image(url_path: &str, largest: u64) -> Option<ImageFile> {
    let image = downlight_core::local_image(url_path, &Disk)?;
    // The read follows links, after the check looked at them (ticket 20). A link swapped in
    // between gets past the check, but swapping it needs someone on this computer who can already
    // write next to the document, so the gap is accepted.
    let bytes = read_no_larger_than(image.path(), largest).ok()?;
    Some(ImageFile {
        media_type: image.media_type(),
        bytes,
    })
}

/// Reads the file at `path` whole if it is no larger than `largest` bytes, and otherwise fails
/// with [`io::ErrorKind::FileTooLarge`] having read no more of it than that. A failed allocation
/// aborts the process, which closes every window (ADR 0001), so a file of many GB must never be
/// read whole: a downloaded archive can carry one that compresses to almost nothing.
fn read_no_larger_than(path: &Path, largest: u64) -> io::Result<Vec<u8>> {
    let file = File::open(path)?;
    let size = file.metadata()?.len();
    if size > largest {
        return Err(io::ErrorKind::FileTooLarge.into());
    }
    read_up_to(file, size, largest)
}

/// Reads `reader` to its end, if that comes within `largest` bytes. The file's `size` said it
/// would, but a file can grow while it is read, or be a device that never ends, so the read stops
/// one byte past `largest` whatever the size said.
fn read_up_to(reader: impl Read, size: u64, largest: u64) -> io::Result<Vec<u8>> {
    let mut bytes = Vec::with_capacity(usize::try_from(size).unwrap_or(0));
    reader
        .take(largest.saturating_add(1))
        .read_to_end(&mut bytes)?;
    if u64::try_from(bytes.len()).unwrap_or(u64::MAX) > largest {
        return Err(io::ErrorKind::FileTooLarge.into());
    }
    Ok(bytes)
}

#[cfg(test)]
mod largest_image_tests {
    use super::*;

    /// Writes a PNG of `size` bytes and asks the image scheme for it with `largest` bytes as the
    /// largest image it serves, giving the response's status and how many bytes it carried.
    fn serve_sized(test: &str, size: usize, largest: u64) -> (StatusCode, usize) {
        let folder =
            std::env::temp_dir().join(format!("downlight-image-{}-{test}", std::process::id()));
        let _ = std::fs::remove_dir_all(&folder);
        std::fs::create_dir_all(&folder).unwrap();
        let image = folder.join("logo.png");
        std::fs::write(&image, vec![0; size]).unwrap();
        let response = response_within(&url_path(&image), largest);
        std::fs::remove_dir_all(&folder).unwrap();
        (response.status(), response.body().len())
    }

    /// The image scheme's URL path for `path`, as rendering writes it.
    fn url_path(path: &Path) -> String {
        tauri::Url::from_file_path(path).unwrap().path().to_owned()
    }

    #[test]
    fn image_as_large_as_the_largest_served_is_served() {
        assert_eq!(serve_sized("within", 1024, 1024), (StatusCode::OK, 1024));
    }

    #[test]
    fn image_larger_than_the_largest_served_is_not_served() {
        assert_eq!(serve_sized("over", 1025, 1024), (StatusCode::NOT_FOUND, 0));
    }

    #[test]
    fn read_of_a_file_that_never_ends_stops_past_the_largest_size() {
        let read = read_up_to(io::repeat(b'#'), 0, 1024);
        assert_eq!(
            read.map_err(|error| error.kind()),
            Err(io::ErrorKind::FileTooLarge)
        );
    }
}

// The policy names the origin WebView2 gives the scheme, which is Windows'.
#[cfg(all(test, windows))]
mod tests {
    use super::*;

    #[test]
    fn content_security_policy_lets_the_page_load_images_from_the_image_scheme() {
        let config: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        let img_src = config["app"]["security"]["csp"]["img-src"]
            .as_str()
            .unwrap();
        assert!(
            img_src
                .split_ascii_whitespace()
                .any(|source| source == origin()),
            "{img_src}"
        );
    }
}
