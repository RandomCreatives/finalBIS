import {
    REPORT_CARD_CRITERIA,
    REPORT_CARD_NO_EXAM_SUBJECTS,
    REPORT_CARD_RATING_COLUMNS,
    REPORT_CARD_SUBJECT_PAGES,
    REPORT_CARD_WORK_HABIT_RATING_COLUMNS,
    canonicalReportCardSubject,
    reportCardCriteriaFor,
    reportCardEffortForPercentage,
    reportCardHasExam,
    reportCardObjectivesFor,
    reportCardSubjectKey,
    reportCardSubjectsForYear,
    reportCardWorkHabitCriteriaFor,
    reportCardWorkHabitsFor,
} from '../reportCardCriteria';

describe('reportCardCriteria (Year 3 + Year 4 criteria documents)', () => {
    test('Year 3 covers the ten subjects from the criteria document', () => {
        expect(reportCardSubjectsForYear(3).slice().sort()).toEqual([
            'Amharic',
            'Art',
            'English',
            'French',
            'Global Citizenship',
            'ICT',
            'Mathematics',
            'Music',
            'Physical Education',
            'Science',
        ]);
    });

    test('objective counts match the document per subject', () => {
        const counts = Object.fromEntries(
            reportCardSubjectsForYear(3).map((s) => [s, reportCardObjectivesFor(3, s).length]),
        );
        expect(counts).toEqual({
            English: 6,
            Mathematics: 6,
            Science: 5,
            'Global Citizenship': 8,
            Amharic: 5,
            Art: 3,
            ICT: 4,
            Music: 3,
            'Physical Education': 3,
            French: 4,
        });
    });

    test('spot-checks transcribed objective wording', () => {
        expect(reportCardObjectivesFor(3, 'English')[0])
            .toMatch(/sort words up to the third letter/i);
        expect(reportCardObjectivesFor(3, 'Science')[0])
            .toMatch(/shape and structure of different teeth/i);
        expect(reportCardObjectivesFor(3, 'Global Citizenship')[6])
            .toMatch(/UN Goodwill Ambassador/);
        expect(reportCardObjectivesFor(3, 'French')[0])
            .toMatch(/numbers from 0 to 20 in French/);
    });

    test('subject name aliases resolve to the canonical criteria', () => {
        expect(reportCardObjectivesFor(3, 'Maths'))
            .toEqual(reportCardObjectivesFor(3, 'Mathematics'));
        expect(reportCardObjectivesFor(3, 'IT'))
            .toEqual(reportCardObjectivesFor(3, 'ICT'));
        expect(reportCardObjectivesFor(3, 'PE'))
            .toEqual(reportCardObjectivesFor(3, 'Physical Education'));
        expect(reportCardObjectivesFor(3, '  mathematics '))
            .toEqual(REPORT_CARD_CRITERIA[3].Mathematics);
    });

    test('unknown subjects and unknown year levels return no objectives', () => {
        expect(reportCardObjectivesFor(3, 'Spelling')).toEqual([]);
        expect(reportCardObjectivesFor(4, 'Spelling')).toEqual([]);
        expect(reportCardObjectivesFor(5, 'English')).toEqual([]);
        expect(reportCardObjectivesFor(null, 'English')).toEqual([]);
        expect(reportCardSubjectsForYear(5)).toEqual([]);
    });

    test('Year 4 covers the same ten subjects with its own criteria', () => {
        expect(reportCardSubjectsForYear(4).slice().sort()).toEqual([
            'Amharic',
            'Art',
            'English',
            'French',
            'Global Citizenship',
            'ICT',
            'Mathematics',
            'Music',
            'Physical Education',
            'Science',
        ]);

        const counts = Object.fromEntries(
            reportCardSubjectsForYear(4).map((s) => [s, reportCardObjectivesFor(4, s).length]),
        );
        expect(counts).toEqual({
            English: 6,
            Mathematics: 6,
            Science: 5,
            'Global Citizenship': 4,
            Amharic: 4,
            Art: 3,
            ICT: 4,
            Music: 3,
            'Physical Education': 2,
            French: 5,
        });

        expect(reportCardObjectivesFor(4, 'Mathematics')[0])
            .toMatch(/compare and order 4-digit numbers/);
        expect(reportCardObjectivesFor(4, 'Science')[3])
            .toMatch(/main functions of the skeleton/);
        expect(reportCardObjectivesFor(4, 'Music')[0])
            .toMatch(/basic concept of harmony/);
        expect(reportCardObjectivesFor(4, 'French')[2])
            .toMatch(/pencil case/);
        expect(reportCardObjectivesFor(4, 'ICT')[0])
            .toMatch(/combine text and images/);
        // Year 4 criteria are their own document — not the Year 3 lists.
        expect(reportCardObjectivesFor(4, 'English'))
            .not.toEqual(reportCardObjectivesFor(3, 'English'));
    });

    test('work habits are configured for Year 3 and Year 4', () => {
        const habits3 = reportCardWorkHabitsFor(3);
        expect(habits3).toHaveLength(10);
        expect(habits3).toContain('Listens attentively during instruction.');
        expect(habits3).toContain('Treats other students with kindness and respect.');

        const habits4 = reportCardWorkHabitsFor(4);
        expect(habits4).toHaveLength(10);
        expect(habits4).toContain('Listens attentively during instruction.');
        // Year 4 document spells this one with an "s".
        expect(habits4).toContain('Work space and materials are neat and organised.');

        expect(reportCardWorkHabitsFor(5)).toEqual([]);
        expect(reportCardWorkHabitsFor(null)).toEqual([]);
    });

    test('criteria entries carry the stable IDs the backend validates', () => {
        const english3 = reportCardCriteriaFor(3, 'English');
        expect(english3.map((e) => e.id)).toEqual([
            'y3-english-01', 'y3-english-02', 'y3-english-03',
            'y3-english-04', 'y3-english-05', 'y3-english-06',
        ]);
        expect(english3.map((e) => e.text)).toEqual(reportCardObjectivesFor(3, 'English'));

        // Aliases keep the canonical subject slug in the ID.
        expect(reportCardCriteriaFor(4, 'PE').map((e) => e.id)).toEqual([
            'y4-physical_education-01', 'y4-physical_education-02',
        ]);
        expect(reportCardCriteriaFor(3, 'Global Citizenship')[0].id).toBe('y3-global_citizenship-01');
        expect(reportCardCriteriaFor(5, 'English')).toEqual([]);
    });

    test('work habit entries use the work_habits section IDs', () => {
        const habits = reportCardWorkHabitCriteriaFor(4);
        expect(habits).toHaveLength(10);
        expect(habits[0].id).toBe('y4-work_habits-01');
        expect(habits[9].id).toBe('y4-work_habits-10');
        expect(habits.map((e) => e.text)).toEqual(reportCardWorkHabitsFor(4));
        expect(reportCardWorkHabitCriteriaFor(5)).toEqual([]);
    });

    test('reportCardSubjectKey matches the backend subject keys', () => {
        expect(reportCardSubjectKey('English')).toBe('english');
        expect(reportCardSubjectKey('Maths')).toBe('mathematics');
        expect(reportCardSubjectKey('Physical Education')).toBe('physical_education');
        expect(reportCardSubjectKey('Global Citizenship')).toBe('global_citizenship');
        expect(reportCardSubjectKey('Work Habits & Social Skills')).toBe('work_habits');
    });

    test('effort is derived from exam percentage bands', () => {
        expect(reportCardEffortForPercentage(100)).toBe('E');
        expect(reportCardEffortForPercentage(86)).toBe('E');
        expect(reportCardEffortForPercentage(85)).toBe('G');
        expect(reportCardEffortForPercentage(76)).toBe('G');
        expect(reportCardEffortForPercentage(75)).toBe('S');
        expect(reportCardEffortForPercentage(60)).toBe('S');
        expect(reportCardEffortForPercentage(59)).toBe('N');
        expect(reportCardEffortForPercentage(0)).toBe('N');
        expect(reportCardEffortForPercentage('85')).toBe('G');
        expect(reportCardEffortForPercentage(null)).toBeNull();
        expect(reportCardEffortForPercentage(undefined)).toBeNull();
        expect(reportCardEffortForPercentage('')).toBeNull();
        expect(reportCardEffortForPercentage('abc')).toBeNull();
    });

    test('Art, Music, PE and ICT have no exam; other subjects do', () => {
        expect([...REPORT_CARD_NO_EXAM_SUBJECTS].sort()).toEqual([
            'Art', 'ICT', 'Music', 'Physical Education',
        ]);
        expect(reportCardHasExam('Art')).toBe(false);
        expect(reportCardHasExam('Music')).toBe(false);
        expect(reportCardHasExam('Physical Education')).toBe(false);
        expect(reportCardHasExam('PE')).toBe(false);
        expect(reportCardHasExam('ICT')).toBe(false);
        expect(reportCardHasExam('IT')).toBe(false);
        expect(reportCardHasExam('English')).toBe(true);
        expect(reportCardHasExam('Mathematics')).toBe(true);
        expect(reportCardHasExam('French')).toBe(true);
        expect(reportCardHasExam('Work Habits & Social Skills')).toBe(true);
    });

    test('print pages follow the document order (Work Habits above English first)', () => {
        expect(REPORT_CARD_SUBJECT_PAGES.slice(0, 4).map((page) => page.subjects)).toEqual([
            ['English'],
            ['Mathematics', 'Science'],
            ['Global Citizenship', 'Art', 'Amharic'],
            ['ICT', 'French', 'Music', 'Physical Education'],
        ]);
        expect(REPORT_CARD_SUBJECT_PAGES[0].workHabits).toBe(true);
        expect(REPORT_CARD_SUBJECT_PAGES[4]).toMatchObject({
            subjects: ['History', 'Geography'],
            onlyWithMarks: true,
        });
    });

    test('rating columns match the documents (WT/WW/WA subjects, P/G/S/N work habits)', () => {
        expect(REPORT_CARD_RATING_COLUMNS).toEqual(['WT', 'WW', 'WA']);
        expect(REPORT_CARD_WORK_HABIT_RATING_COLUMNS).toEqual(['P', 'G', 'S', 'N']);
    });

    test('canonicalReportCardSubject trims and passes unknown names through', () => {
        expect(canonicalReportCardSubject('  mAtHs ')).toBe('Mathematics');
        expect(canonicalReportCardSubject('Spelling')).toBe('Spelling');
        expect(canonicalReportCardSubject('')).toBe('');
        expect(canonicalReportCardSubject(null)).toBe('');
        expect(canonicalReportCardSubject(undefined)).toBe('');
    });
});
