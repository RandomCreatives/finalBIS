/**
 * Report-card attendance counts: per-student days absent (absent +
 * excused) and days late over the term range, from the homeroom
 * registers — feeds the Days absent / Days late rows of the Report
 * Card Work Habits table.
 */
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const { reset } = require('./helpers');
const request = require('./request');
const app = require('../app');
const { signToken } = require('../middleware/auth');

const SCHOOL = '0a5eae91-5307-4125-b24f-876bb3f529b8';
const YEAR = '9a6ff1d0-6d70-4a38-b6e7-c1f4f3dc63aa';
const CLASS = 'c0000000-0000-4000-8000-000000000001';
const OTHER_CLASS = 'c0000000-0000-4000-8000-000000000002';
const STU_A = 'a0000000-0000-4000-8000-000000000001';
const STU_B = 'a0000000-0000-4000-8000-000000000002';
const SUBJ = '5a000000-0000-4000-8000-000000000001';

const uuid = (kind, n) => `${kind}-0000-4000-8000-${String(n).padStart(12, '0')}`;

const user = (id, role, name) => ({
    id, school_id: SCHOOL, name, email: `${role}@school.et`,
    password_hash: '$2a$12$placeholderplaceholderplaceholderplaceholderplaceholder',
    role, is_active: true,
});
const ADMIN = user('b7180a79-119a-4dfb-9934-aa683058abf6', 'admin', 'Admin User');
const MAIN = user('82e61fbc-9942-415c-909c-f408360a2ef4', 'main_teacher', 'Ms. Mahilet');
const OUTSIDER = user('d2e61fbc-9942-415c-909c-f408360a2ef5', 'subject_teacher', 'Mr. Outsider');

let seq = 0;
const att = (studentId, date, status, { subjectId = null, classId = CLASS } = {}) => ({
    id: uuid('e0000000', (seq += 1)),
    school_id: SCHOOL,
    student_id: studentId,
    class_id: classId,
    subject_id: subjectId,
    date,
    status,
    marked_by: MAIN.id,
    created_at: `${date}T05:15:00.000Z`,
    updated_at: `${date}T05:15:00.000Z`,
});

const FROM = '2026-09-07';
const TO = '2026-12-18';
const countsPath = (params) => `/api/attendance/report-card-counts?${new URLSearchParams(params)}`;

const register = () => [
    // Student A in-term: 2 absent + 1 excused + 3 late (+ 1 present).
    att(STU_A, '2026-09-08', 'absent'),
    att(STU_A, '2026-09-09', 'absent'),
    att(STU_A, '2026-09-10', 'excused'),
    att(STU_A, '2026-09-11', 'late'),
    att(STU_A, '2026-09-14', 'late'),
    att(STU_A, '2026-09-15', 'late'),
    att(STU_A, '2026-09-16', 'present'),
    // Out of term range and subject-register rows must not count.
    att(STU_A, '2026-09-01', 'absent'),
    att(STU_A, '2026-12-21', 'late'),
    att(STU_A, '2026-09-17', 'absent', { subjectId: SUBJ }),
    // Another class's register must not leak in.
    att(STU_A, '2026-09-18', 'absent', { classId: OTHER_CLASS }),
    // Student B: a single late day.
    att(STU_B, '2026-10-05', 'late'),
    att(STU_B, '2026-10-06', 'present'),
];

const baseTables = (attendance) => ({
    schools: [{ id: SCHOOL, name: 'BIS NOC' }],
    users: [ADMIN, MAIN, OUTSIDER],
    academic_years: [{ id: YEAR, school_id: SCHOOL, name: '2026/2027', is_current: true }],
    terms: [],
    classes: [
        { id: CLASS, school_id: SCHOOL, name: 'Year 3 Blue' },
        { id: OTHER_CLASS, school_id: SCHOOL, name: 'Year 4 Red' },
    ],
    students: [
        { id: STU_A, school_id: SCHOOL, class_id: CLASS, name: 'Abel', admission_no: 'BIS-1', roll_num: 1, is_active: true },
        { id: STU_B, school_id: SCHOOL, class_id: CLASS, name: 'Bethlehem', admission_no: 'BIS-2', roll_num: 2, is_active: true },
    ],
    subjects: [{ id: SUBJ, school_id: SCHOOL, name: 'English' }],
    class_staff: [{
        id: uuid('f0000000', 1), academic_year_id: YEAR, school_id: SCHOOL,
        class_id: CLASS, user_id: MAIN.id, position: 'main',
    }],
    class_subjects: [],
    attendance,
});

beforeEach(() => { seq = 0; });

describe('report-card attendance counts', () => {
    test('counts absent+excused as days absent and late days, homeroom in-range only', async () => {
        reset(baseTables(register()));
        const res = await request(app)
            .get(countsPath({ classId: CLASS, from: FROM, to: TO }))
            .auth(signToken(ADMIN));

        assert.equal(res.status, 200);
        const byStudent = Object.fromEntries(res.body.counts.map((c) => [c.studentId, c]));
        assert.deepEqual(byStudent, {
            [STU_A]: { studentId: STU_A, absent: 3, late: 3 },
            [STU_B]: { studentId: STU_B, absent: 0, late: 1 },
        });
    });

    test('the class main teacher can read the counts', async () => {
        reset(baseTables(register()));
        const res = await request(app)
            .get(countsPath({ classId: CLASS, from: FROM, to: TO }))
            .auth(signToken(MAIN));

        assert.equal(res.status, 200);
        assert.equal(res.body.counts.length, 2);
    });

    test('staff with no attachment to the class are refused', async () => {
        reset(baseTables(register()));
        const res = await request(app)
            .get(countsPath({ classId: CLASS, from: FROM, to: TO }))
            .auth(signToken(OUTSIDER));

        assert.equal(res.status, 403);
    });

    test('missing or malformed dates are rejected', async () => {
        reset(baseTables(register()));
        const noDates = await request(app)
            .get(countsPath({ classId: CLASS }))
            .auth(signToken(ADMIN));
        assert.equal(noDates.status, 400);

        const badFrom = await request(app)
            .get(countsPath({ classId: CLASS, from: '07/09/2026', to: TO }))
            .auth(signToken(ADMIN));
        assert.equal(badFrom.status, 400);
    });
});
