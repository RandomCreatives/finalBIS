-- Report Card sections: per-student, per-subject criteria ratings for the
-- BIS Preview (Report Cards -> BIS preview), adopted from the Settling In
-- Reports pattern (migration 034). Criteria are versioned templates sent
-- from backend/config/reportCardCriteria.js (Year 3 / Year 4 documents);
-- each saved section snapshots its criteria so old printouts remain
-- interpretable if a future template version changes. Effort (E/G/S/N) and
-- the teacher's target/next step mirror the footer lines in the documents.

CREATE TABLE IF NOT EXISTS report_card_sections (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id         UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
    class_id          UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    student_id        UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    term_id           UUID NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
    grade_level       SMALLINT NOT NULL CHECK (grade_level IN (3, 4)),
    subject_key       TEXT NOT NULL,
    subject_name      TEXT NOT NULL,
    template_version  TEXT NOT NULL,
    criteria_snapshot JSONB NOT NULL CHECK (jsonb_typeof(criteria_snapshot) = 'array'),
    ratings           JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(ratings) = 'object'),
    effort            TEXT CHECK (effort IN ('E', 'G', 'S', 'N')),
    targets           TEXT NOT NULL DEFAULT '',
    saved_by          UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (school_id, class_id, student_id, term_id, subject_key)
);

CREATE INDEX IF NOT EXISTS idx_report_card_sections_class_term
    ON report_card_sections(school_id, class_id, term_id);
CREATE INDEX IF NOT EXISTS idx_report_card_sections_student
    ON report_card_sections(student_id, term_id);

DROP TRIGGER IF EXISTS trg_report_card_sections_updated_at
    ON report_card_sections;
CREATE TRIGGER trg_report_card_sections_updated_at
    BEFORE UPDATE ON report_card_sections
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE report_card_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_card_sections FORCE ROW LEVEL SECURITY;
REVOKE ALL ON report_card_sections FROM anon, authenticated;
