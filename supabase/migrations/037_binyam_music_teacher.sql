-- =============================================================================
-- 037_binyam_music_teacher.sql
--
-- Music Teacher -> Mr. Binyam (Teacher 1)
--   before: Music Teacher 1 (music.teacher.1@bisnocgerji.local)
--   after:  Mr. Binyam      (binyam@bisnoc.local)
--
-- SQL equivalent of backend/scripts/staffing/add-music-teacher-binyam.js
-- (PR #214), which was merged but not executed. This migration performs the
-- same steps atomically:
--   1. Creates Mr. Binyam's subject-teacher account (or fixes role/active
--      flags if it already exists). First password is the shared staff
--      starter password — he changes it on first login under Settings.
--   2. Transfers every Music class_subjects seat held by "Music Teacher"
--      placeholder accounts to Mr. Binyam. The class_subjects ->
--      timetable_slots trigger moves the lessons with the seats.
--   3. Deactivates each placeholder that actually gave up seats AND now
--      holds no class_subjects seats at all. Nothing is deleted.
--
-- SAFETY
--   * One DO block, one transaction. All checks run before any write that
--     matters; a problem (no current year, not exactly one Music subject,
--     email owned by another school, or Mr. Binyam already holding a Music
--     seat in a class a placeholder also covers) stops the run and changes
--     NOTHING.
--   * Safe to re-run: once applied, it reports "already staffed" and
--     changes nothing.
--
-- APPLIED: 2026-12-21 via Supabase migration `binyam_music_teacher`
-- (the Node script remains as the idempotent reference implementation).
--
-- ROLLBACK (only if needed):
--   UPDATE class_subjects cs SET teacher_id = p.id
--     FROM subjects s, users p
--    WHERE cs.subject_id = s.id AND s.name ILIKE 'music'
--      AND p.name = 'Music Teacher 1' AND cs.teacher_id IN (
--        SELECT id FROM users WHERE name = 'Mr. Binyam');
--   UPDATE users SET is_active = TRUE WHERE name = 'Music Teacher 1';
-- =============================================================================

DO $migration$
DECLARE
    -- bcrypt hash of the shared staff starter password (same legacy hash
    -- used by migrations 032/033). Change on first login via Settings.
    c_basic_hash CONSTANT TEXT := '$2a$12$jVvHpVG5qszwKEk8k0suCea/J50mLYP071GLFkw9/NmQwOl.9ppQe';
    c_name       CONSTANT TEXT := 'Mr. Binyam';
    c_email      CONSTANT TEXT := 'binyam@bisnoc.local';

    v_school           UUID;
    v_year             UUID;
    v_music            UUID;
    v_binyam           UUID;
    v_n                INT;
    v_seats            INT;
    v_moved            INT;
    v_conflicts        INT;
    v_deactivated      INT;
    v_placeholder_ids  UUID[];
