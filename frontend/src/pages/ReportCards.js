import { useEffect, useMemo, useState } from 'react';
import {
    Alert, Box, Button, Card, Chip, Divider, MenuItem, Stack, Table, TableBody,
    TableCell, TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup,
    Typography,
} from '@mui/material';
import PrintIcon from '@mui/icons-material/Print';
import GridViewIcon from '@mui/icons-material/GridView';
import {
    academicYearApi, assignmentApi, classApi, marksheetApi, studentApi, subjectApi, termApi,
} from '../api/endpoints';
import useApi from '../hooks/useApi';
import PageHeader from '../components/PageHeader';
import DataState from '../components/DataState';
import { buildReportCards } from '../utils/reportCards';
import {
    REPORT_CARD_SUBJECT_PAGES,
    canonicalReportCardSubject,
    reportCardObjectivesFor,
    reportCardSubjectsForYear,
    reportCardWorkHabitsFor,
} from '../utils/reportCardCriteria';
import { formatDay } from '../utils/schoolTime';
import { useAuth } from '../auth/AuthContext';
import SettlingInReports from './SettlingInReports';

/*
 * Term report cards — one printable sheet per student, straight from the
 * saved term finals. Pick a class and a term, check the summary grid, then
 * print: every student gets their own page with subjects, marks, grades,
 * the term average and signature lines, using the school's grading scale.
 */

const blankCell = '—';

function ReportSheet({ card, className, termName, yearName }) {
    const { student, rows, subjectsScored, average, overallGrade } = card;
    const font = { fontFamily: '"Times New Roman", Georgia, serif' };
    return (
        <Box
            className="report-sheet"
            data-testid={`report-card-${student.id}`}
            sx={{
                border: '2px solid #1e3a8a', borderRadius: 1, p: { xs: 1, sm: 2 },
                mb: 2, maxWidth: '100%', bgcolor: '#fff', color: '#0f172a',
                pageBreakAfter: 'always', breakInside: 'avoid',
            }}
        >
            {/* School head */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                <Box sx={{
                    width: 44, height: 44, borderRadius: 1, bgcolor: '#1e3a8a', color: '#fff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: 900, fontSize: 18, ...font,
                }}>
                    B
                </Box>
                <Box sx={{ flexGrow: 1 }}>
                    <Typography sx={{ fontWeight: 900, fontSize: 20, lineHeight: 1.1, ...font }}>
                        BIS NOC Gerji
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#475569', ...font }}>
                        British International School — Gerji Primary II
                    </Typography>
                </Box>
                <Box sx={{ textAlign: 'right' }}>
                    <Typography sx={{ fontWeight: 900, fontSize: 14, letterSpacing: 1, ...font }}>
                        {termName?.toUpperCase()} REPORT CARD
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#475569', ...font }}>
                        Academic year {yearName}
                    </Typography>
                </Box>
            </Box>
            <Divider sx={{ borderColor: '#1e3a8a', mb: 1 }} />

            {/* Student line */}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 0.5, sm: 1.5 }, mb: 1, ...font }}>
                <Typography sx={{ ...font }}><b>Name:</b> {student.name}</Typography>
                <Typography sx={{ ...font }}><b>Admission no:</b> {student.admissionNo || blankCell}</Typography>
                <Typography sx={{ ...font }}><b>Class:</b> {className}</Typography>
                <Typography sx={{ ...font }}><b>Roll:</b> {student.rollNum || blankCell}</Typography>
            </Box>

            {/* Marks */}
            <Table
                size="small"
                sx={{
                    width: '100%',
                    '& th, & td': { border: '1px solid #94a3b8', py: 0.75, ...font },
                    '& th': { bgcolor: '#eef2ff', fontWeight: 800 },
                }}
            >
                <TableHead>
                    <TableRow>
                        <TableCell>Subject</TableCell>
                        <TableCell align="right" sx={{ width: 90 }}>Marks</TableCell>
                        <TableCell align="right" sx={{ width: 90 }}>Out of</TableCell>
                        <TableCell align="right" sx={{ width: 80 }}>%</TableCell>
                        <TableCell align="center" sx={{ width: 80 }}>Grade</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {rows.map((r) => (
                        <TableRow key={r.subject.id}>
                            <TableCell>{r.subject.name}</TableCell>
                            <TableCell align="right">{r.marks ?? blankCell}</TableCell>
                            <TableCell align="right">{r.maxMarks ?? blankCell}</TableCell>
                            <TableCell align="right">{r.percentage ?? blankCell}</TableCell>
                            <TableCell align="center" sx={{ fontWeight: 700 }}>{r.grade ?? blankCell}</TableCell>
                        </TableRow>
                    ))}
                    <TableRow>
                        <TableCell sx={{ fontWeight: 900 }}>Term average</TableCell>
                        <TableCell colSpan={2} />
                        <TableCell align="right" sx={{ fontWeight: 900 }}>
                            {average === null ? blankCell : `${average}%`}
                        </TableCell>
                        <TableCell align="center" sx={{ fontWeight: 900, bgcolor: '#eef2ff' }}>
                            {overallGrade ?? blankCell}
                        </TableCell>
                    </TableRow>
                </TableBody>
            </Table>
            {subjectsScored < rows.length && (
                <Typography variant="caption" sx={{ color: '#64748b', display: 'block', mt: 0.5, ...font }}>
                    Some subjects have no saved marks yet — the average counts the {subjectsScored} that do.
                </Typography>
            )}

            {/* Comment + signatures */}
            <Box sx={{ mt: 2, ...font }}>
                <Typography sx={{ ...font, mb: 2 }}>
                    <b>Class teacher's comment:</b> ______________________________________________
                </Typography>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, mt: 2 }}>
                    <Typography sx={{ ...font }}>Class teacher: ________________</Typography>
                    <Typography sx={{ ...font }}>Principal: ________________</Typography>
                    <Typography sx={{ ...font }}>Date: ____________</Typography>
                </Box>
            </Box>
        </Box>
    );
}

