import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from '../theme';
import ReportCards from '../pages/ReportCards';
import {
    academicYearApi, assignmentApi, attendanceApi, classApi, marksheetApi, reportCardApi, studentApi, subjectApi, termApi,
} from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import {
    createReportCardPdf, createReportCardPdfZip, downloadBlob,
    reportCardClassZipFilename, reportCardStudentPdfFilename,
} from '../utils/reportCardPdf';
import { clearApiCache } from '../hooks/useApi';
import { buildReportCards, gradeFor } from '../utils/reportCards';

jest.mock('../auth/AuthContext', () => ({
    useAuth: jest.fn(),
}));

jest.mock('../utils/reportCardPdf', () => ({
    createReportCardPdf: jest.fn(),
    createReportCardPdfZip: jest.fn(),
    downloadBlob: jest.fn(),
    reportCardStudentPdfFilename: jest.fn((student) => `${student.name}.pdf`),
    reportCardClassZipFilename: jest.fn(() => 'Report-Cards.zip'),
}));

jest.mock('../api/endpoints', () => ({
    academicYearApi: { list: jest.fn() },
    assignmentApi: { subjects: jest.fn() },
    attendanceApi: { reportCardCounts: jest.fn() },
    classApi: { list: jest.fn() },
    marksheetApi: { list: jest.fn() },
    reportCardApi: { sections: jest.fn(), saveSection: jest.fn() },
    settlingInApi: { classReport: jest.fn(), saveSection: jest.fn() },
    studentApi: { list: jest.fn() },
    subjectApi: { list: jest.fn() },
    termApi: { list: jest.fn(), current: jest.fn() },
}));

const CLASS_A = 'class-a';
const TERM_1 = 'term-1';

const STUDENTS = [
    { id: 'st-1', name: 'Abel Tesfaye', admissionNo: 'BIS-101', rollNum: 2 },
    { id: 'st-2', name: 'Bethlehem Adera', admissionNo: 'BIS-102', rollNum: 1 },
];

const SUBJECTS = [
    { id: 'sub-eng', name: 'English', code: 'ENG' },
    { id: 'sub-amh', name: 'Amharic', code: 'AMH' },
];

const MARKSHEETS = [
    {
        id: 'm1', marks: 85, maxMarks: 100, percentage: 85, grade: 'A',
        student: { id: 'st-1' }, subject: { id: 'sub-eng' },
    },
    {
        id: 'm2', marks: 70, maxMarks: 100, percentage: 70, grade: 'B+',
        student: { id: 'st-1' }, subject: { id: 'sub-amh' },
    },
    {
        id: 'm3', marks: 40, maxMarks: 100, percentage: 40, grade: 'D',
        student: { id: 'st-2' }, subject: { id: 'sub-eng' },
    },
];

const renderPage = ({
    user = { id: 'u-admin', name: 'Mr. Mike', role: 'admin' },
} = {}) => {
    useAuth.mockReturnValue({ user });
    return render(
        <ThemeProvider>
            <BrowserRouter>
                <ReportCards />
            </BrowserRouter>
        </ThemeProvider>,
    );
};

