const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const { reset, rowsOf, supabaseStub, missingTableError } = require('./helpers');
const request = require('./request');
const app = require('../app');
const { signToken } = require('../middleware/auth');
const { getReportCardTemplate, getReportCardSubject } = require('../config/reportCardCriteria');

const SCHOOL = '0a5eae91-5307-4125-b24f-876bb3f529b8';
const TERM_1 = '6b2f4d08-3b7a-4a5e-9d2c-1f8e6a4b0c93';
const ACADEMIC_YEAR = 'f1c9d3e2-4b7a-4c81-9d6e-5a2f8b3c1d40';
const CLASS_Y3 = '713bfeaa-d141-44f0-864a-cee594efb105';
const CLASS_Y4 = '2c4e6a80-1f3d-4b5c-8e7a-9d0f1b2c3e45';
const CLASS_Y5 = 'd76f2027-0e2b-4e65-9937-c2705ddf0314';
const STU_Y3 = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const STU_Y3_INACTIVE = 'd4e5f6a7-b8c9-4d0e-8f2a-3b4c5d6e7f89';
const STU_Y4 = 'b2c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d6e';

const user = (id, role, name) => ({
    id,
    school_id: SCHOOL,
    name,
    email: `${name.toLowerCase()}@school.et`,
    password_hash: '$2a$12$x',
    role,
    is_active: true,
});

const ADMIN = user('b7180a79-119a-4dfb-9934-aa683058abf6', 'admin', 'Admin');
const MAIN = user('82e61fbc-9942-415c-909c-f408360a2ef4', 'main_teacher', 'Meron');
const SUBJECT = user('343d1a63-716b-492c-88ca-f466c50aea97', 'subject_teacher', 'Dawit');
const SUBJECT_Y4 = user('b7a7809e-0f0c-4d5a-8f10-6b7c8d9e0f12', 'subject_teacher', 'Mekdes');
const NURSE = user('c8a9810f-1b2c-4d5e-8f10-6b7c8d9e0f13', 'nurse', 'Selam');
const OTHER = user('d9b0921a-2c3d-4e6f-9a10-6b7c8d9e0f14', 'assistant_teacher', 'Tesfaye');
const tokenFor = (account) => signToken(account);

const tables = () => ({
    users: [ADMIN, MAIN, SUBJECT, SUBJECT_Y4, NURSE, OTHER],
    academic_years: [{
        id: ACADEMIC_YEAR, school_id: SCHOOL, name: '2026-27', is_current: true,
    }],
    classes: [
        { id: CLASS_Y3, school_id: SCHOOL, name: 'Year 3 - Blue', year_level: 3 },
        { id: CLASS_Y4, school_id: SCHOOL, name: 'Year 4 - Green', year_level: 4 },
        { id: CLASS_Y5, school_id: SCHOOL, name: 'Year 5 - Blue', year_level: 5 },
    ],
    terms: [{ id: TERM_1, school_id: SCHOOL, academic_year_id: ACADEMIC_YEAR, name: 'Term 1' }],
    class_staff: [{
        id: 'main-seat-year-3',
        school_id: SCHOOL,
        academic_year_id: ACADEMIC_YEAR,
        class_id: CLASS_Y3,
        user_id: MAIN.id,
        position: 'main',
    }],
    subjects: [
        { id: 'subject-english', school_id: SCHOOL, name: 'English', code: 'ENG' },
        { id: 'subject-maths', school_id: SCHOOL, name: 'Mathematics', code: 'MATH' },
        { id: 'subject-science', school_id: SCHOOL, name: 'Science', code: 'SCI' },
    ],
    class_subjects: [
        { id: 'assignment-english-y3', school_id: SCHOOL, academic_year_id: ACADEMIC_YEAR, class_id: CLASS_Y3, subject_id: 'subject-english', teacher_id: SUBJECT.id },
        { id: 'assignment-maths-y3', school_id: SCHOOL, academic_year_id: ACADEMIC_YEAR, class_id: CLASS_Y3, subject_id: 'subject-maths', teacher_id: MAIN.id },
        { id: 'assignment-english-y4', school_id: SCHOOL, academic_year_id: ACADEMIC_YEAR, class_id: CLASS_Y4, subject_id: 'subject-english', teacher_id: SUBJECT_Y4.id },
    ],
    students: [
        { id: STU_Y3, school_id: SCHOOL, name: 'Abel Tesfaye', admission_no: 'BIS-301', roll_num: 1, class_id: CLASS_Y3, is_active: true },
        { id: STU_Y3_INACTIVE, school_id: SCHOOL, name: 'Inactive Kid', admission_no: 'BIS-302', roll_num: 2, class_id: CLASS_Y3, is_active: false },
        { id: STU_Y4, school_id: SCHOOL, name: 'Bethlehem Adera', admission_no: 'BIS-401', roll_num: 1, class_id: CLASS_Y4, is_active: true },
    ],
    report_card_sections: [],
});

