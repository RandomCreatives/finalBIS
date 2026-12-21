import {
    REPORT_CARD_CRITERIA,
    canonicalReportCardSubject,
    reportCardObjectivesFor,
    reportCardSubjectsForYear,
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

    test('canonicalReportCardSubject trims and passes unknown names through', () => {
        expect(canonicalReportCardSubject('  mAtHs ')).toBe('Mathematics');
        expect(canonicalReportCardSubject('Spelling')).toBe('Spelling');
        expect(canonicalReportCardSubject('')).toBe('');
        expect(canonicalReportCardSubject(null)).toBe('');
        expect(canonicalReportCardSubject(undefined)).toBe('');
    });
});
