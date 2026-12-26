# Contributing

All kinds of help are welcome: code, translations, bug reports and ideas. You can write in English or Arabic.

## Set up
You need Node.js 18 or newer. There is nothing to install.

```bash
npm start   # http://localhost:3000
npm test
```

## Where things are
| Path | What it holds |
|---|---|
| `public/js/app.js` | Pages and navigation |
| `public/js/reader.js` | The reader |
| `public/js/sources/` | One file per content source |
| `server.js` | Local server and proxy |
| `android/` | Android wrapper |
| `test/` | Tests |

## Send a change
1. Pick an item from [ROADMAP.md](ROADMAP.md) or open an issue, so nobody duplicates work.
2. Fork and create a branch.
3. Keep it dependency-free and run `npm test`.
4. Open a pull request describing what changed and how you checked it.

New sources must be licensed, public-domain, or otherwise allowed to share their content.
