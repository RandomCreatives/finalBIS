const supabase = require('../config/supabase');
const {
    BadRequestError,
    ForbiddenError,
    NotFoundError,
    ServiceUnavailableError,
    asyncHandler,
} = require('../utils/errors');
const { teacherClassIds } = require('../utils/classAccess');
const {
    getReportCardTemplate,
    getReportCardSubject,
    canonicalReportCardSubject,
    RATING_ORDER,
    WORK_HABIT_RATING_ORDER,
    EFFORT_VALUES,
} = require('../config/reportCardCriteria');

const SECTION_TABLE = 'report_card_sections';
const RATING_VALUES = new Set(RATING_ORDER);
const WORK_HABIT_RATING_VALUES = new Set(WORK_HABIT_RATING_ORDER);
const ratingValuesFor = (subjectKey) => (subjectKey === 'work_habits'
    ? WORK_HABIT_RATING_VALUES
    : RATING_VALUES);
const TEACHER_ROLES = ['main_teacher', 'assistant_teacher', 'subject_teacher'];

// Subject codes used by some school imports, mapped to canonical names when
// resolving a saved section to a subjects row for assignment checks.
const SUBJECT_CODE_ALIASES = {
    ENG: 'English',
    MATH: 'Mathematics',
    MAT: 'Mathematics',
    SCI: 'Science',
    AMH: 'Amharic',
    ART: 'Art',
    ICT: 'ICT',
    IT: 'ICT',
    MUS: 'Music',
    PE: 'Physical Education',
    FRE: 'French',
    FRA: 'French',
};

const throwStorageError = (error) => {
    if (['PGRST205', '42P01'].includes(error?.code)) {
        throw new ServiceUnavailableError(
            'Report Card sections are not initialized. Apply supabase/migrations/038_report_card_sections.sql first.',
        );
    }
    throw error;
};

const gradeForClass = (classRecord) => {
    const configuredYearLevel = classRecord.year_level;
    const configured = Number(configuredYearLevel);
    if ([3, 4].includes(configured)) return configured;

    // Recover legacy/misconfigured year_level values from a literal Year 3/4
    // class name (same recovery as Settling In), never unrelated digits.
    const match = String(classRecord.name || '').match(/\byear\s*([34])\b/i);
    if (match) return Number(match[1]);

    if (configuredYearLevel !== null && configuredYearLevel !== undefined) {
        throw new BadRequestError('Report cards are configured for Year 3 and Year 4 only');
    }
    throw new BadRequestError('This class does not have Year 3 or Year 4 report-card criteria');
};

const requireOwnedRecord = async (table, id, columns, schoolId, label) => {
    const { data, error } = await supabase
        .from(table)
        .select(columns)
        .eq('id', id)
        .eq('school_id', schoolId)
        .maybeSingle();

    if (error) throw error;
    if (!data) throw new NotFoundError(`${label} not found`);
    return data;
};

const requireClassAndTerm = async (req, classId, termId) => {
    if (!classId || !termId) {
        throw new BadRequestError('Choose both a class and a term');
    }

    const [classRecord, termRecord] = await Promise.all([
        requireOwnedRecord('classes', classId, 'id, name, year_level', req.user.school_id, 'Class'),
        requireOwnedRecord('terms', termId, 'id, name, academic_year_id', req.user.school_id, 'Term'),
    ]);

    const yearLevel = gradeForClass(classRecord);
    return {
        classRecord,
        termRecord,
        template: getReportCardTemplate(yearLevel),
    };
};

/** Resolve a criteria subject to its subjects-table row (by name or code). */
const resolveSubjectRecord = async (req, subjectTemplate) => {
    const { data, error } = await supabase
        .from('subjects')
        .select('id, name, code')
        .eq('school_id', req.user.school_id);
    if (error) throw error;

    return (data || []).find((record) => {
        if (canonicalReportCardSubject(record.name) === subjectTemplate.label) return true;
        const byCode = SUBJECT_CODE_ALIASES[String(record.code || '').trim().toUpperCase()];
        return byCode === subjectTemplate.label;
    }) || null;
};

