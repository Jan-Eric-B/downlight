# Security policy

## Supported versions

Only the latest release gets security fixes.

## Reporting a vulnerability

Report a vulnerability privately through GitHub: on the repository's **Security** tab, choose **Report a vulnerability**. Please don't open a public issue for it.

Include what a document or action has to contain to trigger it, what happens, and the Downlight and Windows versions. You'll get an answer within a week, and a fix is released before the report is made public.

## What counts

Downlight opens documents from anywhere, so everything in a document is untrusted. These are vulnerabilities:

- a document running script, or its HTML getting past Downlight's sanitizing
- a link starting a program, or opening a file or folder, without the reader following it
- a document making a network request while remote images are off, or loading an image from a network share
- a document reading a file it doesn't link to, or writing any file