BEGIN
    -- =====================================================================
    -- 1. School (via the current academic year), and the Music subject
    -- =====================================================================
    SELECT school_id, id INTO v_school, v_year
    FROM academic_years
    WHERE is_current
    LIMIT 1;

    IF v_school IS NULL THEN
        RAISE EXCEPTION 'No current academic year found. Nothing was changed.';
    END IF;

    SELECT count(*) INTO v_n
    FROM subjects
    WHERE school_id = v_school AND name ILIKE 'music';

    IF v_n <> 1 THEN
        RAISE EXCEPTION 'Expected exactly one Music subject for this school, found %. Nothing was changed.', v_n;
    END IF;

    SELECT id INTO v_music
    FROM subjects
    WHERE school_id = v_school AND name ILIKE 'music';

    -- =====================================================================
    -- 2. Mr. Binyam's account — find it, or create it
    -- =====================================================================
    SELECT id INTO v_binyam
    FROM users
    WHERE school_id = v_school AND lower(email) = lower(c_email)
    LIMIT 1;

    IF v_binyam IS NULL THEN
        IF EXISTS (SELECT 1 FROM users WHERE lower(email) = lower(c_email)) THEN
            RAISE EXCEPTION 'The address % already belongs to an account in another school. Nothing was changed.', c_email;
        END IF;

        INSERT INTO users (school_id, name, email, password_hash, role, is_active)
        VALUES (v_school, c_name, c_email, c_basic_hash, 'subject_teacher', TRUE)
        RETURNING id INTO v_binyam;

        RAISE NOTICE 'Created the staff account "%" <%>, role subject_teacher, active. First password is the shared staff starter password — change it on first login under Settings.', c_name, c_email;
    ELSE
        UPDATE users
           SET role = 'subject_teacher',
               is_active = TRUE
         WHERE id = v_binyam
           AND (role <> 'subject_teacher' OR NOT is_active);

        RAISE NOTICE 'Using the existing staff account for "%" <%>.', c_name, c_email;
    END IF;

    -- =====================================================================
    -- 3. Placeholder Music seats — conflict check, then count
    -- =====================================================================
    SELECT count(*) INTO v_conflicts
    FROM class_subjects cs
    JOIN users p
      ON p.id = cs.teacher_id
     AND p.school_id = v_school
     AND p.role = 'subject_teacher'
     AND p.name ILIKE 'music teacher%'
    JOIN class_subjects b
      ON b.class_id = cs.class_id
     AND b.subject_id = cs.subject_id
     AND b.teacher_id = v_binyam
    WHERE cs.subject_id = v_music;

    IF v_conflicts > 0 THEN
        RAISE EXCEPTION '"%" already holds Music seats in % class(es) that a Music Teacher placeholder also covers. Refusing to merge workloads. Nothing was changed.', c_name, v_conflicts;
    END IF;

    SELECT count(*), array_agg(DISTINCT u.id)
      INTO v_seats, v_placeholder_ids
    FROM class_subjects cs
    JOIN users u
      ON u.id = cs.teacher_id
     AND u.school_id = v_school
     AND u.role = 'subject_teacher'
     AND u.name ILIKE 'music teacher%'
    WHERE cs.subject_id = v_music;

    IF v_seats = 0 THEN
        RAISE NOTICE 'No Music seats are held by Music Teacher placeholders — "%" is already staffed. Nothing to change.', c_name;
        RETURN;
    END IF;

    -- =====================================================================
    -- 4. Move the seats (the timetable trigger moves the lessons too)
    -- =====================================================================
    UPDATE class_subjects cs
       SET teacher_id = v_binyam
      FROM users p
     WHERE cs.teacher_id = p.id
       AND cs.subject_id = v_music
       AND p.school_id = v_school
       AND p.role = 'subject_teacher'
       AND p.name ILIKE 'music teacher%';

    GET DIAGNOSTICS v_moved = ROW_COUNT;

    IF v_moved <> v_seats THEN
        RAISE EXCEPTION 'Moved % of % Music seat(s). Rolling back — nothing was changed.', v_moved, v_seats;
    END IF;

    -- Verify: no placeholder still holds a Music seat.
    SELECT count(*) INTO v_n
    FROM class_subjects cs
    JOIN users p ON p.id = cs.teacher_id
    WHERE cs.subject_id = v_music
      AND p.school_id = v_school
      AND p.name ILIKE 'music teacher%';

    IF v_n <> 0 THEN
        RAISE EXCEPTION '% Music seat(s) still held by placeholders after the move. Rolling back.', v_n;
    END IF;

    RAISE NOTICE 'Moved % Music seat(s) to "%".', v_moved, c_name;

    -- =====================================================================
    -- 5. Deactivate placeholders that gave up seats and hold nothing left
    -- =====================================================================
    UPDATE users u
       SET is_active = FALSE
     WHERE u.id = ANY (v_placeholder_ids)
       AND u.is_active
       AND NOT EXISTS (
           SELECT 1 FROM class_subjects cs WHERE cs.teacher_id = u.id
       );

    GET DIAGNOSTICS v_deactivated = ROW_COUNT;

    RAISE NOTICE 'Deactivated % emptied Music Teacher placeholder account(s).', v_deactivated;
    RAISE NOTICE 'Done: "%" now holds the transferred Music seats.', c_name;
END $migration$;


-- ── verification: who teaches Music, class by class ────────────────────────
SELECT c.name             AS class,
       u.name             AS teacher,
       cs.sessions_per_week,
       count(t.id)        AS lessons_placed
FROM class_subjects cs
JOIN classes c   ON c.id = cs.class_id
JOIN users u     ON u.id = cs.teacher_id
JOIN subjects s  ON s.id = cs.subject_id
LEFT JOIN timetable_slots t ON t.class_subject_id = cs.id
WHERE s.name ILIKE 'music'
GROUP BY c.name, u.name, cs.sessions_per_week
ORDER BY c.name;