const formatReportDate = (value) => {
    if (!value) return '—';
    if (!/^\d{4}-\d{2}-\d{2}/.test(String(value))) return value;
    return formatDay(value, { day: 'numeric', month: 'long', year: 'numeric' });
};

const monthYearFromTerm = (term) => {
    if (!term?.endsOn) return '—';
    return /^\d{4}-\d{2}-\d{2}/.test(String(term.endsOn))
        ? formatDay(term.endsOn, { month: 'long', year: 'numeric' })
        : '—';
};

function BISSummaryPage({ student, className, termName, term, homeroomTeacher, yearName }) {
    const font = { fontFamily: '"Times New Roman", Georgia, serif' };
    return (
        <Box sx={{
            bgcolor: '#fff', color: '#0f172a', border: '2px solid #1e3a8a',
            p: { xs: 1, sm: 2 }, mb: 2, maxWidth: '100%',
            minHeight: { sm: 680 }, pageBreakAfter: 'always', ...font,
        }}>
            <Box component="img" src="/bis-logo.png" alt="British International School Addis Ababa logo"
                sx={{ display: 'block', width: { xs: '75%', sm: 360 }, height: 'auto', mx: 'auto', mb: 1 }} />
            <Typography align="center" sx={{ fontWeight: 800, fontSize: 14, ...font }}>Gerji Campus</Typography>
            <Typography align="center" sx={{ fontSize: 13, mt: 0.25, ...font }}>{monthYearFromTerm(term)}</Typography>
            <Typography align="center" sx={{ fontWeight: 900, fontSize: 20, mt: 0.25, mb: 1, ...font }}>
                {termName} Report
            </Typography>

            <Table size="small" sx={{ width: '100%', mb: 1, '& td': { border: '1px solid #94a3b8', py: 0.75, fontFamily: 'inherit' } }}>
                <TableBody>
                    <TableRow>
                        <TableCell><b>Student's Name:</b> {student.name}</TableCell>
                        <TableCell><b>Gender:</b> {student.gender ? `${student.gender.charAt(0).toUpperCase()}${student.gender.slice(1)}` : '—'}</TableCell>
                    </TableRow>
                    <TableRow>
                        <TableCell><b>Grade:</b> {className || '—'}</TableCell>
                        <TableCell><b>Date of Birth:</b> {formatReportDate(student.dateOfBirth)}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>

            <Typography sx={{ fontWeight: 900, fontSize: 15, mb: 0.5, ...font }}>Letter Grade Work Habits</Typography>
            <Table size="small" sx={{ width: '100%', mb: 1, '& th, & td': { border: '1px solid #cbd5e1', py: 0.6, fontFamily: 'inherit', fontSize: 11 } }}>
                <TableHead><TableRow><TableCell sx={{ fontWeight: 800 }}>Grade</TableCell><TableCell sx={{ fontWeight: 800 }}>Meaning</TableCell></TableRow></TableHead>
                <TableBody>
                    <TableRow><TableCell><b>E — Excellent</b></TableCell><TableCell>The student has demonstrated the required knowledge and skills with a high degree of effectiveness. Achievement surpasses the standard.</TableCell></TableRow>
                    <TableRow><TableCell><b>G — Good</b></TableCell><TableCell>The student has demonstrated the required knowledge and skills with considerable effectiveness. Achievement meets the standard.</TableCell></TableRow>
                    <TableRow><TableCell><b>S — Satisfactory</b></TableCell><TableCell>The student has demonstrated the required knowledge and skills with some effectiveness. Achievement approaches the standard.</TableCell></TableRow>
                    <TableRow><TableCell><b>N — Needs Improvement</b></TableCell><TableCell>The student has demonstrated the required knowledge and skills with limited effectiveness. Achievement falls below the standard.</TableCell></TableRow>
                </TableBody>
            </Table>

            <Typography sx={{ fontWeight: 900, fontSize: 15, mb: 0.5, ...font }}>Curriculum Attainment</Typography>
            <Table size="small" sx={{ width: '100%', mb: 1.5, '& th, & td': { border: '1px solid #cbd5e1', py: 0.6, fontFamily: 'inherit', fontSize: 11 } }}>
                <TableBody>
                    <TableRow><TableCell sx={{ width: 70, fontWeight: 900 }}>WT</TableCell><TableCell>Working Towards — the expected level for the grade.</TableCell></TableRow>
                    <TableRow><TableCell sx={{ fontWeight: 900 }}>WW</TableCell><TableCell>Working Within — the expected level for the grade.</TableCell></TableRow>
                    <TableRow><TableCell sx={{ fontWeight: 900 }}>WA</TableCell><TableCell>Working Above — the expected level for the grade.</TableCell></TableRow>
                </TableBody>
            </Table>

            <Stack spacing={1} sx={{ fontSize: 12, ...font }}>
                <Typography sx={{ fontFamily: 'inherit' }}>Homeroom Teacher: <b>{homeroomTeacher || '—'}</b> &nbsp;&nbsp; Signature: __________________________</Typography>
                <Typography sx={{ fontFamily: 'inherit' }}>Principal: <b>Leulseged W/Tensay</b> &nbsp;&nbsp; Signature: __________________________</Typography>
            </Stack>
            <Divider sx={{ borderColor: '#1e3a8a', mt: 1, mb: 0.5 }} />
            <Typography align="center" sx={{ fontSize: 10, lineHeight: 1.35, ...font }}>
                British International School P.L.C · Sherif Building · Bole Ring Road · P.O. Box 5583 · Addis Ababa, Ethiopia<br />
                Telephone: 0116-630707 Bole Campus · 0116-298601 Gerji Campus · Fax: 0116-614098
            </Typography>
        </Box>
    );
}

