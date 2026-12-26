# Waraq 📖

An application for reading manga, manhwa and novels from other sources inside the application.

A smooth, open-source reader for manga, manhwa, novels, web novels and light novels.
It runs in the browser, installs on your phone like an app, and counts the time you spend reading.

**[Download the latest APK](https://github.com/HemnX251/waraq/releases/latest)** (available after the first release) · [Contribute](CONTRIBUTING.md) · [Roadmap](ROADMAP.md)

<div dir="rtl">

**ورق** قارئ مفتوح المصدر للمانجا والمانهوا والروايات، يحسب الوقت الذي تقضيه في القراءة، دون حساب ودون تتبع. المساهمات مرحب بها، ويمكنك فتح مشكلة أو اقتراح بالعربية.

</div>

## Features
- **Manga and manhwa:** webtoon scroll, right-to-left and left-to-right paged modes
- **Novels:** font size, dark / sepia / light themes, Arabic (right-to-left) text
- **Reading time:** per title, today, last 7 days and all time
- **Library:** saved titles, continue reading, read-chapter marks
- **Your files:** import EPUB and CBZ; they stay on your device
- No dependencies, no build step, no account, no tracking

## Run it
Needs Node.js 18 or newer.

```bash
npm start      # then open http://localhost:3000
npm test
```

To open it from your phone on the same Wi-Fi: `HOST=0.0.0.0 npm start`, then visit
`http://<computer-ip>:3000`. Only do this on a network you trust. Installing as an app
and offline mode need HTTPS (or localhost).

## Android app
Every push to GitHub builds an APK (Actions tab → Build APK → download **waraq-apk**). Android 7 or newer,
with an up-to-date Android System WebView. No computer or server is needed to use it.

Without a signing key you get a debug APK, fine for testing but each build has a different key,
so uninstall (which erases your data) before installing a newer one. For releases, create a key once:

```bash
keytool -genkeypair -keystore waraq.jks -alias waraq -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 waraq.jks   # on macOS: base64 -i waraq.jks
```
Add repository secrets `KEYSTORE_BASE64` (that output) and `KEYSTORE_PASSWORD`.
Keep the key private and backed up; never commit it.

## Sources
| Source | Content |
|---|---|
| [MangaDex](https://mangadex.org) | Manga and manhwa, many languages. Community translations; groups are credited per chapter |
| [Project Gutenberg](https://www.gutenberg.org) via [Gutendex](https://gutendex.com) | Public-domain novels (rights vary by country) |
| My files | Your EPUB / CBZ: light novels, web novels, comics |

Follow each service's terms. This project does not include scrapers for unlicensed sites.

## Add a source
Create `public/js/sources/yours.js`, then register it in `sources/index.js`
(and add it to the list in `app.js` and `sw.js`, plus its host in `server.js`).

```js
export default {
  id: 'yours', name: 'Your source',
  async search(query) {},              // [{ source, id, title, description, cover }]
  async chapters(titleId) {},          // [{ id, name, note }]
  async content(titleId, chapterId) {} // { type: 'images', pages } or { type: 'text', paragraphs }
};
```
Please only submit sources that have permission to share their content.

## How time is counted
The timer runs only in the reader, while the screen is visible and you have touched,
scrolled or typed within the last 3 minutes.

## Limits
- Data lives in one browser; there is no sync or backup yet
- MangaDex and Gutenberg need an internet connection
- DRM-protected EPUBs and CBR files are not supported
- Designed for personal use; do not expose the server publicly as is

## License
[MIT](LICENSE)