/**
 * Save rule (adopted from Settling In, generalised to every subject):
 * admins may save any section; anyone else must personally hold the
 * (class, subject) teaching assignment for this term — subject teachers for
 * their subjects, the main teacher for the subjects they actually teach in
 * their homeroom.
 */
const assertCanSaveSection = async (req, classRecord, termRecord, subject) => {
    if (req.user.role === 'admin') return;

    // Work Habits & Social Skills sits under English on page 1 of the
    // document and is assessed by the homeroom (main) teacher — or by the
    // teacher assigned to English in this class.
    if (subject.key === 'work_habits') {
        const { data: seat, error: seatError } = await supabase
            .from('class_staff')
            .select('id')
            .eq('school_id', req.user.school_id)
            .eq('academic_year_id', termRecord.academic_year_id)
            .eq('class_id', classRecord.id)
            .eq('user_id', req.user.id)
            .eq('position', 'main')
            .maybeSingle();
        if (seatError) throw seatError;
        if (seat) return;
        return assertCanSaveSection(req, classRecord, termRecord, { label: 'English' });
    }

    const subjectRecord = await resolveSubjectRecord(req, subject);
    if (!subjectRecord) {
        throw new ForbiddenError(`You are not assigned to teach ${subject.label} in this class for this term`);
    }

    const { data, error } = await supabase
        .from('class_subjects')
        .select('id')
        .eq('school_id', req.user.school_id)
        .eq('academic_year_id', termRecord.academic_year_id)
        .eq('class_id', classRecord.id)
        .eq('teacher_id', req.user.id)
        .eq('subject_id', subjectRecord.id)
        .maybeSingle();

    if (error) throw error;
    if (!data) {
        throw new ForbiddenError(`You are not assigned to teach ${subject.label} in this class for this term`);
    }
};

const shapeSection = (row, template) => {
    const subject = template.subjects.find((item) => item.key === row.subject_key);
    const criteria = Array.isArray(row.criteria_snapshot) && row.criteria_snapshot.length
        ? row.criteria_snapshot
        : (subject?.criteria || []);
    const ratings = row.ratings && typeof row.ratings === 'object' && !Array.isArray(row.ratings)
        ? row.ratings
        : {};
    const allowedRatings = ratingValuesFor(row.subject_key);
    const ratedCount = criteria.filter((criterion) => allowedRatings.has(ratings[criterion.id])).length;

    return {
        id: row.id,
        subjectKey: row.subject_key,
        subjectName: row.subject_name,
        ratings,
        criteriaSnapshot: criteria,
        templateVersion: row.template_version,
        effort: row.effort || null,
        targets: row.targets || '',
        savedBy: row.saved_by,
        updatedAt: row.updated_at,
        ratedCount,
        totalCount: criteria.length,
        complete: criteria.length > 0 && ratedCount === criteria.length,
    };
};

const normalizeRatings = (ratings, subject) => {
    if (!ratings || typeof ratings !== 'object' || Array.isArray(ratings)) {
        throw new BadRequestError('Ratings must be an object keyed by criterion');
    }

    const criteriaIds = new Set(subject.criteria.map((criterion) => criterion.id));
    const unknownIds = Object.keys(ratings).filter((id) => !criteriaIds.has(id));
    if (unknownIds.length > 0) {
        throw new BadRequestError('Ratings include criteria that do not belong to this Year and subject');
    }

    const allowedRatings = ratingValuesFor(subject.key);
    const scaleLabel = subject.key === 'work_habits' ? 'P, G, S, N' : 'WT, WW, WA';
    return Object.fromEntries(subject.criteria.map(({ id }) => {
        const value = ratings[id] === '' || ratings[id] === undefined ? null : ratings[id];
        if (value !== null && !allowedRatings.has(value)) {
            throw new BadRequestError(`Each criterion must be rated ${scaleLabel}, or left blank`);
        }
        return [id, value];
    }));
};

