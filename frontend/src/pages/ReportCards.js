import { useEffect, useMemo, useState } from 'react';
import {
    Alert, Box, Button, Card, Chip, Divider, MenuItem, Stack, Table, TableBody,
    TableCell, TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup,
    Tooltip, Typography,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import DownloadIcon from '@mui/icons-material/Download';
import GridViewIcon from '@mui/icons-material/GridView';
import PrintIcon from '@mui/icons-material/Print';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import SaveIcon from '@mui/icons-material/Save';
import {
    academicYearApi, assignmentApi, classApi, marksheetApi, reportCardApi, studentApi, subjectApi, termApi,
} from '../api/endpoints';
import useApi from '../hooks/useApi';
import PageHeader from '../components/PageHeader';
import DataState from '../components/DataState';
import { buildReportCards } from '../utils/reportCards';
import {
    REPORT_CARD_SUBJECT_PAGES,
    canonicalReportCardSubject,
    reportCardCriteriaFor,
    reportCardEffortForPercentage,
    reportCardHasExam,
    reportCardWorkHabitCriteriaFor,
    reportCardSubjectKey,
    reportCardSubjectsForYear,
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

function BISSummaryPage({ student, className, termName, term, homeroomTeacher, yearName, pdfMode = false }) {
    const font = { fontFamily: '"Times New Roman", Georgia, serif' };
    return (
        <Box
            className="report-card-pdf-page"
            sx={{
                bgcolor: '#fff', color: '#0f172a', border: '2px solid #1e3a8a',
                p: { xs: 1, sm: 2 }, mb: pdfMode ? 0 : 2,
                width: pdfMode ? '190mm' : '100%', maxWidth: pdfMode ? '190mm' : '100%',
                minHeight: pdfMode ? '277mm' : { sm: 680 },
                pageBreakAfter: 'always', ...font,
            }}
        >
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

const RATING_COLUMNS = ['WT', 'WW', 'WA'];
const RATING_LABELS = {
    WT: 'Working Towards',
    WW: 'Working Within',
    WA: 'Working Above',
};
const EFFORT_LABELS = {
    E: 'E — Excellent',
    G: 'G — Good',
    S: 'S — Satisfactory',
    N: 'N — Needs Improvement',
};
const EFFORT_VALUES = Object.keys(EFFORT_LABELS);

// Table structure adopted from the criteria documents (and the Settling In
// print tables): grey header row, objective column 70%, one 10% column per
// tick (WT / WW / WA), solid borders, Times New Roman.
const BIS_TABLE_SX = {
    tableLayout: 'fixed',
    borderCollapse: 'collapse',
    width: '100%',
    '& th, & td': {
        border: '1px solid #333', py: 0.6, px: 1, fontFamily: 'inherit',
        fontSize: 12, lineHeight: 1.4,
    },
    '& th:first-of-type, & td:first-of-type': { width: '70%' },
    '& th:not(:first-of-type), & td:not(:first-of-type)': { width: '10%', textAlign: 'center' },
};

const BIS_FONT = { fontFamily: '"Times New Roman", Georgia, serif' };

function PreviewRatingsTable({ firstColumnLabel, entries, section }) {
    const criteria = section?.criteriaSnapshot?.length ? section.criteriaSnapshot : entries;
    const ratings = section?.ratings || {};
    const hasCriteria = criteria?.length > 0;
    const rows = hasCriteria
        ? criteria.map((criterion) => ({ key: criterion.id, text: criterion.text, id: criterion.id }))
        : PREVIEW_OBJECTIVES.map((text, index) => ({ key: `placeholder-${index}`, text, id: null }));
    return (
        <Table size="small" sx={BIS_TABLE_SX}>
            <TableHead>
                <TableRow sx={{ bgcolor: '#e8e8e8' }}>
                    <TableCell sx={{ fontWeight: 900 }}>{firstColumnLabel}</TableCell>
                    {RATING_COLUMNS.map((code) => (
                        <TableCell key={code} sx={{ fontWeight: 900 }}>{code}</TableCell>
                    ))}
                </TableRow>
            </TableHead>
            <TableBody>
                {rows.map((row) => (
                    <TableRow key={row.key}>
                        <TableCell>{row.text}</TableCell>
                        {RATING_COLUMNS.map((code) => (
                            <TableCell key={code}>
                                {section && row.id
                                    ? (ratings[row.id] === code ? '✓' : '')
                                    : '□'}
                            </TableCell>
                        ))}
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}

function PreviewSubject({ name, entries = [], section = null, teacherName, row }) {
    const criteria = section?.criteriaSnapshot?.length ? section.criteriaSnapshot : entries;
    const ratedCount = criteria.filter((c) => RATING_COLUMNS.includes(section?.ratings?.[c.id])).length;
    // Exam subjects auto-derive their effort from the exam percentage bands
    // (86-100 E, 76-85 G, 60-75 S, <60 N) when no saved effort exists. Art,
    // Music, Physical Education and ICT have no exam: Exam shows N/A and
    // effort is whatever the teacher saved.
    const hasExam = reportCardHasExam(name);
    const examPercentage = hasExam ? (row?.percentage ?? null) : null;
    const autoEffort = reportCardEffortForPercentage(examPercentage);
    const displayedEffort = section?.effort || autoEffort;
    return (
        <Box sx={{ border: '1px solid #94a3b8', mb: 1, p: 1.25, ...BIS_FONT }}>
            <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 0.5 }}>
                <Typography sx={{ fontWeight: 900, fontFamily: 'inherit', fontSize: 15 }}>{name}</Typography>
                <Typography sx={{ fontSize: 11, color: '#475569', fontFamily: 'inherit' }}>
                    Teacher: {teacherName || 'To be assigned'}
                </Typography>
            </Stack>
            <PreviewRatingsTable firstColumnLabel="Learning objective" entries={entries} section={section} />
            <Stack direction="row" spacing={1.5} flexWrap="wrap" sx={{ mt: 0.5, fontSize: 11, color: '#475569' }}>
                <span>Effort: {displayedEffort ? EFFORT_LABELS[displayedEffort] || displayedEffort : '—'}</span>
                <span>Exam: {examPercentage == null ? 'N/A' : `${examPercentage}%`}</span>
                <span>Targets: {section?.targets || 'To be defined'}</span>
                {section && criteria.length > 0 && (
                    <span>Saved ratings: {ratedCount} of {criteria.length}</span>
                )}
            </Stack>
        </Box>
    );
}

function PreviewWorkHabits({ entries = [], section = null, teacherName }) {
    if (!entries?.length && !section?.criteriaSnapshot?.length) return null;
    const criteria = section?.criteriaSnapshot?.length ? section.criteriaSnapshot : entries;
    const ratedCount = criteria.filter((c) => RATING_COLUMNS.includes(section?.ratings?.[c.id])).length;
    return (
        <Box sx={{ border: '1px solid #94a3b8', mb: 1, p: 1.25, ...BIS_FONT }}>
            <Typography sx={{ fontWeight: 900, fontFamily: 'inherit', fontSize: 13, mb: 0.5 }}>
                WORK HABITS AND SOCIAL SKILLS
            </Typography>
            <PreviewRatingsTable firstColumnLabel="Work habit" entries={entries} section={section} />
            <Stack direction="row" spacing={1.5} flexWrap="wrap" sx={{ mt: 0.5, fontSize: 11, color: '#475569' }}>
                {section && criteria.length > 0 && (
                    <span>Saved ratings: {ratedCount} of {criteria.length}</span>
                )}
                {teacherName && <span>Teacher: {teacherName}</span>}
            </Stack>
        </Box>
    );
}

/*
 * Assess workspace, mirroring Settling In: one student and one subject at a
 * time, toggle-button WT/WW/WA ticks (click again to clear), an effort pick
 * and a target line, saved per student/subject via
 * PUT /report-cards/sections. The backend rejects saves from staff who are
 * not assigned to teach that subject in the class.
 */
function CriteriaAssessSection({
    student, descriptors, descriptor, draft, canEdit, canEditAny,
    saving, status, sectionsLoadError, hasExam = true, examPercentage = null, autoEffort = null,
    onSelectSubject, onRating, onEffort, onTargets, onSave, onReset,
}) {
    const ratedCount = descriptor.entries.filter((e) => draft.ratings[e.id]).length;
    const complete = ratedCount === descriptor.entries.length;
    return (
        <Card sx={{ p: { xs: 1.5, md: 2 } }} data-testid={`criteria-editor-${descriptor.key}`}>
            <ToggleButtonGroup
                exclusive size="small" value={descriptor.key}
                onChange={(_, value) => value && onSelectSubject(value)}
                data-testid="report-card-assess-subject-select"
                sx={{ flexWrap: 'wrap', mb: 1.5 }}
            >
                {descriptors.map((d) => (
                    <ToggleButton
                        key={d.key} value={d.key}
                        disabled={!canEditAny(d)}
                        sx={{ textTransform: 'none', fontWeight: 700 }}
                    >
                        {d.label}
                    </ToggleButton>
                ))}
            </ToggleButtonGroup>
            {sectionsLoadError && (
                <Alert severity="warning" sx={{ mb: 1.5 }}>{sectionsLoadError}</Alert>
            )}
            {!canEdit && (
                <Alert severity="info" sx={{ mb: 1.5 }}>
                    This section is read-only for your account. Only staff assigned to teach{' '}
                    {descriptor.label} in this class can tick and save its criteria.
                </Alert>
            )}
            <Stack
                direction={{ xs: 'column', sm: 'row' }}
                alignItems={{ sm: 'center' }}
                justifyContent="space-between"
                spacing={1}
                sx={{ mb: 1.5 }}
            >
                <Box>
                    <Typography variant="h6">{student.name} · {descriptor.label}</Typography>
                    <Typography variant="body2" color="text.secondary">
                        Choose one rating for each objective, then add the effort and target.
                        {descriptor.teacherName ? ` Teacher: ${descriptor.teacherName}` : ''}
                    </Typography>
                </Box>
                <Chip
                    label={`${ratedCount} of ${descriptor.entries.length} rated`}
                    color={complete ? 'success' : 'default'}
                    variant="outlined"
                />
            </Stack>

            <Box sx={{ overflowX: 'auto' }}>
                <Table size="small" data-testid="report-card-criteria-table">
                    <TableHead>
                        <TableRow>
                            <TableCell sx={{ fontWeight: 800, minWidth: 300 }}>
                                {descriptor.key === 'work_habits' ? 'Work habit' : 'Learning objective'}
                            </TableCell>
                            {RATING_COLUMNS.map((code) => (
                                <TableCell key={code} align="center" sx={{ fontWeight: 800, minWidth: 145 }}>
                                    <Tooltip title={RATING_LABELS[code]}><span>{code}</span></Tooltip>
                                </TableCell>
                            ))}
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {descriptor.entries.map((entry, index) => (
                            <TableRow key={entry.id}>
                                <TableCell>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                        {index + 1}. {entry.text}
                                    </Typography>
                                </TableCell>
                                {RATING_COLUMNS.map((code) => (
                                    <TableCell key={code} align="center">
                                        <Button
                                            size="small"
                                            disabled={!canEdit || saving}
                                            variant={draft.ratings[entry.id] === code ? 'contained' : 'outlined'}
                                            color={draft.ratings[entry.id] === code ? 'primary' : 'inherit'}
                                            aria-label={`${RATING_LABELS[code]} for ${entry.text}`}
                                            aria-pressed={draft.ratings[entry.id] === code}
                                            data-testid={`report-card-rating-${entry.id}-${code}`}
                                            onClick={() => onRating(
                                                entry.id,
                                                draft.ratings[entry.id] === code ? null : code,
                                            )}
                                            sx={{ minWidth: 48, fontWeight: 800 }}
                                        >
                                            {draft.ratings[entry.id] === code && <CheckIcon fontSize="small" sx={{ mr: 0.25 }} />}
                                            {code}
                                        </Button>
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Box>

            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" sx={{ mt: 1.5 }}>
                <Typography sx={{ fontWeight: 800 }}>Effort:</Typography>
                {EFFORT_VALUES.map((value) => (
                    <Button
                        key={value}
                        size="small"
                        disabled={!canEdit || saving}
                        variant={draft.effort === value ? 'contained' : 'outlined'}
                        color={draft.effort === value ? 'primary' : 'inherit'}
                        aria-label={`Effort ${EFFORT_LABELS[value]}`}
                        aria-pressed={draft.effort === value}
                        data-testid={`report-card-effort-${descriptor.key}-${value}`}
                        onClick={() => onEffort(draft.effort === value ? '' : value)}
                        sx={{ fontWeight: 800, textTransform: 'none' }}
                    >
                        {EFFORT_LABELS[value]}
                    </Button>
                ))}
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                {hasExam
                    ? (autoEffort && examPercentage !== null && examPercentage !== undefined
                        ? `Effort auto-filled from exam ${examPercentage}% (${EFFORT_LABELS[autoEffort]}) — bands: 86-100 E · 76-85 G · 60-75 S · below 60 N. Tap an effort to override.`
                        : 'Effort auto-fills from the exam percentage once marks are saved (86-100 E · 76-85 G · 60-75 S · below 60 N).')
                    : 'No exam for this subject (Exam: N/A) — effort is teacher-assessed.'}
            </Typography>
            <TextField
                fullWidth multiline minRows={2} size="small"
                label={`Target / next step — ${descriptor.label}`}
                value={draft.targets}
                disabled={!canEdit || saving}
                onChange={(e) => onTargets(e.target.value)}
                inputProps={{ maxLength: 500 }}
                sx={{ mt: 1.5 }}
            />
            {status?.state === 'error' && status?.message && (
                <Alert severity="error" sx={{ mt: 1.5 }}>{status.message}</Alert>
            )}
            {status?.state !== 'error' && status?.message && (
                <Alert severity="success" sx={{ mt: 1.5 }}>{status.message}</Alert>
            )}
            <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 1.5 }}>
                <Button
                    startIcon={<RestartAltIcon />}
                    onClick={onReset}
                    disabled={!canEdit || saving}
                    data-testid={`reset-criteria-${descriptor.key}`}
                >
                    Reset to saved
                </Button>
                <Button
                    variant="contained" startIcon={<SaveIcon />}
                    onClick={onSave}
                    disabled={!canEdit || saving}
                    data-testid={`save-criteria-${descriptor.key}`}
                >
                    {saving ? 'Saving…' : `Save ${descriptor.label}`}
                </Button>
            </Stack>
        </Card>
    );
}

function CriteriaClassProgress({
    cards, descriptors, allSections, selectedSubjectKey, canEditAny, onOpenAssessment,
}) {
    const countFor = (studentId, descriptor) => {
        const section = allSections?.get(`${studentId}|${descriptor.key}`);
        if (!section) return 0;
        if (section.ratedCount !== undefined && section.ratedCount !== null
            && Number.isFinite(Number(section.ratedCount))) {
            return Number(section.ratedCount);
        }
        return descriptor.entries.filter((e) => RATING_COLUMNS.includes(section.ratings?.[e.id])).length;
    };
    return (
        <Card sx={{ p: 1.5, overflowX: 'auto' }}>
            <Typography variant="h6" sx={{ mb: 1 }}>Class progress</Typography>
            <Table size="small" data-testid="report-card-progress-table">
                <TableHead>
                    <TableRow>
                        <TableCell sx={{ fontWeight: 800 }}>Student</TableCell>
                        {descriptors.map((descriptor) => (
                            <TableCell key={descriptor.key} align="center" sx={{ fontWeight: 800, minWidth: 125 }}>
                                {descriptor.label}
                            </TableCell>
                        ))}
                    </TableRow>
                </TableHead>
                <TableBody>
                    {cards.map((card) => (
                        <TableRow key={card.student.id} hover>
                            <TableCell>
                                <Button
                                    size="small"
                                    onClick={() => onOpenAssessment(card.student.id, selectedSubjectKey)}
                                    sx={{ textTransform: 'none', fontWeight: 700, justifyContent: 'flex-start' }}
                                >
                                    {card.student.rollNum ? `${card.student.rollNum}. ` : ''}{card.student.name}
                                </Button>
                            </TableCell>
                            {descriptors.map((descriptor) => {
                                const editable = canEditAny(descriptor);
                                const ratedCount = countFor(card.student.id, descriptor);
                                return (
                                    <TableCell key={descriptor.key} align="center">
                                        <Tooltip title={editable
                                            ? `Open ${descriptor.label} criteria for ${card.student.name}`
                                            : `${descriptor.label} is read-only for your account`}
                                        >
                                            <span>
                                                <Button
                                                    size="small"
                                                    disabled={!editable}
                                                    color={ratedCount === descriptor.entries.length ? 'success' : 'primary'}
                                                    variant="outlined"
                                                    onClick={() => onOpenAssessment(card.student.id, descriptor.key)}
                                                    data-testid={`report-card-open-${card.student.id}-${descriptor.key}`}
                                                >
                                                    {ratedCount}/{descriptor.entries.length}
                                                </Button>
                                            </span>
                                        </Tooltip>
                                    </TableCell>
                                );
                            })}
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </Card>
    );
}

function BISPreviewPage({ pageNumber, totalPages, title, children, student, className, termName, yearName, pdfMode = false }) {
    const font = { fontFamily: '"Times New Roman", Georgia, serif' };
    return (
        <Box
            className="report-card-pdf-page"
            sx={{
                bgcolor: '#fff', color: '#0f172a', border: '2px solid #1e3a8a',
                p: { xs: 1, sm: 2 }, mb: pdfMode ? 0 : 2,
                width: pdfMode ? '190mm' : '100%', maxWidth: pdfMode ? '190mm' : '100%',
                minHeight: pdfMode ? '277mm' : { sm: 680 },
                pageBreakAfter: 'always', ...font,
            }}
        >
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

function reportCardDescriptors(yearLevel, teacherBySubject = {}, homeroomTeacher = '') {
    const workHabitEntries = reportCardWorkHabitCriteriaFor(yearLevel);
    return [
        ...reportCardSubjectsForYear(yearLevel).map((name) => ({
            key: reportCardSubjectKey(name),
            label: name,
            entries: reportCardCriteriaFor(yearLevel, name),
            teacherName: teacherBySubject[name],
        })),
        ...(workHabitEntries.length > 0 ? [{
            key: 'work_habits',
            label: 'Work Habits & Social Skills',
            entries: workHabitEntries,
            teacherName: homeroomTeacher,
        }] : []),
    ];
}

/*
 * The printable BIS sheets for one student (summary page + subject pages).
 * Rendered in three places, like Settling In: the on-screen preview, the
 * hidden browser-print area, and the hidden PDF export area (pdfMode fixes
 * each sheet to an A4 portrait page).
 */
function BISReportPages({
    card, className, termName, term, yearName, homeroomTeacher,
    yearLevel, teacherBySubject = {}, taughtSubjects = [],
    sectionsByKey = new Map(), pdfMode = false,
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
    const workHabitEntries = reportCardWorkHabitCriteriaFor(yearLevel);
    const totalPages = pageGroups.length + 1;

    return (
        <>
            <BISSummaryPage
                student={card.student}
                className={className}
                termName={termName}
                term={term}
                yearName={yearName}
                homeroomTeacher={homeroomTeacher}
                pdfMode={pdfMode}
            />
            {pageGroups.length === 0 ? (
                <BISPreviewPage
                    pageNumber={2} totalPages={2} title="Subjects"
                    student={card.student} className={className} termName={termName} yearName={yearName}
                    pdfMode={pdfMode}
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
                    pdfMode={pdfMode}
                >
                    {page.subjects.map((name) => (
                        <PreviewSubject
                            key={name}
                            name={name}
                            entries={reportCardCriteriaFor(yearLevel, name)}
                            section={sectionsByKey.get(reportCardSubjectKey(name)) || null}
                            teacherName={teacherBySubject[name]}
                            row={rowBySubject[name]}
                        />
                    ))}
                    {page.workHabits && (
                        <PreviewWorkHabits
                            entries={workHabitEntries}
                            section={sectionsByKey.get('work_habits') || null}
                            teacherName={homeroomTeacher}
                        />
                    )}
                </BISPreviewPage>
            ))}
        </>
    );
}

function BISReportPreview({
    card, cards = [], className, termName, term, yearName, homeroomTeacher,
    yearLevel, teacherBySubject = {}, taughtSubjects = [],
    sectionsByKey = new Map(), allSections = new Map(),
    mode = 'preview', assessSubjectKey = 'english', onAssessSubjectChange = null,
    canEditCriteria = false, canEditSubject = null,
    getSectionDraft = null, onSectionDraft = null, onSaveSection = null, onResetSection = null,
    onOpenAssessment = null,
    saveStatus = {}, sectionsLoadError = '',
}) {
    const criteriaSubjects = reportCardSubjectsForYear(yearLevel);
    const descriptors = reportCardDescriptors(yearLevel, teacherBySubject, homeroomTeacher);
    const canEditAny = (descriptor) => (canEditSubject ? canEditSubject(descriptor) : canEditCriteria);

    if (mode === 'assess') {
        const selectedDescriptor = descriptors.find((d) => d.key === assessSubjectKey) || descriptors[0];
        const editableDescriptors = descriptors.filter(canEditAny);
        const descriptor = selectedDescriptor && (canEditAny(selectedDescriptor) || !canEditCriteria)
            ? selectedDescriptor
            : (editableDescriptors[0] || selectedDescriptor);
        const status = descriptor ? saveStatus[`${card.student.id}|${descriptor.key}`] : null;
        const descriptorHasExam = descriptor ? reportCardHasExam(descriptor.label) : false;
        const descriptorRow = descriptor
            ? (card.rows || []).find((r) => canonicalReportCardSubject(r.subject.name) === descriptor.label) || null
            : null;
        const descriptorExamPercentage = descriptorHasExam ? (descriptorRow?.percentage ?? null) : null;
        const descriptorAutoEffort = reportCardEffortForPercentage(descriptorExamPercentage);
        return (
            <Box data-testid="bis-report-preview">
                <Stack spacing={2} data-testid="bis-report-assess">
                    {descriptor && getSectionDraft ? (
                        <CriteriaAssessSection
                            student={card.student}
                            descriptors={descriptors}
                            descriptor={descriptor}
                            draft={getSectionDraft(card.student.id, descriptor)}
                            canEdit={canEditAny(descriptor)}
                            canEditAny={canEditAny}
                            saving={status?.state === 'saving'}
                            status={status || null}
                            sectionsLoadError={sectionsLoadError}
                            hasExam={descriptorHasExam}
                            examPercentage={descriptorExamPercentage}
                            autoEffort={descriptorAutoEffort}
                            onSelectSubject={(key) => onAssessSubjectChange?.(key)}
                            onRating={(criterionId, code) => onSectionDraft?.(
                                card.student.id, descriptor,
                                (cur) => ({ ...cur, ratings: { ...cur.ratings, [criterionId]: code } }),
                            )}
                            onEffort={(value) => onSectionDraft?.(
                                card.student.id, descriptor,
                                (cur) => ({ ...cur, effort: value }),
                            )}
                            onTargets={(value) => onSectionDraft?.(
                                card.student.id, descriptor,
                                (cur) => ({ ...cur, targets: value }),
                            )}
                            onSave={() => onSaveSection?.(card.student, descriptor)}
                            onReset={() => onResetSection?.(card.student, descriptor)}
                        />
                    ) : (
                        <Alert severity="info">
                            Report-card criteria for this year level have not been added yet, so there is nothing to assess here.
                        </Alert>
                    )}
                    {cards.length > 0 && descriptors.length > 0 && onOpenAssessment && (
                        <CriteriaClassProgress
                            cards={cards}
                            descriptors={descriptors}
                            allSections={allSections}
                            selectedSubjectKey={descriptor?.key || 'english'}
                            canEditAny={canEditAny}
                            onOpenAssessment={onOpenAssessment}
                        />
                    )}
                </Stack>
            </Box>
        );
    }

    return (
        <Box data-testid="bis-report-preview">
            <Alert severity="info" sx={{ mb: 2, maxWidth: 900, mx: 'auto' }}>
                {canEditCriteria
                    ? 'Saved criteria ticks print as ✓ on these pages. Use Assess above to tick each learning objective (WT / WW / WA), add the effort and target, then save per subject.'
                    : 'This is a read-only preview. Saved criteria ticks print as ✓ on these pages.'}
                {criteriaSubjects.length > 0
                    ? ` Learning objectives are the Year ${yearLevel} report-card criteria; subjects without criteria yet show placeholders.`
                    : ' Report-card criteria for this year level have not been added yet, so objectives show placeholders.'}
            </Alert>
            <BISReportPages
                card={card}
                className={className}
                termName={termName}
                term={term}
                yearName={yearName}
                homeroomTeacher={homeroomTeacher}
                yearLevel={yearLevel}
                teacherBySubject={teacherBySubject}
                taughtSubjects={taughtSubjects}
                sectionsByKey={sectionsByKey}
            />
        </Box>
    );
}

function TermReportCards({ initialClass = null } = {}) {
    const { user } = useAuth();
    const isTeacherRole = ['main_teacher', 'assistant_teacher', 'subject_teacher'].includes(user?.role);
    const canEditCriteria = user?.role === 'admin' || isTeacherRole;
    // Each class opens its own: when embedded (ClassHome) the host class is
    // selected up front, and teaching staff only ever see their own classes
    // (mine-scoped list, same as Settling In). Admins and other staff see all.
    const loginClass = useMemo(() => (initialClass?.id ? {
        ...initialClass,
        id: String(initialClass.id),
    } : null), [initialClass]);
    const [classId, setClassId] = useState(() => String(loginClass?.id || ''));
    const [termId, setTermId] = useState('');
    const [view, setView] = useState('grid');
    const [previewStudentId, setPreviewStudentId] = useState('');
    // Saved criteria sections keyed `${studentId}|${subjectKey}`, plus
    // per-section unsaved drafts and save status (Settling In pattern).
    const [savedSections, setSavedSections] = useState(() => new Map());
    const [drafts, setDrafts] = useState({});
    const [saveStatus, setSaveStatus] = useState({});
    // BIS preview follows the Settling In split: an Assess workspace for
    // ticking, and a Preview / print mode with print + PDF export.
    const [bisMode, setBisMode] = useState('preview');
    const [assessSubjectKey, setAssessSubjectKey] = useState('english');
    const [bisPrintRequest, setBisPrintRequest] = useState(null);
    const [pdfProgress, setPdfProgress] = useState(null);
    const [pdfError, setPdfError] = useState('');
    const isAdmin = user?.role === 'admin';

    const classes = useApi(
        () => (isTeacherRole ? classApi.list({ mine: 'true' }) : classApi.list()),
        [isTeacherRole],
        { cacheKey: `classes-report-${isTeacherRole ? 'mine' : 'all'}` },
    );
    const classOptions = useMemo(() => {
        const list = classes.data || [];
        if (loginClass && !list.some((c) => String(c.id) === String(loginClass.id))) {
            return [loginClass, ...list];
        }
        return list;
    }, [classes.data, loginClass]);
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

    // Saved BIS-preview criteria ticks for the selected class/term. A load
    // failure (e.g. a class that is not yours) degrades to "nothing saved"
    // with a note in the tick panel instead of blocking the report cards.
    const sectionsState = useApi(
        () => (classId && resolvedTermId
            ? reportCardApi.sections(classId, resolvedTermId)
                .then((r) => ({ sections: r.sections || [], loadError: '' }))
                .catch(() => ({
                    sections: [],
                    loadError: 'Saved criteria ticks could not be loaded for this class and term.',
                }))
            : Promise.resolve({ sections: [], loadError: '' })),
        [classId, resolvedTermId],
        { cacheKey: `report-card-sections-${classId || 'none'}-${resolvedTermId || 'none'}` },
    );
    useEffect(() => {
        const map = new Map();
        (sectionsState.data?.sections || []).forEach((s) => {
            map.set(`${s.studentId}|${s.subjectKey}`, s);
        });
        setSavedSections(map);
    }, [sectionsState.data]);
    useEffect(() => {
        setDrafts({});
        setSaveStatus({});
    }, [classId, resolvedTermId]);

    const getSectionDraft = (studentId, descriptor) => {
        const key = `${studentId}|${descriptor.key}`;
        const saved = savedSections.get(key);
        const draft = drafts[key];
        const ratings = {};
        descriptor.entries.forEach((entry) => {
            ratings[entry.id] = draft?.ratings?.[entry.id] ?? saved?.ratings?.[entry.id] ?? null;
        });
        // Effort auto-fills from the exam percentage for exam subjects when
        // neither a saved effort nor a manual draft choice exists yet.
        // (cards is defined below; this closure only runs after render.)
        const studentCard = cards.find((c) => String(c.student.id) === String(studentId));
        const markRow = studentCard?.rows.find(
            (r) => canonicalReportCardSubject(r.subject.name) === descriptor.label,
        );
        const autoEffort = reportCardEffortForPercentage(
            reportCardHasExam(descriptor.label) ? (markRow?.percentage ?? null) : null,
        );
        return {
            ratings,
            effort: draft?.effort !== undefined ? draft.effort : (saved?.effort ?? autoEffort ?? ''),
            targets: draft?.targets ?? saved?.targets ?? '',
        };
    };

    const updateSectionDraft = (studentId, descriptor, updater) => {
        const key = `${studentId}|${descriptor.key}`;
        setDrafts((prev) => {
            const saved = savedSections.get(key);
            const draft = prev[key];
            const ratings = {};
            descriptor.entries.forEach((entry) => {
                ratings[entry.id] = draft?.ratings?.[entry.id] ?? saved?.ratings?.[entry.id] ?? null;
            });
            const studentCard = cards.find((c) => String(c.student.id) === String(studentId));
            const markRow = studentCard?.rows.find(
                (r) => canonicalReportCardSubject(r.subject.name) === descriptor.label,
            );
            const autoEffort = reportCardEffortForPercentage(
                reportCardHasExam(descriptor.label) ? (markRow?.percentage ?? null) : null,
            );
            const current = {
                ratings,
                effort: draft?.effort !== undefined ? draft.effort : (saved?.effort ?? autoEffort ?? ''),
                targets: draft?.targets ?? saved?.targets ?? '',
            };
            return { ...prev, [key]: updater(current) };
        });
        // Like Settling In: editing a tick/effort/target clears the old
        // save outcome for this section.
        setSaveStatus((prev) => {
            if (!(key in prev)) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const saveCriteriaSection = async (student, descriptor) => {
        const key = `${student.id}|${descriptor.key}`;
        const draft = getSectionDraft(student.id, descriptor);
        setSaveStatus((prev) => ({ ...prev, [key]: { state: 'saving', message: 'Saving…' } }));
        try {
            const result = await reportCardApi.saveSection({
                classId,
                studentId: student.id,
                termId: resolvedTermId,
                subjectName: descriptor.label,
                ratings: draft.ratings,
                effort: draft.effort || null,
                targets: draft.targets,
            });
            const section = { ...result.section, studentId: student.id };
            setSavedSections((prev) => {
                const next = new Map(prev);
                next.set(key, section);
                return next;
            });
            setDrafts((prev) => {
                const next = { ...prev };
                delete next[key];
                return next;
            });
            setSaveStatus((prev) => ({
                ...prev,
                [key]: { state: 'saved', message: `${descriptor.label} saved for ${student.name}.` },
            }));
        } catch (error) {
            setSaveStatus((prev) => ({
                ...prev,
                [key]: {
                    state: 'error',
                    message: error?.message || 'Could not save these ticks. Please try again.',
                },
            }));
        }
    };

    const resetCriteriaSection = (student, descriptor) => {
        const key = `${student.id}|${descriptor.key}`;
        setDrafts((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
        });
        setSaveStatus((prev) => ({
            ...prev,
            [key]: { state: 'saved', message: 'Draft reset to the last saved ratings.' },
        }));
    };

    const classRecord = classOptions.find((c) => String(c.id) === String(classId));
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
    // Which subjects the signed-in user may actually tick in this class,
    // mirroring the backend save rule: admins everything; other teaching
    // staff only subjects assigned to them (Work Habits also for the
    // homeroom main teacher or the assigned English teacher).
    const assignedSubjectKeys = useMemo(() => new Set(
        (assignments.data || [])
            .filter((a) => user?.id && String(a.teacher?.id || '') === String(user.id) && a.subject?.name)
            .map((a) => reportCardSubjectKey(a.subject.name)),
    ), [assignments.data, user?.id]);
    const isHomeroomTeacher = Boolean(
        user?.id && classRecord?.mainTeacher?.id && String(classRecord.mainTeacher.id) === String(user.id),
    );
    const editableSubjectKeys = useMemo(() => {
        if (isAdmin) return null;
        const keys = new Set(assignedSubjectKeys);
        if (isHomeroomTeacher || keys.has('english')) keys.add('work_habits');
        return keys;
    }, [isAdmin, assignedSubjectKeys, isHomeroomTeacher]);
    const canEditSubject = (descriptor) => canEditCriteria
        && (editableSubjectKeys === null || editableSubjectKeys.has(descriptor.key));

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

    const previewSectionsByKey = useMemo(() => {
        const map = new Map();
        if (!previewCard) return map;
        savedSections.forEach((section, key) => {
            const separator = key.indexOf('|');
            const sid = key.slice(0, separator);
            const subjectKey = key.slice(separator + 1);
            if (sid === String(previewCard.student.id)) map.set(subjectKey, section);
        });
        return map;
    }, [savedSections, previewCard]);

    const sectionsByKeyForStudent = (studentId) => {
        const map = new Map();
        savedSections.forEach((section, key) => {
            const separator = key.indexOf('|');
            if (key.slice(0, separator) === String(studentId)) {
                map.set(key.slice(separator + 1), section);
            }
        });
        return map;
    };

    const bisPrintStudents = bisPrintRequest?.studentId
        ? cards.filter((card) => String(card.student.id) === String(bisPrintRequest.studentId))
        : cards;

    useEffect(() => {
        if (!bisPrintRequest) return undefined;
        const handleAfterPrint = () => setBisPrintRequest(null);
        window.addEventListener('afterprint', handleAfterPrint, { once: true });
        window.print();
        return () => window.removeEventListener('afterprint', handleAfterPrint);
    }, [bisPrintRequest]);

    const pdfBusy = Boolean(pdfProgress);
    const pdfReportDetails = {
        className,
        termName,
        yearName,
    };

    const downloadSelectedBisPdf = async () => {
        if (!previewCard || pdfBusy) return;
        setPdfError('');
        setPdfProgress({ kind: 'student', studentName: previewCard.student.name });
        try {
            const element = document.getElementById(`report-card-pdf-student-${previewCard.student.id}`);
            if (!element) throw new Error('The selected student report card is not ready to export.');
            const {
                createReportCardPdf,
                downloadBlob,
                reportCardStudentPdfFilename,
            } = await import('../utils/reportCardPdf');
            const pdf = await createReportCardPdf(element);
            downloadBlob(pdf, reportCardStudentPdfFilename(previewCard.student, pdfReportDetails));
        } catch (error) {
            setPdfError(error?.message || 'Could not create the selected student PDF.');
        } finally {
            setPdfProgress(null);
        }
    };

    const downloadBisPdfZip = async () => {
        if (!cards.length || pdfBusy) return;
        setPdfError('');
        setPdfProgress({ kind: 'zip', stage: 'pdfs', completed: 0, total: cards.length });
        try {
            const {
                createReportCardPdfZip,
                downloadBlob,
                reportCardClassZipFilename,
                reportCardStudentPdfFilename,
            } = await import('../utils/reportCardPdf');
            const entries = cards.map((card) => ({
                element: document.getElementById(`report-card-pdf-student-${card.student.id}`),
                filename: reportCardStudentPdfFilename(card.student, pdfReportDetails),
            }));
            if (entries.some((entry) => !entry.element)) {
                throw new Error('One or more student report cards are not ready to export. Please try again.');
            }
            const zip = await createReportCardPdfZip(entries, (completed, total, stage, percent) => {
                setPdfProgress({ kind: 'zip', stage, completed, total, percent });
            });
            downloadBlob(zip, reportCardClassZipFilename(pdfReportDetails));
        } catch (error) {
            setPdfError(error?.message || 'Could not create the class PDF ZIP.');
        } finally {
            setPdfProgress(null);
        }
    };

    const openAssessment = (studentId, subjectKey) => {
        setPreviewStudentId(studentId);
        if (subjectKey) setAssessSubjectKey(subjectKey);
        setBisMode('assess');
    };

    return (
        <>
            {/* Print rules: show only the card stack, one sheet per page. */}
            <style>{`
                @page { size: A4 portrait; margin: 8mm; }
                #bis-report-print-area { display: none; }
                @media print {
                    body * { visibility: hidden; }
                    #report-print-area, #report-print-area *,
                    #bis-report-print-area, #bis-report-print-area * { visibility: visible; }
                    #report-print-area, #bis-report-print-area { position: absolute; left: 0; top: 0; width: 100%; }
                    #bis-report-print-area { display: block !important; }
                    .report-sheet { margin: 0 auto !important; max-width: 100% !important; border-radius: 0 !important; }
                    #bis-report-print-area .report-card-pdf-page { margin: 0 auto !important; max-width: 100% !important; border-radius: 0 !important; }
                }
            `}</style>

            <PageHeader
                title="Report cards"
                subtitle="Term report sheets built from the saved marks — one page per student, ready to print."
                action={view === 'print' && cards.length > 0 ? (
                    <Button
                        variant="contained" startIcon={<PrintIcon />}
                        onClick={() => window.print()}
                        data-testid="print-cards-button"
                    >
                        Print {cards.length} card{cards.length === 1 ? '' : 's'}
                    </Button>
                ) : view === 'bis-preview' && bisMode === 'preview' && cards.length > 0 ? (
                    <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={0.75}
                        useFlexGap
                        sx={{ flexWrap: { sm: 'wrap' }, justifyContent: { sm: 'flex-end' } }}
                    >
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<DownloadIcon sx={{ fontSize: 17 }} />}
                            sx={{ borderRadius: 1 }}
                            disabled={!previewCard || pdfBusy}
                            onClick={downloadSelectedBisPdf}
                            data-testid="report-card-download-student-pdf-button"
                        >
                            {pdfProgress?.kind === 'student' ? 'Preparing PDF…' : 'Download selected PDF'}
                        </Button>
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<DownloadIcon sx={{ fontSize: 17 }} />}
                            sx={{ borderRadius: 1 }}
                            title="A ZIP containing one separate BIS report-card PDF for each student."
                            aria-label={`Download a separate report-card PDF for each of ${cards.length} students as a ZIP`}
                            disabled={!cards.length || pdfBusy}
                            onClick={downloadBisPdfZip}
                            data-testid="report-card-download-class-zip-button"
                        >
                            {pdfProgress?.kind === 'zip' ? 'Preparing ZIP…' : `Download ${cards.length} PDFs (.zip)`}
                        </Button>
                        <Button
                            size="small"
                            variant="contained"
                            disableElevation
                            startIcon={<PrintIcon sx={{ fontSize: 17 }} />}
                            sx={{ borderRadius: 1 }}
                            onClick={() => setBisPrintRequest({ studentId: null })}
                            data-testid="bis-print-class-button"
                        >
                            Print class reports
                        </Button>
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<PrintIcon sx={{ fontSize: 17 }} />}
                            sx={{ borderRadius: 1 }}
                            disabled={!previewCard}
                            onClick={() => setBisPrintRequest({ studentId: previewCard?.student.id ?? null })}
                            data-testid="bis-print-student-button"
                        >
                            Print selected student
                        </Button>
                    </Stack>
                ) : undefined}
            />

            {pdfError && (
                <Alert severity="error" onClose={() => setPdfError('')} sx={{ mb: 2 }}>
                    {pdfError}
                </Alert>
            )}
            {pdfProgress && (
                <Alert severity="info" role="status" sx={{ mb: 2 }}>
                    {pdfProgress.kind === 'student'
                        ? `Preparing ${pdfProgress.studentName}'s report-card PDF…`
                        : pdfProgress.stage === 'archive'
                            ? `Building the ZIP archive… ${Math.round(pdfProgress.percent || 0)}%`
                            : `Creating student PDFs ${pdfProgress.completed}/${pdfProgress.total}…`}
                </Alert>
            )}

            <Card sx={{ p: 2, mb: 2.5 }}>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }}>
                    <TextField
                        select label="Class" size="small" sx={{ minWidth: 220 }}
                        value={classId} onChange={(e) => setClassId(e.target.value)}
                        disabled={pdfBusy}
                        data-testid="report-class-select"
                    >
                        <MenuItem value=""><em>Choose a class…</em></MenuItem>
                        {classOptions.map((c) => (
                            <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
                        ))}
                    </TextField>
                    <TextField
                        select label="Term" size="small" sx={{ minWidth: 160 }}
                        value={resolvedTermId} onChange={(e) => setTermId(e.target.value)}
                        disabled={pdfBusy}
                        data-testid="report-term-select"
                    >
                        {(terms.data || []).map((t) => (
                            <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>
                        ))}
                    </TextField>
                    <ToggleButtonGroup
                        exclusive size="small" value={view} disabled={pdfBusy}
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
                            select
                            label={bisMode === 'assess' ? 'Student' : 'Preview student'}
                            size="small" sx={{ minWidth: 220 }}
                            value={previewStudentId || cards[0].student.id}
                            disabled={pdfBusy}
                            onChange={(e) => setPreviewStudentId(e.target.value)}
                            data-testid={bisMode === 'assess' ? 'report-card-student-select' : 'report-card-preview-student-select'}
                        >
                            {cards.map((card) => (
                                <MenuItem key={card.student.id} value={card.student.id}>{card.student.name}</MenuItem>
                            ))}
                        </TextField>
                    )}
                    {view === 'bis-preview' && (
                        <ToggleButtonGroup
                            exclusive size="small" value={bisMode} disabled={pdfBusy}
                            onChange={(_, v) => v && setBisMode(v)}
                            data-testid="bis-mode-toggle"
                        >
                            <ToggleButton value="assess" sx={{ textTransform: 'none', fontWeight: 700 }}>Assess</ToggleButton>
                            <ToggleButton value="preview" sx={{ textTransform: 'none', fontWeight: 700 }}>Preview / print</ToggleButton>
                        </ToggleButtonGroup>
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
                            cards={cards}
                            className={className}
                            termName={termName}
                            term={termRecord}
                            yearName={yearName}
                            homeroomTeacher={homeroomTeacher}
                            yearLevel={yearLevel}
                            teacherBySubject={teacherBySubject}
                            taughtSubjects={taughtSubjects}
                            sectionsByKey={previewSectionsByKey}
                            allSections={savedSections}
                            mode={bisMode}
                            assessSubjectKey={assessSubjectKey}
                            onAssessSubjectChange={setAssessSubjectKey}
                            canEditCriteria={canEditCriteria}
                            canEditSubject={canEditSubject}
                            getSectionDraft={getSectionDraft}
                            onSectionDraft={updateSectionDraft}
                            onSaveSection={saveCriteriaSection}
                            onResetSection={resetCriteriaSection}
                            onOpenAssessment={openAssessment}
                            saveStatus={saveStatus}
                            sectionsLoadError={sectionsState.data?.loadError || ''}
                        />
                    ) : (
                        <Alert severity="info">Choose a student for the detailed preview.</Alert>
                    )}
                </DataState>
            )}

            {view === 'bis-preview' && bisMode === 'preview' && cards.length > 0 && (
                <>
                    <Box
                        id="bis-report-print-area"
                        data-testid="bis-report-print-area"
                        aria-hidden="true"
                    >
                        {bisPrintStudents.map((card) => (
                            <BISReportPages
                                key={`print-${card.student.id}`}
                                card={card}
                                className={className}
                                termName={termName}
                                term={termRecord}
                                yearName={yearName}
                                homeroomTeacher={homeroomTeacher}
                                yearLevel={yearLevel}
                                teacherBySubject={teacherBySubject}
                                taughtSubjects={taughtSubjects}
                                sectionsByKey={sectionsByKeyForStudent(card.student.id)}
                            />
                        ))}
                    </Box>
                    <Box
                        id="report-card-pdf-area"
                        data-testid="report-card-pdf-area"
                        aria-hidden="true"
                        sx={{
                            position: 'fixed',
                            top: 0,
                            left: '-10000px',
                            width: '190mm',
                            bgcolor: '#fff',
                            pointerEvents: 'none',
                            zIndex: -1,
                        }}
                    >
                        {cards.map((card) => (
                            <Box
                                key={`pdf-${card.student.id}`}
                                id={`report-card-pdf-student-${card.student.id}`}
                                data-testid={`report-card-pdf-student-${card.student.id}`}
                                sx={{ width: '190mm', bgcolor: '#fff' }}
                            >
                                <BISReportPages
                                    card={card}
                                    className={className}
                                    termName={termName}
                                    term={termRecord}
                                    yearName={yearName}
                                    homeroomTeacher={homeroomTeacher}
                                    yearLevel={yearLevel}
                                    teacherBySubject={teacherBySubject}
                                    taughtSubjects={taughtSubjects}
                                    sectionsByKey={sectionsByKeyForStudent(card.student.id)}
                                    pdfMode
                                />
                            </Box>
                        ))}
                    </Box>
                </>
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
    // every signed-in staff member. Settling In stays admin + main-teacher
    // on this page (subject teachers use Subject Home → Settling In for
    // their own assessments).
    const [reportType, setReportType] = useState(null);
    // Main teachers land on Settling In (their workflow) but may switch;
    // everyone else lands on the Report Card.
    const activeReportType = reportType || (isMainTeacher ? 'settling-in' : 'report-card');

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
                : <TermReportCards initialClass={initialClass} />}
        </>
    );
}