// Shown only for subjects/year levels with no criteria configured yet
// (e.g. Year 4 until its criteria document is added).
const PREVIEW_OBJECTIVES = [
    'Principal-defined learning objective will appear here.',
    'Teacher progress rating will appear here.',
    'Target and next step will appear here.',
];

function PreviewSubject({ name, objectives, teacherName, row }) {
    const objectiveRows = objectives?.length ? objectives : PREVIEW_OBJECTIVES;
    return (
        <Box sx={{ border: '1px solid #94a3b8', mb: 1, p: 1.25, ...{ fontFamily: '"Times New Roman", Georgia, serif' } }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 0.5 }}>
                <Typography sx={{ fontWeight: 900, fontFamily: 'inherit', fontSize: 15 }}>{name}</Typography>
                <Typography sx={{ fontSize: 11, color: '#475569', fontFamily: 'inherit' }}>
                    Teacher: {teacherName || 'To be assigned'}
                </Typography>
            </Stack>
            <Table size="small" sx={{ '& th, & td': { border: '1px solid #cbd5e1', py: 0.5, fontFamily: 'inherit' } }}>
                <TableHead>
                    <TableRow sx={{ bgcolor: '#eef2ff' }}>
                        <TableCell>Learning objective</TableCell>
                        <TableCell align="center" sx={{ width: 48 }}>WT</TableCell>
                        <TableCell align="center" sx={{ width: 48 }}>WW</TableCell>
                        <TableCell align="center" sx={{ width: 48 }}>WA</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {objectiveRows.map((objective, index) => (
                        <TableRow key={`${index}-${objective}`}>
                            <TableCell sx={{ fontSize: 11 }}>{objective}</TableCell>
                            <TableCell align="center" sx={{ color: '#94a3b8' }}>□</TableCell>
                            <TableCell align="center" sx={{ color: '#94a3b8' }}>□</TableCell>
                            <TableCell align="center" sx={{ color: '#94a3b8' }}>□</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            <Stack direction="row" spacing={1.5} sx={{ mt: 0.5, fontSize: 11, color: '#475569' }}>
                <span>Effort: —</span>
                <span>Exam: {row?.percentage == null ? 'N/A' : `${row.percentage}%`}</span>
                <span>Targets: To be defined</span>
            </Stack>
        </Box>
    );
}

function PreviewWorkHabits({ items, teacherName }) {
    if (!items?.length) return null;
    return (
        <Box sx={{ border: '1px solid #94a3b8', mb: 1, p: 1.25, ...{ fontFamily: '"Times New Roman", Georgia, serif' } }}>
            <Typography sx={{ fontWeight: 900, fontFamily: 'inherit', fontSize: 13, mb: 0.5 }}>
                WORK HABITS AND SOCIAL SKILLS
            </Typography>
            <Typography sx={{ fontSize: 11, color: '#475569', fontFamily: 'inherit', mb: 0.75 }}>
                Rating scale: Pleasing (P) · Good (G) · Satisfactory (S) · Needs improvement (N)
            </Typography>
            <Table size="small" sx={{ '& th, & td': { border: '1px solid #cbd5e1', py: 0.5, fontFamily: 'inherit' } }}>
                <TableHead>
                    <TableRow sx={{ bgcolor: '#eef2ff' }}>
                        <TableCell>Work habit</TableCell>
                        <TableCell align="center" sx={{ width: 36 }}>P</TableCell>
                        <TableCell align="center" sx={{ width: 36 }}>G</TableCell>
                        <TableCell align="center" sx={{ width: 36 }}>S</TableCell>
                        <TableCell align="center" sx={{ width: 36 }}>N</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {items.map((item) => (
                        <TableRow key={item}>
                            <TableCell sx={{ fontSize: 11 }}>{item}</TableCell>
                            <TableCell align="center" sx={{ color: '#94a3b8' }}>□</TableCell>
                            <TableCell align="center" sx={{ color: '#94a3b8' }}>□</TableCell>
                            <TableCell align="center" sx={{ color: '#94a3b8' }}>□</TableCell>
                            <TableCell align="center" sx={{ color: '#94a3b8' }}>□</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            {teacherName && (
                <Typography sx={{ fontSize: 11, color: '#475569', fontFamily: 'inherit', mt: 0.5 }}>
                    Teacher: {teacherName}
                </Typography>
            )}
        </Box>
    );
}

function BISPreviewPage({ pageNumber, totalPages, title, children, student, className, termName, yearName }) {
    const font = { fontFamily: '"Times New Roman", Georgia, serif' };
    return (
        <Box sx={{
            bgcolor: '#fff', color: '#0f172a', border: '2px solid #1e3a8a',
            p: { xs: 1, sm: 2 }, mb: 2, maxWidth: '100%',
            minHeight: { sm: 680 }, pageBreakAfter: 'always', ...font,
        }}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.5 }}>
                <Box sx={{ width: 40, height: 40, bgcolor: '#1e3a8a', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 18 }}>
                    B
                </Box>
                <Box sx={{ flexGrow: 1 }}>
                    <Typography sx={{ fontWeight: 900, fontSize: 18, lineHeight: 1.1, ...font }}>British International School</Typography>
                    <Typography sx={{ fontSize: 11, color: '#475569', ...font }}>Gerji Primary 2</Typography>
                </Box>
                <Box sx={{ textAlign: 'right' }}>
                    <Typography sx={{ fontWeight: 900, fontSize: 13, ...font }}>{termName?.toUpperCase()} REPORT CARD</Typography>
                    <Typography sx={{ fontSize: 11, color: '#475569', ...font }}>Page {pageNumber} of {totalPages} · {yearName}</Typography>
                </Box>
            </Stack>
            <Divider sx={{ borderColor: '#1e3a8a', mb: 1 }} />
            <Stack direction="row" spacing={1.5} flexWrap="wrap" sx={{ mb: 1, ...font }}>
                <Typography sx={{ fontFamily: 'inherit', fontSize: 12 }}><b>Student:</b> {student.name}</Typography>
                <Typography sx={{ fontFamily: 'inherit', fontSize: 12 }}><b>Class:</b> {className}</Typography>
                <Typography sx={{ fontFamily: 'inherit', fontSize: 12 }}><b>Roll:</b> {student.rollNum || '—'}</Typography>
            </Stack>
            <Typography sx={{ fontWeight: 900, fontSize: 15, mb: 0.5, ...font }}>{title}</Typography>
            {children}
        </Box>
    );
}

function BISReportPreview({
    card, className, termName, term, yearName, homeroomTeacher,
    yearLevel, teacherBySubject = {}, taughtSubjects = [],
}) {
    const rowBySubject = Object.fromEntries(
        card.rows.map((row) => [canonicalReportCardSubject(row.subject.name), row]),
    );
    const criteriaSubjects = reportCardSubjectsForYear(yearLevel);
    const hasSubject = (name) => {
        const canonical = canonicalReportCardSubject(name);
        return canonical in rowBySubject
            || taughtSubjects.includes(canonical)
            || criteriaSubjects.includes(canonical);
    };
    const pageGroups = REPORT_CARD_SUBJECT_PAGES
        .map((page) => ({
            ...page,
            // Pages flagged onlyWithMarks (History/Geography — in neither
            // criteria document) appear only when this student has marks.
            subjects: page.subjects.filter((name) => (page.onlyWithMarks
                ? canonicalReportCardSubject(name) in rowBySubject
                : hasSubject(name))),
        }))
        .filter((page) => page.subjects.length > 0);
    const workHabits = reportCardWorkHabitsFor(yearLevel);
    const totalPages = pageGroups.length + 1;
    return (
        <Box data-testid="bis-report-preview">
            <Alert severity="info" sx={{ mb: 2, maxWidth: 900, mx: 'auto' }}>
                Preview only. No report-card data is saved.
                {criteriaSubjects.length > 0
                    ? ` Learning objectives are the Year ${yearLevel} report-card criteria; subjects without criteria yet show placeholders.`
                    : ' Report-card criteria for this year level have not been added yet, so objectives show placeholders.'}
            </Alert>
            <BISSummaryPage
                student={card.student}
                className={className}
                termName={termName}
                term={term}
                yearName={yearName}
                homeroomTeacher={homeroomTeacher}
            />
            {pageGroups.length === 0 ? (
                <BISPreviewPage
                    pageNumber={2} totalPages={2} title="Subjects"
                    student={card.student} className={className} termName={termName} yearName={yearName}
                >
                    <Typography sx={{ color: '#64748b', fontFamily: 'inherit' }}>
                        Subject sections will appear here when subjects or criteria are configured for this class.
                    </Typography>
                </BISPreviewPage>
            ) : pageGroups.map((page, index) => (
                <BISPreviewPage
                    key={page.subjects.join('-')}
                    pageNumber={index + 2} totalPages={totalPages} title={page.subjects.join(' and ')}
                    student={card.student} className={className} termName={termName} yearName={yearName}
                >
                    {page.subjects.map((name) => (
                        <PreviewSubject
                            key={name}
                            name={name}
                            objectives={reportCardObjectivesFor(yearLevel, name)}
                            teacherName={teacherBySubject[name]}
                            row={rowBySubject[name]}
                        />
                    ))}
                    {page.workHabits && <PreviewWorkHabits items={workHabits} teacherName={homeroomTeacher} />}
                </BISPreviewPage>
            ))}
        </Box>
    );
}

function TermReportCards() {
    const [classId, setClassId] = useState('');
    const [termId, setTermId] = useState('');
    const [view, setView] = useState('grid');
    const [previewStudentId, setPreviewStudentId] = useState('');

    const classes = useApi(() => classApi.list(), [], { cacheKey: 'classes-list' });
    const subjects = useApi(() => subjectApi.list(), [], { cacheKey: 'subjects-list' });
    const terms = useApi(() => termApi.list(), [], { cacheKey: 'terms-list' });
    const years = useApi(() => academicYearApi.list(), [], { cacheKey: 'academic-years' });
    const current = useApi(() => termApi.current(), [], { cacheKey: 'current-term' });
    const resolvedTermId = termId || current.data?.term?.id || '';

    const students = useApi(
        () => (classId ? studentApi.list({ classId }) : Promise.resolve([])),
        [classId],
        { cacheKey: `students-class-${classId || 'none'}`, syncTopic: 'students', cacheTtl: 10 * 60 * 1000 },
    );
    const marksheets = useApi(
        () => (classId && resolvedTermId
            ? marksheetApi.list({ classId, termId: resolvedTermId })
            : Promise.resolve([])),
        [classId, resolvedTermId],
        { cacheKey: `marksheets-${classId || 'none'}-${resolvedTermId || 'none'}`, syncTopic: 'assessments', cacheTtl: 5 * 60 * 1000 },
    );
    // Teaching assignments for this class — used by the BIS preview to name
    // each subject's teacher. Failure is non-fatal (names fall back to
    // "To be assigned"), so a hiccup there never blocks the report cards.
    const assignments = useApi(
        () => (classId
            ? assignmentApi.subjects({ classId }).then((d) => d.assignments || []).catch(() => [])
            : Promise.resolve([])),
        [classId],
        { cacheKey: `class-subjects-${classId || 'none'}`, syncTopic: 'assignments', cacheTtl: 10 * 60 * 1000 },
    );

    const classRecord = (classes.data || []).find((c) => c.id === classId);
    const className = classRecord?.name || '';
    const termRecord = (terms.data || []).find((t) => t.id === resolvedTermId)
        || current.data?.term || null;
    const termName = termRecord?.name || '';
    const yearName = (years.data || []).find((y) => y.isCurrent)?.name || '';
    const homeroomTeacher = classRecord?.mainTeacher?.name || '';
    const yearLevel = classRecord?.yearLevel ?? null;
    const teacherBySubject = useMemo(() => Object.fromEntries(
        (assignments.data || [])
            .filter((a) => a.subject?.name && a.teacher?.name)
            .map((a) => [canonicalReportCardSubject(a.subject.name), a.teacher.name]),
    ), [assignments.data]);
    const taughtSubjects = useMemo(() => [...new Set(
        (assignments.data || [])
            .map((a) => canonicalReportCardSubject(a.subject?.name))
            .filter(Boolean),
    )], [assignments.data]);

    const cards = useMemo(
        () => buildReportCards(students.data || [], subjects.data || [], marksheets.data || []),
        [students.data, subjects.data, marksheets.data],
    );

    const cols = (subjects.data || []).slice().sort((a, b) => a.name.localeCompare(b.name));

    useEffect(() => {
        if (!cards.some((card) => card.student.id === previewStudentId)) {
            setPreviewStudentId(cards[0]?.student.id || '');
        }
    }, [cards, previewStudentId]);

    const previewCard = cards.find((card) => card.student.id === previewStudentId) || cards[0] || null;

    return (
        <>
            {/* Print rules: show only the card stack, one sheet per page. */}
            <style>{`
                @page { size: A4 portrait; margin: 8mm; }
                @media print {
                    body * { visibility: hidden; }
                    #report-print-area, #report-print-area * { visibility: visible; }
                    #report-print-area { position: absolute; left: 0; top: 0; width: 100%; }
                    .report-sheet { margin: 0 auto !important; max-width: 100% !important; border-radius: 0 !important; }
                }
            `}</style>

            <PageHeader
                title="Report cards"
                subtitle="Term report sheets built from the saved marks — one page per student, ready to print."
                action={view === 'print' && cards.length > 0 && (
                    <Button
                        variant="contained" startIcon={<PrintIcon />}
                        onClick={() => window.print()}
                        data-testid="print-cards-button"
                    >
                        Print {cards.length} card{cards.length === 1 ? '' : 's'}
                    </Button>
                )}
            />

            <Card sx={{ p: 2, mb: 2.5 }}>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }}>
                    <TextField
                        select label="Class" size="small" sx={{ minWidth: 220 }}
                        value={classId} onChange={(e) => setClassId(e.target.value)}
                        data-testid="report-class-select"
                    >
                        <MenuItem value=""><em>Choose a class…</em></MenuItem>
                        {(classes.data || []).map((c) => (
                            <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
                        ))}
                    </TextField>
                    <TextField
                        select label="Term" size="small" sx={{ minWidth: 160 }}
                        value={resolvedTermId} onChange={(e) => setTermId(e.target.value)}
                        data-testid="report-term-select"
                    >
                        {(terms.data || []).map((t) => (
                            <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>
                        ))}
                    </TextField>
                    <ToggleButtonGroup
                        exclusive size="small" value={view}
                        onChange={(_, v) => v && setView(v)}
                        data-testid="report-view-toggle"
                    >
                        <ToggleButton value="grid" sx={{ textTransform: 'none', fontWeight: 700 }}>
                            <GridViewIcon sx={{ mr: 0.5, fontSize: 18 }} /> Summary
                        </ToggleButton>
                        <ToggleButton value="print" sx={{ textTransform: 'none', fontWeight: 700 }}>
                            <PrintIcon sx={{ mr: 0.5, fontSize: 18 }} /> Print cards
                        </ToggleButton>
                        <ToggleButton value="bis-preview" sx={{ textTransform: 'none', fontWeight: 700 }}>
                            BIS preview
                        </ToggleButton>
                    </ToggleButtonGroup>
                    {view === 'bis-preview' && cards.length > 0 && (
                        <TextField
                            select label="Preview student" size="small" sx={{ minWidth: 220 }}
                            value={previewStudentId || cards[0].student.id}
                            onChange={(e) => setPreviewStudentId(e.target.value)}
                        >
                            {cards.map((card) => (
                                <MenuItem key={card.student.id} value={card.student.id}>{card.student.name}</MenuItem>
                            ))}
                        </TextField>
                    )}
                </Stack>
            </Card>

            {!classId ? (
                <Alert severity="info">Choose a class to build its report cards.</Alert>
            ) : (
                <DataState
                    loading={students.loading || marksheets.loading || subjects.loading
                        || current.loading || terms.loading}
                    error={students.error || marksheets.error || subjects.error || current.error || terms.error}
                >
                    {cards.length === 0 ? (
                        <Alert severity="info">No students in this class yet.</Alert>
                    ) : view === 'grid' ? (
                        <Card sx={{ overflowX: 'auto' }}>
                            <Table size="small" data-testid="report-summary-grid">
                                <TableHead>
                                    <TableRow>
                                        <TableCell sx={{ fontWeight: 800 }}>Student</TableCell>
                                        {cols.map((s) => (
                                            <TableCell key={s.id} align="center" sx={{ fontWeight: 800 }}>
                                                {s.name}
                                            </TableCell>
                                        ))}
                                        <TableCell align="center" sx={{ fontWeight: 800 }}>Average</TableCell>
                                        <TableCell align="center" sx={{ fontWeight: 800 }}>Grade</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {cards.map((card) => (
                                        <TableRow key={card.student.id} hover>
                                            <TableCell>{card.student.name}</TableCell>
                                            {card.rows.map((r) => (
                                                <TableCell key={r.subject.id} align="center">
                                                    {r.percentage === null ? blankCell : (
                                                        <Chip
                                                            size="small"
                                                            label={`${r.percentage}% · ${r.grade}`}
                                                            sx={{ fontWeight: 700, fontSize: 11 }}
                                                        />
                                                    )}
                                                </TableCell>
                                            ))}
                                            <TableCell align="center" sx={{ fontWeight: 800 }}>
                                                {card.average === null ? blankCell : `${card.average}%`}
                                            </TableCell>
                                            <TableCell align="center" sx={{ fontWeight: 800 }}>
                                                {card.overallGrade ?? blankCell}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </Card>
                    ) : view === 'print' ? (
                        <div id="report-print-area" data-testid="report-print-area">
                            <Typography variant="caption" color="text.secondary"
                                sx={{ display: 'block', mb: 2 }}
                                data-testid="print-hint"
                            >
                                Everything below prints one sheet per page — use the Print button above.
                            </Typography>
                            {cards.map((card) => (
                                <ReportSheet
                                    key={card.student.id}
                                    card={card}
                                    className={className}
                                    termName={termName}
                                    yearName={yearName}
                                />
                            ))}
                        </div>
                    ) : previewCard ? (
                        <BISReportPreview
                            card={previewCard}
                            className={className}
                            termName={termName}
                            term={termRecord}
                            yearName={yearName}
                            homeroomTeacher={homeroomTeacher}
                            yearLevel={yearLevel}
                            teacherBySubject={teacherBySubject}
                            taughtSubjects={taughtSubjects}
                        />
                    ) : (
                        <Alert severity="info">Choose a student for the detailed preview.</Alert>
                    )}
                </DataState>
            )}
        </>
    );
}

export default function ReportCards({ initialClass = null } = {}) {
    const { user } = useAuth();
    const isAdmin = user?.role === 'admin';
    const isMainTeacher = user?.role === 'main_teacher';
    const canAccessSettlingIn = isAdmin || isMainTeacher;
    // The term report-card views (Summary / Print / BIS preview) are open to
    // all teaching staff. Settling In stays admin + main-teacher on this page
    // (subject teachers use Subject Home → Settling In for their assessments).
    const canUseReportCard = ['admin', 'main_teacher', 'assistant_teacher', 'subject_teacher'].includes(user?.role);
    const [reportType, setReportType] = useState(null);
    // Main teachers land on Settling In (their workflow) but may switch;
    // everyone else lands on the Report Card.
    const activeReportType = reportType || (isMainTeacher ? 'settling-in' : 'report-card');

    if (!canUseReportCard) {
        return (
            <Alert severity="info">
                Report cards are available to teaching staff. Please ask your class teacher or the office if you need a copy.
            </Alert>
        );
    }

    return (
        <>
            <Card sx={{ p: 1, mb: 2 }}>
                <ToggleButtonGroup
                    exclusive size="small" value={activeReportType}
                    onChange={(_, value) => value && setReportType(value)}
                    aria-label="Report type"
                    data-testid="report-type-toggle"
                >
                    <ToggleButton value="report-card"
                        sx={{ textTransform: 'none', fontWeight: 700 }}>
                        Report Card
                    </ToggleButton>
                    {canAccessSettlingIn && (
                        <ToggleButton value="settling-in" sx={{ textTransform: 'none', fontWeight: 700 }}>
                            Settling In Report
                        </ToggleButton>
                    )}
                </ToggleButtonGroup>
            </Card>
            {canAccessSettlingIn && activeReportType === 'settling-in'
                ? <SettlingInReports initialClass={initialClass} />
                : <TermReportCards />}
        </>
    );
}