const normalizeEffort = (value) => {
    if (value === '' || value === undefined || value === null) return null;
    if (!EFFORT_VALUES.includes(value)) {
        throw new BadRequestError('Effort must be E, G, S, N, or left blank');
    }
    return value;
};

const normalizeTargets = (value) => {
    if (value === undefined || value === null) return '';
    if (typeof value !== 'string') {
        throw new BadRequestError('Targets must be text');
    }
    const targets = value.trim();
    if (targets.length > 500) {
        throw new BadRequestError('Targets must be 500 characters or fewer');
    }
    return targets;
};

/**
 * GET /api/report-cards/sections?classId=...&termId=...
 * Saved BIS-preview criteria sections for one class and term. Teaching
 * staff may read only classes attached to them this year (their own
 * classes); other staff roles read school-wide for the office preview.
 */
const listSections = asyncHandler(async (req, res) => {
    const { classRecord, termRecord, template } = await requireClassAndTerm(
        req,
        req.query.classId,
        req.query.termId,
    );

    if (TEACHER_ROLES.includes(req.user.role)) {
        const ownClassIds = await teacherClassIds(req);
        if (!ownClassIds.includes(classRecord.id)) {
            throw new ForbiddenError('That class is not one of yours');
        }
    }

    const { data, error } = await supabase
        .from(SECTION_TABLE)
        .select('id, student_id, subject_key, subject_name, ratings, criteria_snapshot, template_version, effort, targets, saved_by, updated_at')
        .eq('school_id', req.user.school_id)
        .eq('class_id', classRecord.id)
        .eq('term_id', termRecord.id);

    if (error) throwStorageError(error);

    res.json({
        class: {
            id: classRecord.id,
            name: classRecord.name,
            yearLevel: template.yearLevel,
        },
        term: {
            id: termRecord.id,
            name: termRecord.name,
            academicYearId: termRecord.academic_year_id,
        },
        sections: (data || []).map((row) => ({
            ...shapeSection(row, template),
            studentId: row.student_id,
        })),
    });
});

/**
 * PUT /api/report-cards/sections
 * Save one student's subject section (criteria ratings, effort, targets),
 * adopting the Settling In section pattern: one row per
 * student/class/term/subject with a criteria snapshot, upserted.
 */
const saveSection = asyncHandler(async (req, res) => {
    const {
        classId,
        studentId,
        termId,
        subjectName,
        ratings,
        effort,
        targets,
    } = req.body;

    const { classRecord, termRecord, template } = await requireClassAndTerm(req, classId, termId);

    const subject = getReportCardSubject(template.yearLevel, subjectName);
    if (!subject) {
        throw new BadRequestError(`That subject is not part of the Year ${template.yearLevel} report card`);
    }

    await assertCanSaveSection(req, classRecord, termRecord, subject);

    const student = await requireOwnedRecord(
        'students',
        studentId,
        'id, class_id, is_active',
        req.user.school_id,
        'Student',
    );
    if (student.class_id !== classRecord.id) {
        throw new BadRequestError('Student is not enrolled in the selected class');
    }
    if (!student.is_active) {
        throw new BadRequestError('Inactive students cannot be assessed in the current class report');
    }

    const payload = {
        school_id: req.user.school_id,
        class_id: classRecord.id,
        student_id: student.id,
        term_id: termRecord.id,
        grade_level: template.yearLevel,
        subject_key: subject.key,
        subject_name: subject.label,
        template_version: template.version,
        criteria_snapshot: subject.criteria,
        ratings: normalizeRatings(ratings, subject),
        effort: normalizeEffort(effort),
        targets: normalizeTargets(targets),
        saved_by: req.user.id,
        updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
        .from(SECTION_TABLE)
        .upsert(payload, {
            onConflict: 'school_id,class_id,student_id,term_id,subject_key',
        })
        .select('id, student_id, subject_key, subject_name, ratings, criteria_snapshot, template_version, effort, targets, saved_by, updated_at')
        .single();

    if (error) throwStorageError(error);

    res.json({
        section: {
            ...shapeSection(data, template),
            studentId: data.student_id,
        },
    });
});

module.exports = {
    listSections,
    saveSection,
};