beforeEach(() => {
    reset(tables());
    supabaseStub._rpc = {};
});

const getSections = (classId, token = tokenFor(ADMIN)) => request(app)
    .get(`/api/report-cards/sections?classId=${classId}&termId=${TERM_1}`)
    .auth(token);

const saveSection = (payload, token = tokenFor(ADMIN)) => request(app)
    .put('/api/report-cards/sections')
    .auth(token)
    .send(payload);

const payloadFor = (overrides = {}) => ({
    classId: CLASS_Y3,
    studentId: STU_Y3,
    termId: TERM_1,
    subjectName: 'English',
    ratings: { 'y3-english-01': 'WT' },
    effort: 'E',
    targets: 'Keep reading daily.',
    ...overrides,
});

describe('Report Card criteria sections', () => {
    test('admin lists an empty class and term with the Year 3 template', async () => {
        const res = await getSections(CLASS_Y3);

        assert.equal(res.status, 200);
        assert.equal(res.body.class.yearLevel, 3);
        assert.equal(res.body.term.id, TERM_1);
        assert.deepEqual(res.body.sections, []);
    });

    test('admin saves ticks, effort and targets; they come back on the list with a criteria snapshot', async () => {
        const res = await saveSection(payloadFor());

        assert.equal(res.status, 200);
        assert.equal(res.body.section.subjectKey, 'english');
        assert.equal(res.body.section.ratedCount, 1);
        assert.equal(res.body.section.complete, false);
        assert.equal(res.body.section.effort, 'E');
        assert.equal(res.body.section.targets, 'Keep reading daily.');
        assert.equal(res.body.section.ratings['y3-english-01'], 'WT');
        assert.equal(res.body.section.ratings['y3-english-02'], null);

        const stored = rowsOf('report_card_sections');
        assert.equal(stored.length, 1);
        assert.equal(stored[0].criteria_snapshot.length, getReportCardSubject(3, 'English').criteria.length);
        assert.equal(stored[0].template_version, getReportCardTemplate(3).version);

        const list = await getSections(CLASS_Y3);
        assert.equal(list.status, 200);
        assert.equal(list.body.sections.length, 1);
        assert.equal(list.body.sections[0].studentId, STU_Y3);
        assert.equal(list.body.sections[0].ratings['y3-english-01'], 'WT');
    });

    test('saving the same student and subject twice upserts a single row', async () => {
        await saveSection(payloadFor());
        const res = await saveSection(payloadFor({ ratings: { 'y3-english-01': 'WA', 'y3-english-03': 'WW' } }));

        assert.equal(res.status, 200);
        assert.equal(rowsOf('report_card_sections').length, 1);
        assert.equal(res.body.section.ratings['y3-english-01'], 'WA');
        assert.equal(res.body.section.ratedCount, 2);
    });

    test('a fully ticked section is complete', async () => {
        const ratings = Object.fromEntries(
            getReportCardSubject(3, 'English').criteria.map(({ id }) => [id, 'WA']),
        );
        const res = await saveSection(payloadFor({ ratings }));

        assert.equal(res.status, 200);
        assert.equal(res.body.section.ratedCount, 6);
        assert.equal(res.body.section.complete, true);
    });

    test('unknown criteria, bad tick values and bad effort are rejected', async () => {
        const unknown = await saveSection(payloadFor({ ratings: { 'y3-english-99': 'WT' } }));
        assert.equal(unknown.status, 400);

        const badTick = await saveSection(payloadFor({ ratings: { 'y3-english-01': 'XX' } }));
        assert.equal(badTick.status, 400);
        assert.match(badTick.body.message, /WT, WW, WA/);

        const badEffort = await saveSection(payloadFor({ effort: 'Z' }));
        assert.equal(badEffort.status, 400);

        assert.equal(rowsOf('report_card_sections').length, 0);
    });

    test('the Maths alias resolves to the Mathematics section', async () => {
        const res = await saveSection(payloadFor({
            subjectName: 'Maths',
            ratings: { 'y3-mathematics-02': 'WW' },
        }));

        assert.equal(res.status, 200);
        assert.equal(res.body.section.subjectKey, 'mathematics');
        assert.equal(res.body.section.subjectName, 'Mathematics');
    });

    test('subject teachers save only the subjects assigned to them in the class', async () => {
        const own = await saveSection(payloadFor(), tokenFor(SUBJECT));
        assert.equal(own.status, 200);

        const other = await saveSection(payloadFor({
            subjectName: 'Mathematics',
            ratings: { 'y3-mathematics-01': 'WW' },
        }), tokenFor(SUBJECT));
        assert.equal(other.status, 403);
        assert.match(other.body.message, /not assigned to teach Mathematics/);
    });

    test('the main teacher saves subjects they actually teach in their homeroom, not others', async () => {
        const own = await saveSection(payloadFor({
            subjectName: 'Mathematics',
            ratings: { 'y3-mathematics-01': 'WT' },
        }), tokenFor(MAIN));
        assert.equal(own.status, 200);

        const notOwn = await saveSection(payloadFor(), tokenFor(MAIN));
        assert.equal(notOwn.status, 403);
        assert.match(notOwn.body.message, /not assigned to teach English/);
    });

    test('work habits can be saved by the homeroom main teacher', async () => {
        const res = await saveSection(payloadFor({
            subjectName: 'Work Habits & Social Skills',
            ratings: { 'y3-work_habits-01': 'P', 'y3-work_habits-05': 'S' },
        }), tokenFor(MAIN));

        assert.equal(res.status, 200);
        assert.equal(res.body.section.subjectKey, 'work_habits');
        assert.equal(res.body.section.ratedCount, 2);
        assert.equal(res.body.section.totalCount, 10);
        assert.equal(res.body.section.ratings['y3-work_habits-01'], 'P');

        // Subject ticks (WT/WW/WA) are not valid on the P/G/S/N work-habits scale.
        const wrongScale = await saveSection(payloadFor({
            subjectName: 'Work Habits & Social Skills',
            ratings: { 'y3-work_habits-01': 'WW' },
        }), tokenFor(MAIN));
        assert.equal(wrongScale.status, 400);
        assert.match(wrongScale.body.message, /P, G, S, N/);
    });

    test('teaching staff can list only their own classes; other staff preview read-only', async () => {
        assert.equal((await getSections(CLASS_Y3, tokenFor(SUBJECT))).status, 200);

        const borrowed = await getSections(CLASS_Y4, tokenFor(SUBJECT));
        assert.equal(borrowed.status, 403);
        assert.match(borrowed.body.message, /not one of yours/);

        const detached = await getSections(CLASS_Y3, tokenFor(OTHER));
        assert.equal(detached.status, 403);

        assert.equal((await getSections(CLASS_Y4, tokenFor(NURSE))).status, 200);

        const nurseSave = await saveSection(payloadFor(), tokenFor(NURSE));
        assert.equal(nurseSave.status, 403);
    });

    test('students outside the class and inactive students cannot be saved', async () => {
        const wrongClass = await saveSection(payloadFor({ studentId: STU_Y4 }));
        assert.equal(wrongClass.status, 400);
        assert.match(wrongClass.body.message, /not enrolled/);

        const inactive = await saveSection(payloadFor({ studentId: STU_Y3_INACTIVE }));
        assert.equal(inactive.status, 400);
        assert.match(inactive.body.message, /Inactive students/);
    });

    test('unsupported class years are rejected instead of using another year template', async () => {
        const res = await getSections(CLASS_Y5);
        assert.equal(res.status, 400);
        assert.match(res.body.message, /Year 3 and Year 4 only/);
    });

    test('a missing migration reports the required setup instead of a generic server error', async () => {
        reset(tables(), {
            errors: { report_card_sections: missingTableError('report_card_sections') },
        });
        const res = await getSections(CLASS_Y3);

        assert.equal(res.status, 503);
        assert.match(res.body.message, /038_report_card_sections\.sql/);
    });
});
