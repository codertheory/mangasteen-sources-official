/**
 * Guard for sources that ship a fixed allowlist (sources/<id>/allowlist.json):
 *   1. the ALLOWLIST embedded in main.js (the only file the signature covers) matches allowlist.json;
 *   2. every entry documents its public-domain basis (text + link);
 *   3. nothing outside the list can be requested (getPageList refuses unknown items);
 *   4. listings, details and chapter lists make no network requests.
 *
 *   node tools/check-allowlist.js            # every source that has an allowlist.json
 */
const fs = require('fs');
const path = require('path');

const SOURCES = path.join(__dirname, '..', 'sources');
let failed = false;
const fail = (msg) => { failed = true; console.error('  FAIL  ' + msg); };

(async () => {
    for (const id of fs.readdirSync(SOURCES)) {
        const file = path.join(SOURCES, id, 'allowlist.json');
        if (!fs.existsSync(file)) continue;
        console.log('=== allowlist check for ' + id);
        const data = JSON.parse(fs.readFileSync(file, 'utf8'));
        const code = fs.readFileSync(path.join(SOURCES, id, 'main.js'), 'utf8');

        let requests = 0;
        globalThis.httpGet = async () => { requests++; throw new Error('network is not allowed in this check'); };
        const sandbox = new Function(code + '\nreturn { ALLOWLIST, getMangaDetails, getChapterList, getPageList, getPopularManga, getLatestManga, searchManga };');
        const api = sandbox();

        const embedded = api.ALLOWLIST;
        if (embedded.length !== data.entries.length) fail('entry count differs: main.js ' + embedded.length + ' vs json ' + data.entries.length);
        data.entries.forEach((e, i) => {
            const m = embedded[i];
            if (!m || m.id !== e.identifier || m.title !== e.title || m.series !== e.series ||
                m.date !== e.date || m.issue !== e.issue || JSON.stringify(m.genres) !== JSON.stringify(e.genres)) {
                fail('entry ' + i + ' (' + e.identifier + ') differs between main.js and allowlist.json');
            }
            for (const k of ['identifier', 'title', 'year', 'basis', 'basisUrl']) {
                if (e[k] === undefined || e[k] === null || e[k] === '') fail(e.identifier + ' is missing ' + k);
            }
            if (!/^https:\/\//.test(e.basisUrl || '')) fail(e.identifier + ' basisUrl is not an https link');
        });
        if (new Set(data.entries.map(e => e.identifier)).size !== data.entries.length) fail('duplicate identifiers');
        if (data.entries.some(e => /comics_inbox/.test(JSON.stringify(e)))) fail('an entry mentions comics_inbox');

        // Outside the list: refused, with no request made.
        for (const bad of ['https://archive.org/details/not-on-the-list', 'https://archive.org/details/black-terror-012-standard', 'junk']) {
            try { await api.getPageList(bad); fail('getPageList accepted ' + bad); } catch (_) { /* expected */ }
        }
        for (const bad of ['https://archive.org/details/not-on-the-list?series=nope']) {
            try { await api.getMangaDetails(bad); fail('getMangaDetails accepted ' + bad); } catch (_) { /* expected */ }
        }
        // Offline-only functions never touch the network.
        const first = embedded[0];
        await api.getPopularManga(1); await api.getLatestManga(1); await api.searchManga('a', 1);
        const series = (await api.getPopularManga(1))[0];
        await api.getMangaDetails(series.url); await api.getChapterList(series.url);
        if (requests !== 0) fail('listing/details/chapters made ' + requests + ' request(s)');
        console.log(failed ? '  (see failures above)' : '  PASS  ' + embedded.length + ' entries, refusals, no network (first: ' + first.id + ')');
    }
    process.exit(failed ? 1 : 0);
})();
