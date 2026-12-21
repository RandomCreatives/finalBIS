import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from '../theme';
import ReportCards from '../pages/ReportCards';
import {
    academicYearApi, assignmentApi, classApi, marksheetApi, studentApi, subjectApi, termApi,
} from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { clearApiCache } from '../hooks/useApi';
import { buildReportCards, gradeFor } from '../utils/reportCards';

jest.mock('../auth/AuthContext', () => ({
    useAuth: jest.fn(),
}));

jest.mock('../api/endpoints', () => ({
    academicYearApi: { list: jest.fn() },
    assignmentApi: { subjects: jest.fn() },
    classApi: { list: jest.fn() },
    marksheetApi: { list: jest.fn() },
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
    termApi.list.mockResolvedValue([{ id: TERM_1, name: 'Term 1', isCurrent: true }]);
    termApi.current.mockResolvedValue({ term: { id: TERM_1, name: 'Term 1' }, currentWeek: 1 });
    academicYearApi.list.mockResolvedValue([{ id: 'yr', name: '2026/2027', isCurrent: true }]);
    assignmentApi.subjects.mockResolvedValue([]);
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
        // Real Year 3 criteria from the criteria document...
        expect(within(preview).getByText(/To sort words up to the third letter/)).toBeInTheDocument();
        expect(within(preview).getByText(/To read, represent and round three-digit numbers/)).toBeInTheDocument();
        expect(within(preview).getByText(/WORK HABITS AND SOCIAL SKILLS/)).toBeInTheDocument();
        expect(within(preview).getByText(/Listens attentively during instruction\./)).toBeInTheDocument();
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
        expect(within(preview).getByText(/To read, write, compare and order 4-digit numbers/)).toBeInTheDocument();
        expect(within(preview).getByText(/basic concept of harmony/)).toBeInTheDocument();
        expect(within(preview).getByText(/identify common items found in a pencil case/i)).toBeInTheDocument();
        expect(within(preview).getByText(/WORK HABITS AND SOCIAL SKILLS/)).toBeInTheDocument();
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
});
