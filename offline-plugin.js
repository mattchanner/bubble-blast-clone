import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Writes sw.js, a service worker that caches every file of this build so the game works offline.
 * @returns {import('vite').Plugin}
 */
export function offline() {
    let publicDir = '';
    return {
        name: 'offline',
        apply: 'build',
        configResolved(config) {
            publicDir = config.publicDir;
        },
        generateBundle: {
            order: 'post',
            handler(_options, bundle) {
                const hash = createHash('sha256');
                const files = Object.keys(bundle).sort();
                for (const name of files) {
                    const file = bundle[name];
                    hash.update(name).update(file.type === 'chunk' ? file.code : file.source);
                }
                for (const entry of readdirSync(publicDir, { recursive: true, withFileTypes: true })) {
                    if (!entry.isFile()) continue;
                    const path = join(entry.parentPath, entry.name);
                    const name = relative(publicDir, path).replaceAll('\\', '/');
                    files.push(name);
                    hash.update(name).update(readFileSync(path));
                }
                this.emitFile({
                    type: 'asset',
                    fileName: 'sw.js',
                    source: serviceWorker(hash.digest('hex').slice(0, 12), files.filter(f => !/robots\.txt$|\.map$/.test(f))),
                });
            },
        },
    };
}

/** @param {string} version @param {string[]} files */
function serviceWorker(version, files) {
    // Caches are shared by every site on this origin, so only ever touch our own.
    return `const PREFIX = 'bubble-blast-';
const CACHE = PREFIX + '${version}';
const FILES = ${JSON.stringify(['./', ...files])};

self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(
        keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)),
    )));
});

self.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
    // ignoreVary: servers may vary on headers that module scripts send and the install didn't.
    const cached = () => caches.open(CACHE).then(cache => cache.match(request, { ignoreSearch: true, ignoreVary: true }));
    if (request.mode === 'navigate') {
        // The newest page when online; the saved one when not.
        event.respondWith(fetch(request).catch(async () => (await cached()) ?? Response.error()));
    } else {
        event.respondWith(cached().then(hit => hit ?? fetch(request)));
    }
});
`;
}
