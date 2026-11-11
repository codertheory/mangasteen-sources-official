/// <reference path="../mangadex/host-globals.d.ts" />

/**
 * @name Internet Archive: Public-Domain Comics (DRAFT)
 * @version 0.1.0
 * @lang en
 * @iconUrl https://archive.org/images/glogo.png
 *
 * DRAFT: the allowlist below has not been verified. Do not ship until Lucas has checked every
 * entry in allowlist.json (public-domain basis, content, and Internet Archive's terms).
 *
 * A FIXED ALLOWLIST of Golden Age US comics hosted by the Internet Archive. This source never
 * searches archive.org: every identifier it can ever request is listed in ALLOWLIST (mirrored,
 * with the public-domain basis for each entry, in allowlist.json; `npm test` checks both agree).
 * Anything not on the list is refused, even if a URL for it is passed in.
 *
 * Data: Internet Archive IIIF manifests (https://iiif.archive.org/iiif/3/<identifier>/manifest.json)
 * for page images. Series and issue metadata are static (the allowlist), so listings, details and
 * chapter lists make no network requests. Automated-access rules followed
 * (https://archive.org/developers/bots.html): descriptive User-Agent, low request rate, no bulk
 * crawling, respect for 429 (the host rate limit is set in extension.json).
 *
 * Model: one series per comic title (e.g. "Atomic War!"), one chapter per issue.
 */

const ARCHIVE = 'https://archive.org';
const IIIF = 'https://iiif.archive.org/iiif/3';
const PAGE_WIDTH = 1200;
const HEADERS = {
    'User-Agent': 'MangaSteen/1.0 (https://mangasteen.codertheory.dev; support@codertheory.dev)',
    'Accept': 'application/json',
};

/**
 * @typedef {{ id: string, series: string, title: string, issue: number | null, date: string, genres: string[] }} Entry
 */

/**
 * The allowlist. Keep identical to allowlist.json.
 * @type {Entry[]}
 */
const ALLOWLIST = [
    { id: "AtomicAttack05195301Ctc", series: "Atomic War!", title: "Atomic War! #1", issue: 1, date: "1952-11", genres: ["Golden Age", "Sci-Fi", "War"] },
    { id: "AtomicWar002195212", series: "Atomic War!", title: "Atomic War! #2", issue: 2, date: "1952-12", genres: ["Golden Age", "Sci-Fi", "War"] },
    { id: "AtomicWar003195302", series: "Atomic War!", title: "Atomic War! #3", issue: 3, date: "1953-02", genres: ["Golden Age", "Sci-Fi", "War"] },
    { id: "AtomicWar004195304", series: "Atomic War!", title: "Atomic War! #4", issue: 4, date: "1953-04", genres: ["Golden Age", "Sci-Fi", "War"] },
    { id: "comic-ace-dotty-35", series: "Dotty", title: "Dotty #35", issue: 35, date: "1948", genres: ["Golden Age", "Humor", "Teen"] },
    { id: "comic-ace-dotty-36", series: "Dotty", title: "Dotty #36", issue: 36, date: "1948", genres: ["Golden Age", "Humor", "Teen"] },
    { id: "comic-ace-dotty-37", series: "Dotty", title: "Dotty #37", issue: 37, date: "1948", genres: ["Golden Age", "Humor", "Teen"] },
    { id: "comic-ace-dotty-38", series: "Dotty", title: "Dotty #38", issue: 38, date: "1949", genres: ["Golden Age", "Humor", "Teen"] },
    { id: "comic-ace-dotty-39", series: "Dotty", title: "Dotty #39", issue: 39, date: "1949", genres: ["Golden Age", "Humor", "Teen"] },
    { id: "comic-ace-dotty-40", series: "Dotty", title: "Dotty #40", issue: 40, date: "1949", genres: ["Golden Age", "Humor", "Teen"] },
    { id: "ace-ernie-024", series: "Ernie", title: "Ernie #24", issue: 24, date: "1949", genres: ["Golden Age", "Humor", "Teen"] },
    { id: "ace-ernie-025", series: "Ernie", title: "Ernie #25", issue: 25, date: "1949-03", genres: ["Golden Age", "Humor", "Teen"] },
    { id: "andy-comics-21", series: "Andy Comics", title: "Andy Comics #21", issue: 21, date: "1948-08", genres: ["Golden Age", "Humor"] },
    { id: "four-tenners-01", series: "Four Tenners", title: "Four Tenners #1", issue: 1, date: "1948", genres: ["Golden Age", "Humor"] },
    { id: "sure-fire-comics-01", series: "Sure Fire Comics", title: "Sure Fire Comics #1", issue: 1, date: "1940", genres: ["Golden Age", "Adventure"] },
    { id: "sure-fire-comics-02", series: "Sure Fire Comics", title: "Sure Fire Comics #2", issue: 2, date: "1940", genres: ["Golden Age", "Adventure"] },
    { id: "sure-fire-comics-03", series: "Sure Fire Comics", title: "Sure Fire Comics #3", issue: 3, date: "1940", genres: ["Golden Age", "Adventure"] },
    { id: "science-comics-01", series: "Science Comics", title: "Science Comics #1", issue: 1, date: "1946-01", genres: ["Golden Age", "Sci-Fi"] },
    { id: "vicky-1948-12", series: "Vicky", title: "Vicky, December 1948", issue: null, date: "1948-12", genres: ["Golden Age", "Humor", "Teen"] },
    { id: "vicky-1949-02", series: "Vicky", title: "Vicky, February 1949", issue: null, date: "1949-02", genres: ["Golden Age", "Humor", "Teen"] },
    { id: "daredevilcomics01c2clevgleason1941julytitanfan", series: "Daredevil Comics", title: "Daredevil Comics #1", issue: 1, date: "1941-07", genres: ["Golden Age", "Superhero", "War"] },
];