beforeEach(() => {
    jest.clearAllMocks();
    // useApi caches responses in module state across tests in this file;
    // clear it so each test really fetches through the mocks.
    clearApiCache();
    classApi.list.mockResolvedValue([{
        id: CLASS_A,
        name: 'Year 3 - Blue',
        yearLevel: 3,
        mainTeacher: { id: 'u-main', name: 'Main Teacher' },
    }]);
    subjectApi.list.mockResolvedValue(SUBJECTS);
    studentApi.list.mockResolvedValue(STUDENTS);
    marksheetApi.list.mockResolvedValue(MARKSHEETS);
    termApi.list.mockResolvedValue([{
        id: TERM_1, name: 'Term 1', isCurrent: true, startsOn: '2026-09-07', endsOn: '2026-12-18',
    }]);
    // Bethlehem (st-2): 3 days absent, 2 late over the term; Abel: 1 absent.
    attendanceApi.reportCardCounts.mockResolvedValue({
        counts: [
            { studentId: 'st-2', absent: 3, late: 2 },
            { studentId: 'st-1', absent: 1, late: 0 },
        ],
    });
    termApi.current.mockResolvedValue({ term: { id: TERM_1, name: 'Term 1' }, currentWeek: 1 });
    academicYearApi.list.mockResolvedValue([{ id: 'yr', name: '2026/2027', isCurrent: true }]);
    assignmentApi.subjects.mockResolvedValue([]);
    reportCardApi.sections.mockResolvedValue({ sections: [] });
    createReportCardPdf.mockResolvedValue(new Blob(['student-pdf'], { type: 'application/pdf' }));
    createReportCardPdfZip.mockResolvedValue(new Blob(['class-zip'], { type: 'application/zip' }));
    reportCardStudentPdfFilename.mockImplementation((student) => `${student.name}.pdf`);
    reportCardClassZipFilename.mockImplementation(() => 'Report-Cards.zip');
    reportCardApi.saveSection.mockImplementation((payload) => Promise.resolve({
        section: {
            studentId: payload.studentId,
            subjectKey: 'english',
            subjectName: payload.subjectName,
            ratings: payload.ratings,
            criteriaSnapshot: [],
            effort: payload.effort,
            targets: payload.targets,
            ratedCount: 0,
            totalCount: 6,
            complete: false,
        },
    }));
});

describe('buildReportCards', () => {
    test('groups finals per student, averages on the school scale, roll order wins', () => {
        const cards = buildReportCards(STUDENTS, SUBJECTS, MARKSHEETS);

        // Roll 1 (Bethlehem) first even though she came second in the array.
        expect(cards.map((c) => c.student.id)).toEqual(['st-2', 'st-1']);

        const abel = cards.find((c) => c.student.id === 'st-1');
        expect(abel.subjectsScored).toBe(2);
        expect(abel.average).toBe(77.5);
        expect(abel.overallGrade).toBe('B+');

        // Bethlehem: only English saved — average counts just that one.
        const bethlehem = cards.find((c) => c.student.id === 'st-2');
        expect(bethlehem.subjectsScored).toBe(1);
        expect(bethlehem.average).toBe(40);
        expect(bethlehem.overallGrade).toBe('D');
        // Amharic cell stays blank.
        expect(bethlehem.rows.find((r) => r.subject.id === 'sub-amh').percentage).toBeNull();

        // A student with nothing saved gets no average — never a made-up zero.
        const blank = buildReportCards([{ id: 'st-9', name: 'New pupil' }], SUBJECTS, []);
        expect(blank[0].average).toBeNull();
        expect(blank[0].overallGrade).toBeNull();
    });

    test('the grade scale matches the server', () => {
        expect(gradeFor(95)).toBe('A+');
        expect(gradeFor(84)).toBe('A');
        expect(gradeFor(72)).toBe('B+');
        expect(gradeFor(61)).toBe('B');
        expect(gradeFor(51)).toBe('C');
        expect(gradeFor(42)).toBe('D');
        expect(gradeFor(10)).toBe('F');
    });
});

