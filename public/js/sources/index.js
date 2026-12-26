// To add a source, implement { id, name, search, chapters, content } and list it here.
import mangadex from './mangadex.js';
import gutenberg from './gutenberg.js';
import local from './local.js';

export const sources = { mangadex, gutenberg, local };
