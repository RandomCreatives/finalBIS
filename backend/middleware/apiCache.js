/**
 * Backend API response cache — reduces Supabase egress by serving repeated
 * GET responses from memory instead of re-querying Supabase on every request.
 *
 * How it works:
 *   · GET /api/classes → Supabase (1st request) → cached in memory (TTL 10 min)
 *   · GET /api/classes → served from cache (2nd–100th request) — zero Supabase egress
 *   · POST/PUT/DELETE /api/* → purges matching cache entries so stale data is never served
 *
 * Scope:
 *   · Only GET endpoints are cached.
 *   · Auth endpoints (/api/auth/*) are never cached (user-specific, session-bound).
 *   · Cache key = method + original URL (includes query params), so
 *     /api/students?classId=X and /api/students?classId=Y are cached separately.
 *
 * Memory store: a simple Map keyed by cache key. Each entry holds
 * { status, headers, body, expiry }. On server restart the cache is empty
 * (acceptable — it rebuilds as traffic flows).
 *
 * Safety:
 *   · Cache is bounded: max 500 entries; oldest entries are evicted first.
 *   · Only successful (2xx) GET responses are cached.
 *   · Cache bypassed when `Cache-Control: no-cache` is sent by the client
 *     (hard refresh) — the request goes to Supabase and the cache is refreshed.
 */

const { createHash } = require('crypto');

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ENTRIES = 500;

// Never cache these paths (user-specific, session-bound, or write-heavy).
// /api/sync/ has its own 15s single-flight cache in sync.controller.js —
// the generic 10-min TTL here would delay cross-device live sync.
const NO_CACHE_PATH_PREFIXES = [
    '/api/auth/',
    '/api/telegram',
    '/api/push/',
    '/api/files/',
    '/api/attendance/report',
    '/api/sync/',
    // Access depends on the caller (teachers list only their own classes),
    // while the cache key is caller-blind — never serve it from cache.
    '/api/report-cards/',
];

// Write methods purge cache entries whose key starts with the given path.
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const cache = new Map(); // key → { status, headers, body, expiry }
let evictionCursor = 0;

function cacheKey(req) {
    // Include method + URL so query strings create separate entries.
    return `${req.method} ${req.originalUrl}`;
}

function hashKey(key) {
    return createHash('sha256').update(key).digest('hex');
}

function isNoCachePath(path) {
    return NO_CACHE_PATH_PREFIXES.some((prefix) => path.startsWith(prefix));
}

function evictIfOverLimit() {
    if (cache.size <= MAX_ENTRIES) return;
    const keys = Array.from(cache.keys());
    // Evict 10% of the oldest entries.
    const toEvict = Math.ceil(MAX_ENTRIES * 0.1);
    for (let i = 0; i < toEvict && cache.size > MAX_ENTRIES * 0.9; i++) {
        const key = keys[(evictionCursor + i) % keys.length];
        cache.delete(key);
    }
    evictionCursor = (evictionCursor + toEvict) % keys.length;
}

function purgeByPath(path) {
    const prefix = path.endsWith('/') ? path : `${path}/`;
    for (const key of cache.keys()) {
        // Purge exact match and anything under the path.
        if (key.includes(path) || key.includes(prefix)) {
            cache.delete(key);
        }
    }
}

const apiCache = {
    middleware(req, res, next) {
        // Only cache GET requests.
        if (req.method !== 'GET') return next();

        // Never cache auth/telegram/push/files/export endpoints.
        if (isNoCachePath(req.originalUrl)) return next();

        // Honor client no-cache (hard refresh) — bypass cache and refresh it.
        const clientNoCache =
            (req.headers['cache-control'] || '').includes('no-cache') ||
            (req.headers['pragma'] || '').includes('no-cache');

        const key = cacheKey(req);
        const entry = cache.get(key);

        if (!clientNoCache && entry && entry.expiry > Date.now()) {
            // Cache hit — serve from memory, zero Supabase egress.
            res.status(entry.status);
            for (const [name, value] of Object.entries(entry.headers || {})) {
                res.setHeader(name, value);
            }
            res.setHeader('x-api-cache', 'HIT');
            return res.send(entry.body);
        }

        // Cache miss — intercept the response to store it.
        const originalSend = res.send;
        res.send = function (body) {
            // Only cache successful responses.
            if (res.statusCode >= 200 && res.statusCode < 300) {
                try {
                    cache.set(key, {
                        status: res.statusCode,
                        headers: res.getHeaders(),
                        body,
                        expiry: Date.now() + CACHE_TTL_MS,
                    });
                    evictIfOverLimit();
                } catch {
                    /* ignore cache store failures */
                }
            }
            res.setHeader('x-api-cache', entry ? 'REFRESH' : 'MISS');
            return originalSend.call(this, body);
        };

        next();
    },

    /**
     * Purge cache entries for a given path. Call this after any write so
     * subsequent GETs fetch fresh data from Supabase.
     */
    purge(path) {
        purgeByPath(path);
    },

    /** Clear the entire cache (e.g. after a bulk data migration). */
    clear() {
        cache.clear();
        evictionCursor = 0;
    },

    /** Get current cache stats for monitoring. */
    stats() {
        return {
            entries: cache.size,
            maxEntries: MAX_ENTRIES,
            ttlMs: CACHE_TTL_MS,
        };
    },
};

module.exports = apiCache;
