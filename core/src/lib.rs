//! Downlight's core: decoding and rendering documents, resolving their links and copying their
//! Markdown. It has no Tauri dependency and knows nothing about windows, so the app calls it and
//! its tests run without a webview.

#![forbid(unsafe_code)]

mod copy;
mod counts;
mod decode;
mod file_url;
mod files;
mod format;
mod highlight;
mod image;
mod lines;
mod links;
mod render;
mod sanitize;

pub use copy::{CopyError, Piece, markdown_of};
pub use counts::Counts;
pub use files::{FileSystem, PathKind};
pub use format::{MARKDOWN_EXTENSIONS, TEXT_CHECK_LENGTH, is_markdown, is_text};
pub use image::{
    ImageSources, LocalImage, RemoteImages, image_scheme_path, local_image, srcset_candidates,
};
pub use links::{LinkAction, LinkError, resolve_link};
pub use render::{Leave, RenderError, RenderedDocument, render};
