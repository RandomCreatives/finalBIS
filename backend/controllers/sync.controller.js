const crypto = require('crypto');
const supabase = require('../config/supabase');
const { asyncHandler } = require('../utils/errors');

const PAGE_SIZE = 1000;

// Live-sync polls arrive every 20s from every open tab. Results are cached
// per school for 15s (single-flight) so a burst of polls coalesces into one
// database hit instead of one full recompute per tab per instance.
const SYNC_CACHE_TTL_MS = 15_000;
const syncCache = new Map(); // schoolId -> { payload, expiry }
const syncInflight = new Map(); // schoolId -> Promise<payload>

const isMissingOptionalTable = (error) =>
    error?.code === '42P01'
    || error?.code === 'PGRST205'
    || /does not exist|schema cache/i.test(error?.message || '');

async function selectAllForSchool(table, columns, schoolId, { optional = false } = {}) {
    const out = [];
    for (let from = 0; ; from += PAGE_SIZE) {
        const { data, error } = await supabase
            .from(table)
            .select(columns)
            .eq('school_id', schoolId)
            .range(from, from + PAGE_SIZE - 1);

        if (error) {
            if (optional && isMissingOptionalTable(error)) return [];
            throw error;
        }

        const batch = data || [];
        out.push(...batch);
        if (batch.length < PAGE_SIZE) break;
    }
    return out;
}

function digestRows(rows, serialize) {
    const hash = crypto.createHash('sha1');
    const sorted = [...(rows || [])].sort((a, b) =>
        String(a?.id || '').localeCompare(String(b?.id || ''))
    );
    hash.update(String(sorted.length));
    for (const row of sorted) {
        hash.update('\n');
        hash.update(serialize(row));
    }
    return hash.digest('hex').slice(0, 16);
}

/**
 * Fast path: fingerprints computed inside Postgres by the `sync_version`
 * RPC (see supabase/migrations/036_sync_version_rpc.sql). The response is
 * ~300 bytes instead of downloading every row of 8 tables (~1.4 MB, mostly
 * assessment_marks + marksheets) on every 20s poll — the single largest
 * source of Supabase egress. Returns null on any RPC failure so callers
 * fall back to the scan implementation below.
 */
async function fetchViaRpc(schoolId) {
    try {
        const { data, error } = await supabase.rpc('sync_version', {
            p_school_id: schoolId,
        });
        if (error || !Array.isArray(data) || data.length === 0) return null;
        const row = data[0];
        if (!row || !row.version || !row.students_version) return null;
        return {
            version: row.version,
            studentsVersion: row.students_version,
            assignmentsVersion: row.assignments_version,
            assessmentsVersion: row.assessments_version,
            assessmentMarksVersion: row.assessment_marks_version,
            marksheetsVersion: row.marksheets_version,
        };
    } catch {
        return null;
    }
}

/**
 * Fallback: original implementation — download the tracked rows and hash
 * them in Node. Kept for environments where migration 036 has not been
 * applied yet (and used by the offline test stub, which has no RPC).
 * Semantics are identical to the RPC: same fields per table.
 */
