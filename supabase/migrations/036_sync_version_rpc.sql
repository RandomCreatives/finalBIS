-- 036_sync_version_rpc.sql
--
-- Server-side live-sync fingerprints for GET /api/sync/version.
--
-- Why: the Node implementation downloaded EVERY row of 8 tables
-- (students, student_requests, classes, class_staff, class_subjects,
-- assessments, assessment_marks, marksheets) on every poll, then hashed
-- them in the API process. assessment_marks (3,909 rows) and marksheets
-- (2,148 rows) alone made each 20-second poll ~1.4 MB of Supabase egress
-- per open tab (~250 MB/hour/tab), which exhausted the 5 GB free-tier
-- egress quota.
--
-- This function computes the exact same change fingerprints inside
-- Postgres (same fields per table as the old Node serialization) and
-- returns ~300 bytes. Change detection semantics are unchanged: any
-- insert/update/delete in the tracked fields changes the digest.
-- Only equality comparisons matter (frontend compares previous poll vs
-- next poll), so md5 here vs sha1 in Node is irrelevant — but digests
-- are still truncated to 16 hex chars to keep the familiar shape.
--
-- Access: service_role only. The backend connects with the service key;
-- browsers never call this directly.

CREATE OR REPLACE FUNCTION public.sync_version(p_school_id uuid)
RETURNS TABLE (
    students_version          text,
    assignments_version       text,
    assessments_version       text,
    assessment_marks_version  text,
    marksheets_version        text,
    version                   text
)
LANGUAGE sql
STABLE
AS $$
    WITH
    students_d AS (
        SELECT left(md5(coalesce(string_agg(
            s.id::text || '|' || coalesce(s.name, '') || '|' ||
            coalesce(s.class_id::text, '') || '|' ||
            coalesce(s.roll_num::text, '') || '|' ||
            (CASE WHEN s.is_active = false THEN '0' ELSE '1' END) || '|' ||
            (CASE WHEN s.special_needs THEN '1' ELSE '0' END) || '|' ||
            coalesce(s.sen_teacher_name, ''),
            chr(10) ORDER BY s.id), '')), 16) AS v
        FROM public.students s
        WHERE s.school_id = p_school_id
    ),
    requests_d AS (
        SELECT left(md5(coalesce(string_agg(
            r.id::text || '|' || coalesce(r.class_id::text, '') || '|' ||
            coalesce(r.name, '') || '|' || coalesce(r.status, ''),
            chr(10) ORDER BY r.id), '')), 16) AS v
        FROM public.student_requests r
        WHERE r.school_id = p_school_id
    ),
    classes_d AS (
        SELECT left(md5(coalesce(string_agg(
            c.id::text || '|' || coalesce(c.name, '') || '|' ||
            coalesce(c.capacity::text, ''),
            chr(10) ORDER BY c.id), '')), 16) AS v
        FROM public.classes c
        WHERE c.school_id = p_school_id
    ),
    staff_d AS (
        SELECT left(md5(coalesce(string_agg(
            cs.id::text || '|' || coalesce(cs.class_id::text, '') || '|' ||
            coalesce(cs.user_id::text, '') || '|' ||
            coalesce(cs.position, '') || '|' ||
            coalesce(cs.academic_year_id::text, ''),
            chr(10) ORDER BY cs.id), '')), 16) AS v
        FROM public.class_staff cs
        WHERE cs.school_id = p_school_id
    ),
    subjects_d AS (
        SELECT left(md5(coalesce(string_agg(
            csub.id::text || '|' || coalesce(csub.class_id::text, '') || '|' ||
            coalesce(csub.subject_id::text, '') || '|' ||
            coalesce(csub.teacher_id::text, '') || '|' ||
            coalesce(csub.sessions_per_week::text, '') || '|' ||
            coalesce(csub.academic_year_id::text, ''),
            chr(10) ORDER BY csub.id), '')), 16) AS v
        FROM public.class_subjects csub
        WHERE csub.school_id = p_school_id
    ),
    assessments_d AS (
        SELECT left(md5(coalesce(string_agg(
            a.id::text || '|' || coalesce(a.class_id::text, '') || '|' ||
            coalesce(a.subject_id::text, '') || '|' ||
            coalesce(a.term_id::text, '') || '|' ||
            coalesce(a.label, '') || '|' ||
            coalesce(a.max_marks::text, '') || '|' ||
            coalesce(a.sort_order::text, '') || '|' ||
            coalesce(a.updated_at::text, ''),
            chr(10) ORDER BY a.id), '')), 16) AS v
        FROM public.assessments a
        WHERE a.school_id = p_school_id
    ),
    assessment_marks_d AS (
        SELECT left(md5(coalesce(string_agg(
            m.id::text || '|' || coalesce(m.assessment_id::text, '') || '|' ||
            coalesce(m.student_id::text, '') || '|' ||
            coalesce(m.marks::text, '') || '|' ||
            coalesce(m.updated_at::text, ''),
            chr(10) ORDER BY m.id), '')), 16) AS v
        FROM public.assessment_marks m
        WHERE m.school_id = p_school_id
    ),
    marksheets_d AS (
        SELECT left(md5(coalesce(string_agg(
            ms.id::text || '|' || coalesce(ms.student_id::text, '') || '|' ||
            coalesce(ms.subject_id::text, '') || '|' ||
            coalesce(ms.term_id::text, '') || '|' ||
            coalesce(ms.marks::text, '') || '|' ||
            coalesce(ms.max_marks::text, '') || '|' ||
            coalesce(ms.updated_at::text, ''),
            chr(10) ORDER BY ms.id), '')), 16) AS v
        FROM public.marksheets ms
        WHERE ms.school_id = p_school_id
    ),
    combined AS (
        SELECT
            sd.v || '-' || rd.v AS students_version,
            cd.v || '-' || csd.v || '-' || csubd.v AS assignments_version,
            ad.v AS assessments_version,
            amd.v AS assessment_marks_version,
            msd.v AS marksheets_version
        FROM students_d sd, requests_d rd, classes_d cd,
             staff_d csd, subjects_d csubd, assessments_d ad,
             assessment_marks_d amd, marksheets_d msd
    )
    SELECT
        students_version,
        assignments_version,
        assessments_version,
        assessment_marks_version,
        marksheets_version,
        students_version || ':' || assignments_version || ':' ||
            assessments_version || ':' || assessment_marks_version || ':' ||
            marksheets_version AS version
    FROM combined;
$$;

REVOKE ALL ON FUNCTION public.sync_version(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sync_version(uuid) TO service_role;

COMMENT ON FUNCTION public.sync_version(uuid) IS
    'Live-sync change fingerprints for one school, computed in Postgres so '
    'GET /api/sync/version returns ~300 bytes instead of downloading every '
    'row of 8 tables per poll (major Supabase egress reduction).';