describe('Report cards page', () => {
    test('main teachers land on Settling In but can switch to the Report Card', async () => {
        useAuth.mockReturnValue({ user: { id: 'u-main', name: 'Main Teacher', role: 'main_teacher' } });
        render(
            <ThemeProvider>
                <BrowserRouter>
                    <ReportCards />
                </BrowserRouter>
            </ThemeProvider>,
        );

        const termReport = screen.getByRole('button', { name: 'Report Card' });
        expect(termReport).not.toBeDisabled();
        expect(screen.getByRole('button', { name: 'Settling In Report' })).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(termReport);
        expect(await screen.findByTestId('report-class-select')).toBeInTheDocument();
    });

    test('subject teachers can open the BIS preview with Year 3 criteria and assigned teacher names', async () => {
        assignmentApi.subjects.mockResolvedValue({
            assignments: [
                { subject: { id: 'sub-eng', name: 'English' }, teacher: { id: 'u-em', name: 'Mr Emmanuel Mushi' } },
            ],
        });
        renderPage({ user: { id: 'u-subject', name: 'Subject Teacher', role: 'subject_teacher' } });

        // Report Card is theirs to open; Settling In stays off this page for them.
        expect(screen.getByRole('button', { name: 'Report Card' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.queryByRole('button', { name: 'Settling In Report' })).not.toBeInTheDocument();

        fireEvent.mouseDown(within(screen.getByTestId('report-class-select')).getByRole('combobox'));
        fireEvent.click(await screen.findByRole('option', { name: 'Year 3 - Blue' }));
        await screen.findByTestId('report-summary-grid');

        fireEvent.click(within(screen.getByTestId('report-view-toggle')).getByText('BIS preview'));

        const preview = await screen.findByTestId('bis-report-preview');
        // Real Year 3 criteria from the criteria document.
        expect(within(preview).getAllByText(/To sort words up to the third letter/).length).toBeGreaterThan(0);
        expect(within(preview).getAllByText(/To read, represent and round three-digit numbers/).length).toBeGreaterThan(0);
        expect(within(preview).getAllByText(/WORK HABITS AND SOCIAL SKILLS/).length).toBeGreaterThan(0);
        expect(within(preview).getAllByText(/Listens attentively during instruction\./).length).toBeGreaterThan(0);
        // ...with the assigned teacher's name instead of the placeholder,
        // and no placeholder objective rows for configured subjects.
        await waitFor(() => expect(preview.textContent).toContain('Teacher: Mr Emmanuel Mushi'));
        expect(preview.textContent).not.toContain('Principal-defined learning objective will appear here');
    });

    test('BIS preview uses Year 4 criteria for a Year 4 class', async () => {
        classApi.list.mockResolvedValue([
            { id: CLASS_A, name: 'Year 3 - Blue', yearLevel: 3, mainTeacher: { id: 'u-main', name: 'Main Teacher' } },
            { id: 'class-b', name: 'Year 4 - Blue', yearLevel: 4, mainTeacher: { id: 'u-main-4', name: 'Year 4 Teacher' } },
        ]);
        renderPage();

        fireEvent.mouseDown(within(screen.getByTestId('report-class-select')).getByRole('combobox'));
        fireEvent.click(await screen.findByRole('option', { name: 'Year 4 - Blue' }));
        await screen.findByTestId('report-summary-grid');

        fireEvent.click(within(screen.getByTestId('report-view-toggle')).getByText('BIS preview'));

        const preview = await screen.findByTestId('bis-report-preview');
        // Objectives render on the printed pages.
        expect(within(preview).getAllByText(/To read, write, compare and order 4-digit numbers/).length).toBeGreaterThan(0);
        expect(within(preview).getAllByText(/basic concept of harmony/).length).toBeGreaterThan(0);
        expect(within(preview).getAllByText(/identify common items found in a pencil case/i).length).toBeGreaterThan(0);
        expect(within(preview).getAllByText(/WORK HABITS AND SOCIAL SKILLS/).length).toBeGreaterThan(0);
        // Year 4 is fully configured now — no placeholder objective rows,
        // and no Year 3-only wording leaks in.
        expect(preview.textContent).not.toContain('Principal-defined learning objective will appear here');
        expect(preview.textContent).not.toContain('sort words up to the third letter');
    });

    test('non-teaching staff can also open the Report Card views', async () => {
        renderPage({ user: { id: 'u-nurse', name: 'Nurse', role: 'nurse' } });

        // Report Card is activated for every signed-in staff member;
        // Settling In stays admin + main-teacher on this page.
        expect(screen.getByRole('button', { name: 'Report Card' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.queryByRole('button', { name: 'Settling In Report' })).not.toBeInTheDocument();
        expect(await screen.findByTestId('report-class-select')).toBeInTheDocument();
    });

    test('asks for a class, then shows the summary grid', async () => {
        renderPage();
        expect(screen.getByText(/Choose a class to build/)).toBeInTheDocument();

        fireEvent.mouseDown(within(screen.getByTestId('report-class-select')).getByRole('combobox'));
        fireEvent.click(await screen.findByRole('option', { name: 'Year 3 - Blue' }));

        const grid = await screen.findByTestId('report-summary-grid');
        expect(within(grid).getByText('Abel Tesfaye')).toBeInTheDocument();
        expect(within(grid).getByText('85% · A')).toBeInTheDocument();
        expect(within(grid).getByText('77.5%')).toBeInTheDocument();
        // marksheets scoped to class + current term
        expect(marksheetApi.list).toHaveBeenCalledWith({ classId: CLASS_A, termId: TERM_1 });
    });

    test('print view renders one sheet per student and the button calls print', async () => {
        const printSpy = jest.spyOn(window, 'print').mockImplementation(() => {});
        renderPage();

        fireEvent.mouseDown(within(screen.getByTestId('report-class-select')).getByRole('combobox'));
        fireEvent.click(await screen.findByRole('option', { name: 'Year 3 - Blue' }));
        await screen.findByTestId('report-summary-grid');

        fireEvent.click(within(screen.getByTestId('report-view-toggle')).getByText('Print cards'));

        const area = await screen.findByTestId('report-print-area');
        expect(within(area).getByTestId('report-card-st-1')).toBeInTheDocument();
        expect(within(area).getByTestId('report-card-st-2')).toBeInTheDocument();

        const abelCard = within(area).getByTestId('report-card-st-1');
        expect(within(abelCard).getByText(/TERM 1 REPORT CARD/)).toBeInTheDocument();
        expect(within(abelCard).getByText(/BIS-101/)).toBeInTheDocument();
        expect(within(abelCard).getByText(/Class teacher's comment/)).toBeInTheDocument();

        fireEvent.click(screen.getByTestId('print-cards-button'));
        expect(printSpy).toHaveBeenCalled();
        printSpy.mockRestore();
    });

    test('teaching staff load only their own classes', async () => {
        renderPage({ user: { id: 'u-subject', name: 'Subject Teacher', role: 'subject_teacher' } });

        await screen.findByTestId('report-class-select');
        await waitFor(() => expect(classApi.list).toHaveBeenCalledWith({ mine: 'true' }));
    });

    test('an embedded initialClass opens that class straight away', async () => {
        useAuth.mockReturnValue({ user: { id: 'u-admin', name: 'Admin', role: 'admin' } });
        render(
            <ThemeProvider>
                <BrowserRouter>
                    <ReportCards initialClass={{
                        id: CLASS_A, name: 'Year 3 - Blue', yearLevel: 3,
                        mainTeacher: { id: 'u-main', name: 'Main Teacher' },
                    }} />
                </BrowserRouter>
            </ThemeProvider>,
        );

        const grid = await screen.findByTestId('report-summary-grid');
        expect(within(grid).getByText('Abel Tesfaye')).toBeInTheDocument();
    });

    test('saved ticks print as ✓ ticks and pre-fill the editor', async () => {
        // Preview defaults to the first card in roll order (Bethlehem, st-2).
        reportCardApi.sections.mockResolvedValue({
            sections: [{
                studentId: 'st-2',
                subjectKey: 'english',
                subjectName: 'English',
                ratings: { 'y3-english-01': 'WA', 'y3-english-02': 'WW' },
                criteriaSnapshot: [],
                effort: 'G',
                targets: 'Read at home every day.',
                ratedCount: 2,
                totalCount: 6,
                complete: false,
            }],
        });
        renderPage();

        fireEvent.mouseDown(within(screen.getByTestId('report-class-select')).getByRole('combobox'));
        fireEvent.click(await screen.findByRole('option', { name: 'Year 3 - Blue' }));
        await screen.findByTestId('report-summary-grid');

        fireEvent.click(within(screen.getByTestId('report-view-toggle')).getByText('BIS preview'));

        const preview = await screen.findByTestId('bis-report-preview');
        await waitFor(() => expect(preview.textContent).toContain('✓'));
        expect(preview.textContent).toContain('Effort: G');
        expect(preview.textContent).toContain('Exam: 40 %');
        expect(preview.textContent).toContain('Targets: Read at home every day.');

        // Document layout: student's-name header and school script footer on
        // every page, Work Habits (P/G/S/N) above English, no summary cover.
        expect(preview.textContent).toMatch(/Student’s Name:\s*Bethlehem Adera/);
        expect(preview.textContent).toContain('British International School, Addis Ababa');
        expect(preview.textContent).toContain('Rating scale:');
        expect(preview.textContent).toContain('Pleasing (P)');
        // Days absent/late come from the term's attendance registers.
        await waitFor(() => expect(attendanceApi.reportCardCounts).toHaveBeenCalledWith(expect.objectContaining({
            classId: CLASS_A, from: '2026-09-07', to: '2026-12-18',
        })));
        await waitFor(() => expect(preview.textContent).toContain('Days absent: 3'));
        expect(preview.textContent).toContain('Days late: 2');
        expect(preview.textContent).not.toContain('TERM 1 REPORT CARD');
        const workHabitsAt = preview.textContent.indexOf('WORK HABITS AND SOCIAL SKILLS');
        expect(workHabitsAt).toBeGreaterThan(-1);
        expect(workHabitsAt).toBeLessThan(preview.textContent.indexOf('Mathematics'));
        expect(workHabitsAt).toBeLessThan(preview.textContent.indexOf('English'));

        // The Assess workspace pre-fills from the same saved ticks.
        fireEvent.click(within(screen.getByTestId('bis-mode-toggle')).getByText('Assess'));
        const editor = within(await screen.findByTestId('criteria-editor-english'));
        expect(editor.getByRole('button', { name: /Working Above for To sort words/ }))
            .toHaveAttribute('aria-pressed', 'true');
        expect(editor.getByRole('button', { name: /Working Within for To write their own non-fiction/ }))
            .toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByTestId('report-card-progress-table')).toBeInTheDocument();
    });

    test('a teacher ticks an objective, adds a target and saves the section', async () => {
        assignmentApi.subjects.mockResolvedValue({
            assignments: [
                { subject: { id: 'sub-eng', name: 'English' }, teacher: { id: 'u-subject', name: 'Subject Teacher' } },
            ],
        });
        renderPage({ user: { id: 'u-subject', name: 'Subject Teacher', role: 'subject_teacher' } });

        fireEvent.mouseDown(within(screen.getByTestId('report-class-select')).getByRole('combobox'));
        fireEvent.click(await screen.findByRole('option', { name: 'Year 3 - Blue' }));
        await screen.findByTestId('report-summary-grid');

        fireEvent.click(within(screen.getByTestId('report-view-toggle')).getByText('BIS preview'));
        fireEvent.click(within(screen.getByTestId('bis-mode-toggle')).getByText('Assess'));

        // Class progress opens a student's section in the assessor.
        fireEvent.click(screen.getByTestId('report-card-open-st-1-english'));
        const abelEditor = within(await screen.findByTestId('criteria-editor-english'));
        expect(await abelEditor.findByText(/Abel Tesfaye · English/)).toBeInTheDocument();

        // Back to Bethlehem (roll order first) via the student select.
        fireEvent.mouseDown(within(screen.getByTestId('report-card-student-select')).getByRole('combobox'));
        fireEvent.click(await screen.findByRole('option', { name: 'Bethlehem Adera' }));

        // Preview defaults to roll order: Bethlehem (st-2) is first.
        // Her English exam is 40%, so effort auto-fills to N (<60 band)
        // without the teacher touching the effort buttons.
        const editor = within(await screen.findByTestId('criteria-editor-english'));
        expect(editor.getByRole('button', { name: /Effort N — Needs Improvement/ }))
            .toHaveAttribute('aria-pressed', 'true');
        expect(editor.getByText(/auto-filled from exam 40%/)).toBeInTheDocument();
        fireEvent.click(editor.getByRole('button', { name: /Working Towards for To sort words/ }));
        fireEvent.change(editor.getByLabelText(/Target \/ next step/), {
            target: { value: 'Practise ABC order daily' },
        });
        fireEvent.click(screen.getByTestId('save-criteria-english'));

        await waitFor(() => expect(reportCardApi.saveSection).toHaveBeenCalledWith(expect.objectContaining({
            classId: CLASS_A,
            studentId: 'st-2',
            termId: TERM_1,
            subjectName: 'English',
            ratings: expect.objectContaining({ 'y3-english-01': 'WT' }),
            effort: 'N',
            targets: 'Practise ABC order daily',
        })));
        expect(await screen.findByText(/English saved for Bethlehem Adera\./)).toBeInTheDocument();

        // Back in Preview / print the saved tick shows as ✓.
        fireEvent.click(within(screen.getByTestId('bis-mode-toggle')).getByText('Preview / print'));
        await waitFor(() => expect(screen.getByTestId('bis-report-preview').textContent).toContain('✓'));
    });

    test('work habits ticks use the P/G/S/N scale in the assessor', async () => {
        renderPage();

        fireEvent.mouseDown(within(screen.getByTestId('report-class-select')).getByRole('combobox'));
        fireEvent.click(await screen.findByRole('option', { name: 'Year 3 - Blue' }));
        await screen.findByTestId('report-summary-grid');

        fireEvent.click(within(screen.getByTestId('report-view-toggle')).getByText('BIS preview'));
        fireEvent.click(within(screen.getByTestId('bis-mode-toggle')).getByText('Assess'));
        fireEvent.click(within(screen.getByTestId('report-card-assess-subject-select'))
            .getByRole('button', { name: 'Work Habits & Social Skills' }));

        const editor = within(await screen.findByTestId('criteria-editor-work_habits'));
        // No WT/WW/WA buttons on the work-habits scale; Pleasing (P) is there.
        expect(editor.queryByTestId('report-card-rating-y3-work_habits-01-WW')).not.toBeInTheDocument();
        const pleasing = editor.getByTestId('report-card-rating-y3-work_habits-01-P');
        fireEvent.click(pleasing);
        expect(pleasing).toHaveAttribute('aria-pressed', 'true');

        fireEvent.click(screen.getByTestId('save-criteria-work_habits'));
        await waitFor(() => expect(reportCardApi.saveSection).toHaveBeenCalledWith(expect.objectContaining({
            subjectName: 'Work Habits & Social Skills',
            ratings: expect.objectContaining({ 'y3-work_habits-01': 'P' }),
        })));
    });

    test('non-teaching staff get a read-only tick panel', async () => {
        renderPage({ user: { id: 'u-nurse', name: 'Nurse', role: 'nurse' } });

        fireEvent.mouseDown(within(screen.getByTestId('report-class-select')).getByRole('combobox'));
        fireEvent.click(await screen.findByRole('option', { name: 'Year 3 - Blue' }));
        await screen.findByTestId('report-summary-grid');

        fireEvent.click(within(screen.getByTestId('report-view-toggle')).getByText('BIS preview'));

        fireEvent.click(within(screen.getByTestId('bis-mode-toggle')).getByText('Assess'));
        const editor = within(await screen.findByTestId('criteria-editor-english'));
        expect(editor.getByRole('button', { name: /Working Towards for To sort words/ })).toBeDisabled();
        expect(screen.getByTestId('save-criteria-english')).toBeDisabled();
        expect(screen.getByText(/read-only for your account/)).toBeInTheDocument();
    });

    test('preview mode downloads the selected student PDF, the class ZIP and prints', async () => {
        const printSpy = jest.spyOn(window, 'print').mockImplementation(() => {});
        renderPage();

        fireEvent.mouseDown(within(screen.getByTestId('report-class-select')).getByRole('combobox'));
        fireEvent.click(await screen.findByRole('option', { name: 'Year 3 - Blue' }));
        await screen.findByTestId('report-summary-grid');

        fireEvent.click(within(screen.getByTestId('report-view-toggle')).getByText('BIS preview'));

        // The hidden PDF area holds one exportable report per student.
        expect(await screen.findByTestId('report-card-pdf-student-st-2')).toBeInTheDocument();
        expect(screen.getByTestId('bis-report-print-area')).toBeInTheDocument();

        // Selected student (Bethlehem, first in roll order) downloads alone.
        fireEvent.click(screen.getByTestId('report-card-download-student-pdf-button'));
        await waitFor(() => expect(createReportCardPdf).toHaveBeenCalled());
        expect(createReportCardPdf.mock.calls[0][0].id).toBe('report-card-pdf-student-st-2');
        await waitFor(() => expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'Bethlehem Adera.pdf'));

        // The class ZIP carries one PDF per student, in roll order.
        fireEvent.click(screen.getByTestId('report-card-download-class-zip-button'));
        await waitFor(() => expect(createReportCardPdfZip).toHaveBeenCalled());
        const entries = createReportCardPdfZip.mock.calls[0][0];
        expect(entries.map((e) => e.filename)).toEqual(['Bethlehem Adera.pdf', 'Abel Tesfaye.pdf']);
        await waitFor(() => expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'Report-Cards.zip'));

        // Browser printing goes through the hidden print area.
        fireEvent.click(screen.getByTestId('bis-print-student-button'));
        await waitFor(() => expect(printSpy).toHaveBeenCalled());
        printSpy.mockRestore();
    });

    test('preview effort auto-derives from exam bands; Art exam is N/A with no auto effort', async () => {
        // Bethlehem (preview default, roll order first) has English 40% and
        // an Art mark of 90% in this mock — Art has no exam, so it must not
        // show 90% or auto-derive an E effort.
        subjectApi.list.mockResolvedValue([
            ...SUBJECTS,
            { id: 'sub-art', name: 'Art', code: 'ART' },
        ]);
        marksheetApi.list.mockResolvedValue([
            ...MARKSHEETS,
            {
                id: 'm-art', marks: 90, maxMarks: 100, percentage: 90, grade: 'A+',
                student: { id: 'st-2' }, subject: { id: 'sub-art' },
            },
        ]);
        renderPage();

        fireEvent.mouseDown(within(screen.getByTestId('report-class-select')).getByRole('combobox'));
        fireEvent.click(await screen.findByRole('option', { name: 'Year 3 - Blue' }));
        await screen.findByTestId('report-summary-grid');

        fireEvent.click(within(screen.getByTestId('report-view-toggle')).getByText('BIS preview'));

        const preview = await screen.findByTestId('bis-report-preview');
        // English 40% -> auto effort N (below-60 band), exam shown as 40 %.
        expect(preview.textContent).toContain('Effort: N');
        expect(preview.textContent).toContain('Exam: 40 %');
        // Art: Exam N/A and no auto E from its 90% mark.
        expect(preview.textContent).toContain('Exam: N/A');
        expect(preview.textContent).not.toContain('Exam: 90 %');
        expect(preview.textContent).not.toContain('Effort: E');
    });
});