async function fetchViaScan(schoolId) {
    const [
        students,
        studentRequests,
        classes,
        classStaff,
        classSubjects,
        assessments,
        assessmentMarks,
        marksheets,
    ] = await Promise.all([
        selectAllForSchool(
            'students',
            'id, name, class_id, roll_num, is_active, special_needs, sen_teacher_name',
            schoolId,
        ),
        selectAllForSchool(
            'student_requests',
            'id, class_id, name, status',
            schoolId,
            { optional: true },
        ),
        selectAllForSchool('classes', 'id, name, capacity', schoolId),
        selectAllForSchool(
            'class_staff',
            'id, class_id, user_id, position, academic_year_id',
            schoolId,
            { optional: true },
        ),
        selectAllForSchool(
            'class_subjects',
            'id, class_id, subject_id, teacher_id, sessions_per_week, academic_year_id',
            schoolId,
            { optional: true },
        ),
        selectAllForSchool(
            'assessments',
            'id, class_id, subject_id, term_id, label, max_marks, sort_order, updated_at',
            schoolId,
            { optional: true },
        ),
        selectAllForSchool(
            'assessment_marks',
            'id, assessment_id, student_id, marks, updated_at',
            schoolId,
            { optional: true },
        ),
        selectAllForSchool(
            'marksheets',
            'id, student_id, subject_id, term_id, marks, max_marks, updated_at',
            schoolId,
            { optional: true },
        ),
    ]);

    const studentsDigest = digestRows(
        students,
        (s) => `${s.id}|${s.name || ''}|${s.class_id || ''}|${s.roll_num ?? ''}|${s.is_active !== false ? 1 : 0}|${s.special_needs ? 1 : 0}|${s.sen_teacher_name || ''}`,
    );
    const requestsDigest = digestRows(
        studentRequests,
        (r) => `${r.id}|${r.class_id || ''}|${r.name || ''}|${r.status || ''}`,
    );
    const studentsVersion = `${studentsDigest}-${requestsDigest}`;

    const classesDigest = digestRows(classes, (c) => `${c.id}|${c.name || ''}|${c.capacity ?? ''}`);
    const staffDigest = digestRows(
        classStaff,
        (s) => `${s.id}|${s.class_id || ''}|${s.user_id || ''}|${s.position || ''}|${s.academic_year_id || ''}`,
    );
    const subjectsDigest = digestRows(
        classSubjects,
        (a) => `${a.id}|${a.class_id || ''}|${a.subject_id || ''}|${a.teacher_id || ''}|${a.sessions_per_week ?? ''}|${a.academic_year_id || ''}`,
    );
    const assignmentsVersion = `${classesDigest}-${staffDigest}-${subjectsDigest}`;

    const assessmentsVersion = digestRows(
        assessments,
        (a) => `${a.id}|${a.class_id || ''}|${a.subject_id || ''}|${a.term_id || ''}|${a.label || ''}|${a.max_marks ?? ''}|${a.sort_order ?? ''}|${a.updated_at || ''}`,
    );
    const assessmentMarksVersion = digestRows(
        assessmentMarks,
        (m) => `${m.id}|${m.assessment_id || ''}|${m.student_id || ''}|${m.marks ?? ''}|${m.updated_at || ''}`,
    );
    const marksheetsVersion = digestRows(
        marksheets,
        (m) => `${m.id}|${m.student_id || ''}|${m.subject_id || ''}|${m.term_id || ''}|${m.marks ?? ''}|${m.max_marks ?? ''}|${m.updated_at || ''}`,
    );

    const version = `${studentsVersion}:${assignmentsVersion}:${assessmentsVersion}:${assessmentMarksVersion}:${marksheetsVersion}`;

    return {
        version,
        studentsVersion,
        assignmentsVersion,
        assessmentsVersion,
        assessmentMarksVersion,
        marksheetsVersion,
    };
}

async function loadPayload(schoolId) {
    const hit = syncCache.get(schoolId);
    if (hit && hit.expiry > Date.now()) return hit.payload;
    if (syncInflight.has(schoolId)) return syncInflight.get(schoolId);

    const promise = (async () => {
        const payload = (await fetchViaRpc(schoolId)) || (await fetchViaScan(schoolId));
        syncCache.set(schoolId, { payload, expiry: Date.now() + SYNC_CACHE_TTL_MS });
        return payload;
    })();
    syncInflight.set(schoolId, promise);
    try {
        return await promise;
    } finally {
        syncInflight.delete(schoolId);
    }
}

/**
 * GET /api/sync/version
 *
 * Stateless, serverless-safe live-sync fingerprint derived directly from
 * school tables so open web portals, installed PWAs, and Telegram Mini Apps
 * detect roster, pending-request, staffing, and assessment changes
 * regardless of which serverless instance handled the write.
 *
 * Egress note: never let this endpoint download full tables per poll.
 * The RPC path (migration 036) keeps each poll at ~300 bytes; the scan
 * fallback exists only for un-migrated environments/tests. Responses stay
 * `no-store` (set globally in app.js) — the 15s server-side cache above
 * is what coalesces polls, not client/CDN caching.
 */
const getSyncVersion = asyncHandler(async (req, res) => {
    const payload = await loadPayload(req.user.school_id);
    res.json({
        ...payload,
        serverTime: new Date().toISOString(),
    });
});

/** Test helper: drop cached payloads so stubbed table mutations are seen. */
function _clearSyncCacheForTests() {
    syncCache.clear();
    syncInflight.clear();
}

module.exports = { getSyncVersion, _clearSyncCacheForTests };