const DESCRIPTION_SUFFIX =
    '\n\nDigitised by the Internet Archive (archive.org). Golden Age US comic believed to be in the ' +
    'public domain; each title is on a fixed, reviewed list.';

/** @param {string} s */
function slugify(s) {
    return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** @param {string} date `YYYY` or `YYYY-MM` */
function epochMs(date) {
    const m = /^(\d{4})(?:-(\d{2}))?/.exec(date || '');
    if (!m) return '0';
    return Date.UTC(parseInt(m[1], 10), m[2] ? parseInt(m[2], 10) - 1 : 0, 1).toFixed(0);
}

/** @returns {string[]} series titles in allowlist order */
function seriesTitles() {
    /** @type {string[]} */
    const out = [];
    for (const e of ALLOWLIST) if (out.indexOf(e.series) === -1) out.push(e.series);
    return out;
}

/** @param {string} title */
function issuesOf(title) {
    return ALLOWLIST.filter(e => e.series === title);
}

/**
 * @param {string} title
 * @returns {SourceManga}
 */
function toManga(title) {
    const issues = issuesOf(title);
    const first = issues[0];
    const genres = first.genres;
    const newest = issues.map(i => epochMs(i.date)).sort().pop() || '0';
    return {
        title: title,
        url: ARCHIVE + '/details/' + first.id + '?series=' + slugify(title),
        coverUrl: ARCHIVE + '/services/img/' + first.id,
        description: title + ' (' + first.date.slice(0, 4) + '). ' + issues.length + ' issue' +
            (issues.length === 1 ? '' : 's') + '.' + DESCRIPTION_SUFFIX,
        author: '',
        artist: '',
        status: 'Completed',
        genres: genres,
        lastUpdate: newest,
    };
}

/**
 * @param {string} title
 * @returns {SourceChapter[]} newest first
 */
function toChapters(title) {
    return issuesOf(title)
        .slice()
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.issue || 0) - (a.issue || 0)))
        .map(e => ({
            name: e.title,
            url: ARCHIVE + '/details/' + e.id,
            number: e.issue === null ? -1 : e.issue,
            uploadDate: epochMs(e.date),
        }));
}

/** @param {string} url @returns {string} series title */
function seriesFromUrl(url) {
    const slug = /[?&]series=([a-z0-9-]+)/.exec(url || '');
    if (slug) {
        const found = seriesTitles().find(t => slugify(t) === slug[1]);
        if (found) return found;
    }
    const id = /\/details\/([^/?#]+)/.exec(url || '');
    const entry = id && ALLOWLIST.find(e => e.id === id[1]);
    if (entry) return entry.series;
    throw new Error('Not an allowlisted series URL: ' + url);
}

/** @param {number} page */
globalThis.getPopularManga = async function getPopularManga(page) {
    return page > 1 ? [] : seriesTitles().map(toManga);
};

/** @param {number} page */
globalThis.getLatestManga = async function getLatestManga(page) {
    if (page > 1) return [];
    const titles = seriesTitles().slice();
    /** @param {string} t */
    const newest = t => issuesOf(t).map(i => i.date).sort().pop() || '';
    titles.sort((a, b) => (newest(a) < newest(b) ? 1 : newest(a) > newest(b) ? -1 : 0));
    return titles.map(toManga);
};

/** @param {string} query @param {number} page */
globalThis.searchManga = async function searchManga(query, page) {
    const q = (query || '').trim().toLowerCase();
    if (!q || page > 1) return [];
    return seriesTitles()
        .filter(t => t.toLowerCase().indexOf(q) !== -1 ||
            issuesOf(t).some(i => i.genres.some(g => g.toLowerCase() === q)))
        .map(toManga);
};

/** @param {string} url */
globalThis.getMangaDetails = async function getMangaDetails(url) {
    const title = seriesFromUrl(url);
    return { manga: toManga(title), chapters: toChapters(title) };
};

/** @param {string} url */
globalThis.getChapterList = async function getChapterList(url) {
    return toChapters(seriesFromUrl(url));
};

/** @param {string} url */
globalThis.getPageList = async function getPageList(url) {
    const m = /\/details\/([^/?#]+)/.exec(url || '');
    const entry = m && ALLOWLIST.find(e => e.id === m[1]);
    if (!entry) throw new Error('Not an allowlisted Internet Archive item: ' + url);
    const res = await httpGet(IIIF + '/' + entry.id + '/manifest.json', { headers: HEADERS });
    if (res.status < 200 || res.status >= 300) {
        throw new Error('Internet Archive manifest for ' + entry.id + ' returned HTTP ' + res.status);
    }
    const manifest = JSON.parse(res.body);
    const canvases = manifest && Array.isArray(manifest.items) ? manifest.items : [];
    /** @type {string[]} */
    const pages = [];
    for (const canvas of canvases) {
        const body = canvas && canvas.items && canvas.items[0] && canvas.items[0].items &&
            canvas.items[0].items[0] && canvas.items[0].items[0].body;
        const id = body && typeof body.id === 'string' ? body.id : '';
        // Only ever image URLs on iiif.archive.org for this item.
        if (id.indexOf('https://iiif.archive.org/image/iiif/3/' + entry.id + '%2F') !== 0) continue;
        pages.push(id.replace('/full/max/', '/full/' + PAGE_WIDTH + ',/'));
    }
    if (pages.length === 0) throw new Error('Internet Archive item ' + entry.id + ' has no pages');
    return pages;
};
