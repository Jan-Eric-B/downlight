//! Writing a file whole or not at all, for the files Downlight writes over: the settings file
//! (ticket 15) and Export's (export-html ticket 01). A write that fails halfway, as on a full disk,
//! never leaves a part of a file in place of the one that was there.

use std::ffi::OsString;
use std::fs::File;
use std::io::{self, Write as _};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

/// Writes `contents` to `file` whole or not at all: into a temporary file beside it, which then
/// takes its place (on Windows, `rename` replaces a file that is there). A write that fails leaves
/// the file that was there as it was, and the temporary file is removed. The folder must be there.
pub fn write(file: &Path, contents: &[u8]) -> io::Result<()> {
    let temporary = temporary_beside(file)
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "it names no file"))?;
    let written = File::create(&temporary)
        .and_then(|mut written| {
            written.write_all(contents)?;
            // On the disk before the rename, so a crash or power cut after it never leaves the
            // file renamed but empty.
            written.sync_all()
        })
        // The handle is closed here, before the rename, which Windows refuses while it is open.
        .and_then(|()| std::fs::rename(&temporary, file));
    if written.is_err() {
        // One that can't be removed stays, and the caller is told the write failed.
        let _ = std::fs::remove_file(&temporary);
    }
    written
}

/// The temporary file `write` writes `file` to: in its folder, so the rename stays on one volume,
/// and named `.<name>.<process id>-<write>.tmp`, which is never `file`'s own name, being longer,
/// nor another write's at the same time, from another Downlight or another window. The dot hides
/// it on the systems whose file managers hide such names; Windows' shows it.
fn temporary_beside(file: &Path) -> Option<PathBuf> {
    static WRITES: AtomicU64 = AtomicU64::new(0);
    let name = file.file_name()?;
    let write = WRITES.fetch_add(1, Ordering::Relaxed);
    let mut temporary = OsString::from(".");
    temporary.push(name);
    temporary.push(format!(".{}-{write}.tmp", std::process::id()));
    Some(file.with_file_name(temporary))
}

#[cfg(test)]
mod tests {
    use std::fs;

    use super::*;

    /// A folder of the test's own, empty, which the test removes at its end.
    struct Folder(PathBuf);

    impl Folder {
        fn new(test: &str) -> Self {
            let folder = std::env::temp_dir().join(format!(
                "downlight-whole-file-{}-{test}",
                std::process::id()
            ));
            let _ = fs::remove_dir_all(&folder);
            fs::create_dir_all(&folder).unwrap();
            Self(folder)
        }

        /// The names of the files in the folder, sorted.
        fn names(&self) -> Vec<String> {
            let mut names: Vec<_> = fs::read_dir(&self.0)
                .unwrap()
                .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
                .collect();
            names.sort();
            names
        }
    }

    impl Drop for Folder {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn write_replaces_the_file_that_was_there_and_leaves_no_temporary_file() {
        let folder = Folder::new("replaced");
        let file = folder.0.join("a.html");
        fs::write(&file, "an older file, longer than the new one").unwrap();
        write(&file, b"<p>A</p>").unwrap();
        assert_eq!(fs::read_to_string(&file).unwrap(), "<p>A</p>");
        assert_eq!(folder.names(), ["a.html"]);
    }

    // Held open by a program that lets others read and write it but not delete it, the file can be
    // written to but not replaced, so the write fails only once it is whole, at the rename: a
    // write into the file itself would have emptied it first. Windows' sharing modes.
    #[cfg(windows)]
    #[test]
    fn write_that_fails_leaves_the_file_that_was_there_and_no_temporary_file() {
        use std::os::windows::fs::OpenOptionsExt as _;

        const FILE_SHARE_READ: u32 = 0x1;
        const FILE_SHARE_WRITE: u32 = 0x2;
        let folder = Folder::new("failed");
        let file = folder.0.join("a.html");
        fs::write(&file, "an older file").unwrap();
        let held = fs::OpenOptions::new()
            .read(true)
            .share_mode(FILE_SHARE_READ | FILE_SHARE_WRITE)
            .open(&file)
            .unwrap();
        let failed = write(&file, b"<p>A</p>");
        drop(held);
        assert!(failed.is_err(), "{failed:?}");
        assert_eq!(fs::read_to_string(&file).unwrap(), "an older file");
        assert_eq!(folder.names(), ["a.html"]);
    }

    #[test]
    fn temporary_file_is_beside_the_written_one_and_never_named_as_it() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR"));
        for name in ["a.html", ".a.html.1-0.tmp"] {
            let temporary = temporary_beside(&folder.join(name)).unwrap();
            assert_eq!(temporary.parent(), Some(folder), "{name}");
            let temporary_name = temporary.file_name().unwrap().to_string_lossy();
            assert!(temporary_name.ends_with(".tmp"), "{temporary_name}");
            assert_ne!(temporary_name, name);
        }
        // Two windows writing one file at once.
        let file = folder.join("a.html");
        assert_ne!(temporary_beside(&file), temporary_beside(&file));
    }
}
