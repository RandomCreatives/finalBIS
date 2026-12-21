const router = require('express').Router();
const multer = require('multer');
const { body, param, query } = require('express-validator');

const { authenticate, authorize, ROLES, TEACHER_ROLES } = require('../middleware/auth');
const {
    authLimiter,
    telegramLimiter,
    telegramWebAppLinkLimiter,
    telegramLinkLimiter,
    validate,
    uploadSingle,
} = require('../middleware/security');

const auth = require('../controllers/auth.controller');
const pub = require('../controllers/public.controller');
const users = require('../controllers/user.controller');
const years = require('../controllers/academicYear.controller');
const classes = require('../controllers/class.controller');
const subjects = require('../controllers/subject.controller');
const assignments = require('../controllers/assignment.controller');
const students = require('../controllers/student.controller');
const studentRequests = require('../controllers/studentRequest.controller');
const payments = require('../controllers/payment.controller');
const attendance = require('../controllers/attendance.controller');
const marksheets = require('../controllers/marksheet.controller');
const settlingInReports = require('../controllers/settlingInReport.controller');
const reportCards = require('../controllers/reportCard.controller');
const assessments = require('../controllers/assessment.controller');
const library = require('../controllers/library.controller');
const clinic = require('../controllers/clinic.controller');
const terms = require('../controllers/term.controller');
const planning = require('../controllers/planning.controller');
const calendar = require('../controllers/calendar.controller');
const timetable = require('../controllers/timetable.controller');
const notices = require('../controllers/notice.controller');
const bellNotifications = require('../controllers/notification.controller');
const threads = require('../controllers/thread.controller');
const tasks = require('../controllers/task.controller');
const dashboard = require('../controllers/dashboard.controller');
const datacenter = require('../controllers/datacenter.controller');
const store = require('../controllers/store.controller');
const permissionRequests = require('../controllers/permissionRequests.controller');
const push = require('../controllers/push.controller');
const conductReports = require('../controllers/conductReports.controller');
const files = require('../controllers/files.controller');
const telegramLink = require('../controllers/telegramLink.controller');
const sync = require('../controllers/sync.controller');

const uuid = (name, where = param) => where(name).isUUID().withMessage(`${name} must be a valid id`);

const STAFF = [ROLES.ADMIN, ...TEACHER_ROLES];
const TEACHING = [ROLES.ADMIN, ROLES.MAIN_TEACHER, ROLES.SUBJECT_TEACHER];
const PASTORAL = [ROLES.ADMIN, ROLES.MAIN_TEACHER, ROLES.ASSISTANT_TEACHER];
const PUSH_ROLES = [ROLES.ADMIN, ROLES.MAIN_TEACHER, ROLES.ASSISTANT_TEACHER, ROLES.SUBJECT_TEACHER];

// =============================================================================
// AUTH  (login is the only unauthenticated endpoint)
// =============================================================================
router.post(
    '/auth/login',
    authLimiter,
    body('email').isEmail().normalizeEmail().withMessage('A valid email is required'),
    body('password').isString().notEmpty().withMessage('Password is required'),
    validate,
    auth.login
);

router.get('/auth/me', authenticate, auth.me);

router.patch(
    '/auth/password',
    authenticate,
    body('currentPassword').isString().notEmpty().withMessage('Current password is required'),
    body('newPassword').isLength({ min: 10 }).withMessage('New password must be at least 10 characters'),
    validate,
    auth.changePassword
);

router.patch(
    '/auth/profile',
    authenticate,
    body('name').optional().trim().notEmpty().withMessage('Name must not be blank'),
    body('phone').optional().trim().isLength({ max: 20 }).withMessage('Phone number is too long'),
    validate,
    auth.updateProfile
);

// "Revoke to basic": an administrator resets a teacher's lost password back
// to the account's basic credential (placeholder / class card password).
router.post(
    '/auth/reset-password/:userId',
    authenticate,
    authorize(ROLES.ADMIN),
    auth.resetUserPassword
);

router.post(
    '/auth/send-verification-code',
    authenticate,
    body('email').isEmail().normalizeEmail().withMessage('A valid Gmail is required'),
    validate,
    auth.sendVerificationCode
);

router.post(
    '/auth/verify-code',
    authenticate,
    body('code').isString().notEmpty().withMessage('Verification code is required'),
    validate,
    auth.verifyCode
);

// Passwordless Gmail sign-in — step one requests a code, step two swaps it
// for a session. Rate-limited like the password login.
router.post(
    '/auth/gmail/request',
    authLimiter,
    body('email').isEmail().normalizeEmail().withMessage('A valid Gmail is required'),
    validate,
    auth.gmailRequestCode
);

router.post(
    '/auth/gmail/verify',
    authLimiter,
    body('email').isEmail().normalizeEmail().withMessage('A valid Gmail is required'),
    body('code').isString().notEmpty().withMessage('Verification code is required'),
    validate,
    auth.gmailVerifyCode
);

// Telegram Login Widget sign-in. The widget payload carries an HMAC signed by
// our bot token; the controller verifies it, so an unlinked/forged payload is
// rejected. Rate-limited like the other sign-in paths.
router.post(
    '/auth/telegram',
    authLimiter,
    body('hash').isString().notEmpty().withMessage('Telegram login data is missing'),
    validate,
    auth.telegramLogin
);

router.post(
    '/auth/telegram-webapp',
    telegramLimiter,
    body('init_data')
        .isString()
        .withMessage('init_data is required')
        .isLength({ min: 1, max: 8192 })
        .withMessage('init_data must be a non-empty string of at most 8192 characters'),
    validate,
    auth.telegramWebApp,
);

router.post(
    '/auth/telegram-webapp/link',
    telegramWebAppLinkLimiter,
    body('init_data')
        .isString()
        .withMessage('init_data is required')
        .isLength({ min: 1, max: 8192 })
        .withMessage('init_data must be a non-empty string of at most 8192 characters'),
    body('email').optional({ values: 'falsy' }).isEmail().withMessage('A valid email is required'),
    body('password').optional({ values: 'falsy' }).isString(),
    body('classPassword').optional({ values: 'falsy' }).isString(),
    body('teacherId').optional({ values: 'falsy' }).isUUID().withMessage('teacherId must be a valid id'),
    validate,
    auth.telegramWebAppLink,
);

// Public on purpose: the login page reads it to render the widget. It only
// exposes the bot's public username, never the token.
router.get('/auth/telegram-config', auth.telegramConfig);

// Demo-stage class-card login: class name doubles as the password and the
// class's main teacher becomes the signed-in identity (real JWT).
router.post(
    '/auth/class-login',
    authLimiter,
    body('className').isString().trim().notEmpty().withMessage('Class name is required'),
    body('password').isString().notEmpty().withMessage('Password is required'),
    validate,
    auth.classLogin
);
router.post(
    '/auth/class-password-login',
    authLimiter,
    body('password').isString().notEmpty().withMessage('Password is required'),
    validate,
    auth.classPasswordLogin
);

// Subject-teacher card sign-in: the directory lists the cards (safe fields
// only); the login verifies the teacher's own account password with bcrypt.
router.get('/auth/subject-teachers', authLimiter, auth.listSubjectTeachers);
router.post(
    '/auth/subject-teacher-login',
    authLimiter,
    body('teacherId').isUUID().withMessage('teacherId is required'),
    body('password').isString().notEmpty().withMessage('Password is required'),
    validate,
    auth.subjectTeacherLogin
);

// =============================================================================
// PUBLIC DIRECTORY — no login, safe fields only (names, classes, subjects).
// =============================================================================
router.get('/public/teachers', pub.listPublicTeachers);
router.get('/public/students', pub.listPublicStudents);

// Self-service Telegram linking from Settings — the signed-in staff member
// authorizes with the widget and the verified identity is attached to their
// own account. The signature check makes forgery impossible.
router.post(
    '/auth/link-telegram',
    authenticate,
    body('hash').isString().notEmpty().withMessage('Telegram login data is missing'),
    validate,
    auth.linkTelegram
);

router.delete('/auth/link-telegram', authenticate, auth.unlinkTelegram);

// One-time Telegram linking — the secure path that works without the Login
// Widget: a signed-in staff member mints a short-lived link and opens it in
// the bot, which binds that Telegram account to their existing staff account.
// Minting is rate-limited per account; the token is single-use.
router.post(
    '/auth/telegram-link',
    authenticate,
    telegramLinkLimiter,
    telegramLink.requestLink
);

// Polling is intentionally NOT on the mint limiter: the Settings card checks
// every few seconds while a link is open, and the global API limiter already
// covers it. Minting stays throttled above.
router.get(
    '/auth/telegram-link/:token',
    authenticate,
    param('token').isString().isLength({ max: 64 }).withMessage('Invalid link token'),
    validate,
    telegramLink.linkStatus
);

router.post('/telegram/send-menu', authenticate, auth.sendBotMenu);

// =============================================================================
// STAFF ACCOUNTS  (admin only)
// =============================================================================
router.get('/users', authenticate, authorize(ROLES.ADMIN), users.listUsers);

router.post(
    '/users',
    authenticate,
    authorize(ROLES.ADMIN),
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().normalizeEmail().withMessage('A valid email is required'),
    body('password').isLength({ min: 10 }).withMessage('Password must be at least 10 characters'),
    body('role').isIn([ROLES.ADMIN, ...TEACHER_ROLES, ROLES.STORE_MANAGER, ROLES.LIBRARIAN, ROLES.NURSE]).withMessage('Invalid role'),
    validate,
    users.createUser
);

router.patch(
    '/users/:id',
    authenticate,
    authorize(ROLES.ADMIN),
    uuid('id'),
    body('role').optional().isIn([ROLES.ADMIN, ...TEACHER_ROLES, ROLES.STORE_MANAGER, ROLES.LIBRARIAN, ROLES.NURSE]),
    body('isActive').optional().isBoolean(),
    validate,
    users.updateUser
);

router.delete('/users/:id', authenticate, authorize(ROLES.ADMIN), uuid('id'), validate, users.deactivateUser);

// =============================================================================
// ACADEMIC YEARS
// =============================================================================
router.get('/academic-years', authenticate, years.listYears);

router.post(
    '/academic-years',
    authenticate,
    authorize(ROLES.ADMIN),
    body('name').trim().notEmpty().withMessage('Year name is required'),
    body('startsOn').isISO8601().withMessage('A start date is required'),
    body('endsOn').isISO8601().withMessage('An end date is required'),
    validate,
    years.createYear
);

router.post(
    '/academic-years/:id/set-current',
    authenticate,
    authorize(ROLES.ADMIN),
    uuid('id'),
    validate,
    years.setCurrentYear
);

// =============================================================================
// CLASSES
// =============================================================================
router.get('/classes', authenticate, classes.listClasses);
router.get('/classes/:id', authenticate, uuid('id'), validate, classes.getClass);

router.post(
    '/classes',
    authenticate,
    authorize(ROLES.ADMIN),
    body('name').trim().notEmpty().withMessage('Class name is required'),
    body('yearLevel').optional({ nullable: true }).isInt({ min: 0 }),
    body('capacity').optional({ nullable: true }).isInt({ min: 1 }),
    validate,
    classes.createClass
);

router.patch('/classes/:id', authenticate, authorize(ROLES.ADMIN), uuid('id'), validate, classes.updateClass);
router.delete('/classes/:id', authenticate, authorize(ROLES.ADMIN), uuid('id'), validate, classes.deleteClass);

// =============================================================================
// SUBJECTS (school-wide catalogue)
// =============================================================================
router.get('/subjects', authenticate, subjects.listSubjects);

router.post(
    '/subjects',
    authenticate,
    authorize(ROLES.ADMIN),
    body('name').trim().notEmpty().withMessage('Subject name is required'),
    body('code').trim().notEmpty().withMessage('Subject code is required'),
    body('taughtBy').optional().isIn(['subject_teacher', 'main_teacher']),
    body('isSemester').optional().isBoolean(),
    validate,
    subjects.createSubject
);

router.patch('/subjects/:id', authenticate, authorize(ROLES.ADMIN), uuid('id'), validate, subjects.updateSubject);
router.delete('/subjects/:id', authenticate, authorize(ROLES.ADMIN), uuid('id'), validate, subjects.deleteSubject);

// =============================================================================
// ASSIGNMENTS — class staffing and subject teaching
// =============================================================================
router.get('/assignments/class-staff', authenticate, assignments.listClassStaff);

router.put(
    '/assignments/class-staff',
    authenticate,
    authorize(ROLES.ADMIN),
    body('classId').isUUID(),
    body('userId').isUUID(),
    body('position').isIn(['main', 'assistant']).withMessage('Position must be main or assistant'),
    validate,
    assignments.assignClassStaff
);

router.post(
    '/assignments/rotate',
    authenticate,
    authorize(ROLES.ADMIN),
    body('classAId').isUUID(),
    body('classBId').isUUID(),
    body('position').isIn(['main', 'assistant']).withMessage('Position must be main or assistant'),
    validate,
    assignments.rotateClassStaff
);

router.delete(
    '/assignments/class-staff/:id',
    authenticate,
    authorize(ROLES.ADMIN),
    uuid('id'),
    validate,
    assignments.removeClassStaff
);

router.get('/assignments/subjects', authenticate, assignments.listSubjectAssignments);

router.put(
    '/assignments/subjects',
    authenticate,
    authorize(ROLES.ADMIN),
    body('classId').isUUID(),
    body('subjectId').isUUID(),
    body('teacherId').optional({ nullable: true }).isUUID(),
    body('sessionsPerWeek').optional().isInt({ min: 0 }),
    validate,
    assignments.upsertSubjectAssignment
);

router.post(
    '/assignments/subjects/bulk',
    authenticate,
    authorize(ROLES.ADMIN),
    body('subjectId').isUUID(),
    body('classIds').isArray({ min: 1 }).withMessage('Select at least one class'),
    body('classIds.*').isUUID(),
    body('teacherId').optional({ nullable: true }).isUUID(),
    validate,
    assignments.bulkAssignSubject
);

router.delete(
    '/assignments/subjects/:id',
    authenticate,
    authorize(ROLES.ADMIN),
    uuid('id'),
    validate,
    assignments.removeSubjectAssignment
);

router.post(
    '/assignments/auto-assign-main',
    authenticate,
    authorize(ROLES.ADMIN),
    body('sessionsPerWeek').optional().isInt({ min: 0 }),
    validate,
    assignments.autoAssignMainTeacherSubjects
);

router.get('/assignments/workload', authenticate, authorize(ROLES.ADMIN), assignments.getWorkload);
router.post('/assignments/magenta-bethelhem', authenticate, authorize(ROLES.ADMIN), assignments.assignMagentaBethelhem);

// =============================================================================
// STUDENTS
// =============================================================================
router.get('/students', authenticate, students.listStudents);
router.get('/students/unassigned', authenticate, students.listUnassigned);

router.get('/settings/teacher-payments', authenticate, payments.getTeacherPaymentVisibility);
router.patch(
    '/settings/teacher-payments',
    authenticate,
    authorize(ROLES.ADMIN),
    body('enabled').isBoolean().withMessage('enabled must be true or false'),
    validate,
    payments.setTeacherPaymentVisibility
);

router.get('/students/payments', authenticate, payments.listPayments);
router.get('/students/:id', authenticate, uuid('id'), validate, students.getStudent);
router.put('/students/:id/payment', authenticate, uuid('id'), validate, payments.setPayment);

router.post(
    '/students/assign',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.MAIN_TEACHER),
    body('studentIds').isArray({ min: 1 }).withMessage('Select at least one student'),
    body('studentIds.*').isUUID(),
    body('classId').isUUID().withMessage('Choose a class'),
    validate,
    students.assignStudents
);

router.post(
    '/students',
    authenticate,
    authorize(...PASTORAL),
    body('admissionNo').trim().notEmpty().withMessage('Admission number is required'),
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('classId').optional({ nullable: true }).isUUID(),
    body('gender').optional({ nullable: true }).isIn(['male', 'female', 'other']),
    body('guardianEmail').optional({ nullable: true, checkFalsy: true }).isEmail().normalizeEmail(),
    validate,
    students.createStudent
);

router.post(
    '/students/import',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.MAIN_TEACHER),
    uploadSingle,
    students.importStudents
);

router.patch(
    '/students/:id',
    authenticate,
    authorize(...PASTORAL),
    uuid('id'),
    body('guardianEmail').optional({ nullable: true, checkFalsy: true }).isEmail().normalizeEmail(),
    validate,
    students.updateStudent
);

router.get(
    '/student-requests',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.MAIN_TEACHER, ROLES.ASSISTANT_TEACHER, ROLES.SUBJECT_TEACHER),
    query('classId').optional({ values: 'falsy' }).isUUID(),
    validate,
    studentRequests.listRequests
);

router.get('/sync/version', authenticate, sync.getSyncVersion);

router.post(
    '/student-requests',
    authenticate,
    authorize(ROLES.MAIN_TEACHER),
    body('name').trim().notEmpty().withMessage('The student\'s full name is required'),
    body('gender').optional({ nullable: true }).isIn(['male', 'female', 'other']),
    body('dateOfBirth').optional({ nullable: true, checkFalsy: true }).isISO8601(),
    body('guardianEmail').optional({ nullable: true, checkFalsy: true }).isEmail().normalizeEmail(),
    body('specialNeeds').optional({ nullable: true }).isBoolean(),
    validate,
    studentRequests.submitRequest
);

router.patch(
    '/student-requests/:id/approve',
    authenticate,
    authorize(ROLES.ADMIN),
    uuid('id'),
    validate,
    studentRequests.approveRequest
);

router.patch(
    '/student-requests/:id/reject',
    authenticate,
    authorize(ROLES.ADMIN),
    uuid('id'),
    validate,
    studentRequests.rejectRequest
);

router.post(
    '/students/:id/transfer',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.MAIN_TEACHER),
    uuid('id'),
    body('toClassId').isUUID().withMessage('A destination class is required'),
    validate,
    students.transferStudent
);

router.get('/students/:id/transfers', authenticate, uuid('id'), validate, students.getTransferHistory);

// =============================================================================
// ATTENDANCE
// =============================================================================
router.post(
    '/attendance',
    authenticate,
    authorize(...STAFF),
    body('classId').isUUID().withMessage('A class is required'),
    body('date').isISO8601().withMessage('A valid date is required'),
    body('subjectId').optional({ nullable: true }).isUUID(),
    body('records').isArray({ min: 1 }).withMessage('At least one attendance record is required'),
    body('records.*.studentId').isUUID(),
    body('records.*.status').isIn(['present', 'absent', 'late', 'excused']),
    validate,
    attendance.markAttendance
);

router.get(
    '/attendance',
    authenticate,
    query('classId').isUUID().withMessage('classId is required'),
    query('date').isISO8601().withMessage('date is required'),
    validate,
    attendance.getClassAttendance
);

router.get('/attendance/summary', authenticate, attendance.getAttendanceSummary);

// Per-student days absent/late for a date range (Report Card Work Habits rows).
router.get(
    '/attendance/report-card-counts',
    authenticate,
    query('classId').isUUID().withMessage('classId is required'),
    query('from').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('from must be YYYY-MM-DD'),
    query('to').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('to must be YYYY-MM-DD'),
    validate,
    attendance.getReportCardCounts
);

// The office's week view: every class's registers Monday–Friday, any week.
router.get(
    '/attendance/week',
    authenticate,
    authorize(ROLES.ADMIN),
    query('date').optional().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('date must be YYYY-MM-DD'),
    validate,
    attendance.getWeekReport
);

// The office's live daily report: every class's register for one day.
router.get(
    '/attendance/daily',
    authenticate,
    authorize(ROLES.ADMIN),
    query('date').optional().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('date must be YYYY-MM-DD'),
    validate,
    attendance.getDailyReport
);

// Monthly review & submission workflow
router.get(
    '/attendance/monthly',
    authenticate,
    query('classId').isUUID().withMessage('classId is required'),
    query('month').matches(/^\d{4}-(0[1-9]|1[0-2])$/).withMessage('month must be YYYY-MM'),
    validate,
    attendance.getMonthlySummary
);

router.get(
    '/attendance/monthly-grid',
    authenticate,
    query('classId').isUUID().withMessage('classId is required'),
    query('month').matches(/^\d{4}-(0[1-9]|1[0-2])$/).withMessage('month must be YYYY-MM'),
    validate,
    attendance.getMonthlyGrid
);

router.post(
    '/attendance/submit',
    authenticate,
    authorize(...STAFF),
    body('classId').isUUID().withMessage('classId is required'),
    body('month').matches(/^\d{4}-(0[1-9]|1[0-2])$/).withMessage('month must be YYYY-MM'),
    validate,
    attendance.submitMonth
);

router.post(
    '/attendance/return',
    authenticate,
    authorize(ROLES.ADMIN),
    body('classId').isUUID().withMessage('classId is required'),
    body('month').matches(/^\d{4}-(0[1-9]|1[0-2])$/).withMessage('month must be YYYY-MM'),
    // The unlock reason is mandatory: returning a submitted month is the one
    // operation that rewrites locked history, so it must leave a paper trail.
    body('note').isString().trim().notEmpty()
        .withMessage('note is required: explain why the month is being returned'),
    validate,
    attendance.returnMonth
);

router.get(
    '/attendance/submissions',
    authenticate,
    query('month').matches(/^\d{4}-(0[1-9]|1[0-2])$/).withMessage('month must be YYYY-MM'),
    validate,
    attendance.listSubmissions
);

router.get(
    '/attendance/report.csv',
    authenticate,
    query('classId').isUUID().withMessage('classId is required'),
    query('month').matches(/^\d{4}-(0[1-9]|1[0-2])$/).withMessage('month must be YYYY-MM'),
    validate,
    attendance.exportCsv
);

router.get(
    '/attendance/report.xlsx',
    authenticate,
    authorize(ROLES.ADMIN),
    query('classId').optional().isUUID().withMessage('classId must be a valid id'),
    query('month').matches(/^\d{4}-(0[1-9]|1[0-2])$/).withMessage('month must be YYYY-MM'),
    validate,
    attendance.exportMonthlyXlsx
);

router.get('/attendance/student/:studentId', authenticate, uuid('studentId'), validate, attendance.getStudentAttendance);

// =============================================================================
// MARKSHEETS
// =============================================================================
router.put(
    '/marksheets',
    authenticate,
    authorize(...TEACHING),
    body('studentId').isUUID(),
    body('subjectId').isUUID(),
    body('termId').optional().isUUID(),
    body('marks').isFloat({ min: 0 }).withMessage('Marks must be zero or greater'),
    body('maxMarks').optional().isFloat({ gt: 0 }),
    validate,
    marksheets.upsertMarksheet
);

// Current-term marksheet exports are read-only and intentionally admin-only,
// including the selected-subject and all-class snapshots.
router.get(
    '/marksheets/export',
    authenticate,
    authorize(ROLES.ADMIN),
    query('termId').isUUID().withMessage('termId is required'),
    query('classId').optional().isUUID().withMessage('classId must be a valid id'),
    query('subjectId').optional().isUUID().withMessage('subjectId must be a valid id'),
    validate,
    marksheets.exportMarksheetData,
);

// Reads are teaching roles only — assistants and store staff have no marks
// access, mirroring the write rules.
router.get('/marksheets', authenticate, authorize(...TEACHING), marksheets.listMarksheets);

router.post(
    '/marksheets/bulk',
    authenticate,
    authorize(...TEACHING),
    body('entries').isArray({ min: 1 }).withMessage('Provide at least one entry'),
    body('entries.*.studentId').isUUID(),
    body('entries.*.subjectId').isUUID(),
    body('entries.*.classId').optional({ nullable: true }).isUUID(),
    body('entries.*.marks').isFloat({ min: 0 }).withMessage('Marks must be zero or greater'),
    body('entries.*.maxMarks').optional({ nullable: true }).isFloat({ gt: 0 }),
    body('classId').optional({ nullable: true }).isUUID(),
    validate,
    marksheets.bulkUpsertMarksheets
);
router.get('/marksheets/student/:studentId', authenticate, authorize(...TEACHING), uuid('studentId'), validate, marksheets.getStudentMarksheet);
router.delete('/marksheets/:id', authenticate, authorize(ROLES.ADMIN, ROLES.MAIN_TEACHER), uuid('id'), validate, marksheets.deleteMarksheet);

// =============================================================================
// SETTLING IN REPORTS — admins and assigned main teachers may open a class.
// Subject teachers use separate routes for assigned-subject progress and one
// selected student's detail; neither route returns main-teacher or other-subject data.
router.get(
    '/settling-in/subject-classes/:classId',
    authenticate,
    authorize(ROLES.SUBJECT_TEACHER),
    uuid('classId'),
    query('termId').isUUID().withMessage('termId is required'),
    validate,
    settlingInReports.getSubjectClassReport
);

router.get(
    '/settling-in/subject-reports/:classId',
    authenticate,
    authorize(ROLES.SUBJECT_TEACHER),
    uuid('classId'),
    query('termId').isUUID().withMessage('termId is required'),
    query('studentId').isUUID().withMessage('studentId is required'),
    query('subjectKey').isIn(['english', 'amharic']).withMessage('Only English and Amharic reports are available'),
    validate,
    settlingInReports.getSubjectTeacherReport
);

// Main teachers can save their own section and Maths, Science, or Global
// Citizenship; subject teachers can save only their assigned English/Amharic
// section. Criteria are resolved from the class, keeping Year 3 and Year 4 distinct.
// =============================================================================
router.get(
    '/settling-in/classes/:classId',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.MAIN_TEACHER),
    uuid('classId'),
    query('termId').isUUID().withMessage('termId is required'),
    validate,
    settlingInReports.getClassReport
);

router.put(
    '/settling-in/sections',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.MAIN_TEACHER, ROLES.SUBJECT_TEACHER),
    body('classId').isUUID(),
    body('studentId').isUUID(),
    body('termId').isUUID(),
    body('subjectKey').isString().trim().notEmpty(),
    body('ratings').custom((value) => value && typeof value === 'object' && !Array.isArray(value))
        .withMessage('Ratings must be an object'),
    validate,
    settlingInReports.saveSection
);

router.put(
    '/settling-in/main-teacher',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.MAIN_TEACHER),
    body('classId').isUUID(),
    body('studentId').isUUID(),
    body('termId').isUUID(),
    body('ratings').custom((value) => value && typeof value === 'object' && !Array.isArray(value))
        .withMessage('Main teacher ratings must be an object'),
    validate,
    settlingInReports.saveMainTeacherSection
);

// =============================================================================
// REPORT CARD SECTIONS — saved BIS-preview criteria ratings (WT/WW/WA ticks,
// effort, targets), following the Settling In section pattern. Teaching staff
// open only their own classes; saves additionally require the caller to be
// assigned to teach that subject in the class (admins may save any section).
// =============================================================================
router.get(
    '/report-cards/sections',
    authenticate,
    query('classId').isUUID().withMessage('classId is required'),
    query('termId').isUUID().withMessage('termId is required'),
    validate,
    reportCards.listSections
);

router.put(
    '/report-cards/sections',
    authenticate,
    authorize(ROLES.ADMIN, ...TEACHER_ROLES),
    body('classId').isUUID(),
    body('studentId').isUUID(),
    body('termId').isUUID(),
    body('subjectName').isString().trim().notEmpty().withMessage('A subject is required'),
    body('ratings').custom((value) => value && typeof value === 'object' && !Array.isArray(value))
        .withMessage('Ratings must be an object'),
    body('effort').optional({ values: 'falsy' }).isIn(['E', 'G', 'S', 'N'])
        .withMessage('Effort must be E, G, S, or N'),
    validate,
    reportCards.saveSection
);

// =============================================================================
// ASSESSMENTS — multiple marked components per subject (Quiz 1, Classwork…)
// =============================================================================
router.post(
    '/assessments',
    authenticate,
    authorize(...TEACHING),
    body('classId').isUUID(),
    body('subjectId').isUUID(),
    body('termId').optional().isUUID(),
    body('label').isString().trim().notEmpty().withMessage('A label is required'),
    body('maxMarks').optional().isFloat({ gt: 0 }).withMessage('maxMarks must be greater than zero'),
    validate,
    assessments.createAssessment
);

router.get(
    '/assessments',
    authenticate,
    authorize(...TEACHING),
    query('classId').isUUID(),
    query('subjectId').isUUID(),
    query('termId').optional().isUUID(),
    validate,
    assessments.listAssessments
);

router.post(
    '/assessments/marks/bulk',
    authenticate,
    authorize(...TEACHING),
    body('classId').isUUID(),
    body('subjectId').isUUID(),
    body('termId').optional().isUUID(),
    body('entries').isArray({ min: 1 }).withMessage('entries must be a non-empty array'),
    body('entries.*.assessmentId').isUUID(),
    body('entries.*.studentId').isUUID(),
    body('entries.*.marks').isFloat({ min: 0 }).withMessage('Marks must be zero or greater'),
    validate,
    assessments.bulkSaveAssessmentMarks
);

router.delete('/assessments/:id', authenticate, authorize(...TEACHING), uuid('id'), validate, assessments.deleteAssessment);

// =============================================================================
// LIBRARY
// =============================================================================
router.get('/library/students', authenticate, authorize(ROLES.ADMIN, ROLES.LIBRARIAN), library.listLibraryStudents);
router.get('/library/loans', authenticate, authorize(ROLES.ADMIN, ROLES.LIBRARIAN), library.listLoans);
router.get('/library/summary', authenticate, authorize(ROLES.ADMIN, ROLES.LIBRARIAN), library.getLibrarySummary);

router.post(
    '/library/loans',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.LIBRARIAN),
    body('studentId').isUUID(),
    body('bookTitle').trim().notEmpty().withMessage('Book title is required'),
    body('dueOn').isISO8601().withMessage('A due date is required'),
    validate,
    library.issueBook
);

router.post('/library/loans/:id/return', authenticate, authorize(ROLES.ADMIN, ROLES.LIBRARIAN), uuid('id'), validate, library.returnBook);

// =============================================================================
// CLINIC
// =============================================================================
router.get('/clinic/students', authenticate, authorize(ROLES.ADMIN, ROLES.NURSE), clinic.listClinicStudents);
router.get('/clinic/visits', authenticate, authorize(ROLES.ADMIN, ROLES.NURSE), clinic.listVisits);
router.get('/clinic/summary', authenticate, authorize(ROLES.ADMIN, ROLES.NURSE), clinic.getClinicSummary);

router.post(
    '/clinic/visits',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.NURSE),
    body('studentId').isUUID(),
    body('complaint').trim().notEmpty().withMessage('A complaint description is required'),
    body('incidentType').isIn([
        'illness', 'injury', 'accident', 'emergency',
        'routine_checkup', 'medication', 'first_aid', 'other',
    ]),
    body('severity').optional().isIn(['minor', 'moderate', 'severe', 'critical']),
    body('outcome').isIn(['returned_to_class', 'sent_home', 'referred_to_hospital', 'observation']),
    validate,
    clinic.recordVisit
);

router.post(
    '/clinic/visits/:id/leave',
    authenticate,
    authorize(ROLES.ADMIN),
    uuid('id'),
    body('decision').isIn(['approved', 'rejected']).withMessage('Decision must be approved or rejected'),
    validate,
    clinic.reviewLeaveRequest
);

// =============================================================================
// TERMS
// =============================================================================
router.get('/terms', authenticate, terms.listTerms);
router.get('/terms/current', authenticate, terms.getCurrentTerm);
router.get('/terms/:id/weeks', authenticate, uuid('id'), validate, terms.getTermWeeks);

router.post(
    '/terms',
    authenticate,
    authorize(ROLES.ADMIN),
    body('name').trim().notEmpty().withMessage('Term name is required'),
    body('termIndex').isInt({ min: 1, max: 6 }).withMessage('Term number must be 1-6'),
    body('startsOn').isISO8601().withMessage('A start date is required'),
    body('endsOn').isISO8601().withMessage('An end date is required'),
    body('academicYearId').optional().isUUID(),
    validate,
    terms.createTerm
);

router.patch('/terms/:id', authenticate, authorize(ROLES.ADMIN), uuid('id'), validate, terms.updateTerm);
router.post('/terms/:id/set-current', authenticate, authorize(ROLES.ADMIN), uuid('id'), validate, terms.setCurrentTerm);
router.delete('/terms/:id', authenticate, authorize(ROLES.ADMIN), uuid('id'), validate, terms.deleteTerm);

// =============================================================================
// PLANNING — schemes of work and lesson plans
//
// Teachers author their own; only the admin reviews and tracks them.
// =============================================================================
router.get('/planning/overview', authenticate, authorize(ROLES.ADMIN), planning.getPlanningOverview);

router.get('/planning/schemes', authenticate, planning.listSchemes);
router.get('/planning/schemes/:id', authenticate, uuid('id'), validate, planning.getScheme);

router.post(
    '/planning/schemes',
    authenticate,
    authorize(...STAFF),
    body('classSubjectId').isUUID().withMessage('Choose a subject you teach'),
    body('title').trim().notEmpty().withMessage('A title is required'),
    body('termId').optional().isUUID(),
    validate,
    planning.createScheme
);

router.patch('/planning/schemes/:id', authenticate, uuid('id'), validate, planning.updateScheme);

router.put(
    '/planning/schemes/:id/weeks/:weekNumber',
    authenticate,
    uuid('id'),
    param('weekNumber').isInt({ min: 1 }).withMessage('Invalid week number'),
    validate,
    planning.updateSchemeWeek
);

router.get('/planning/lesson-plans', authenticate, planning.listLessonPlans);

router.put(
    '/planning/lesson-plans',
    authenticate,
    authorize(...STAFF),
    body('classSubjectId').isUUID().withMessage('Choose a subject you teach'),
    body('weekNumber').isInt({ min: 1 }).withMessage('A week number is required'),
    body('topic').trim().notEmpty().withMessage('A topic is required'),
    body('termId').optional().isUUID(),
    validate,
    planning.upsertLessonPlan
);

router.delete('/planning/lesson-plans/:id', authenticate, uuid('id'), validate, planning.deleteLessonPlan);

// Submit / review. :kind is 'schemes' or 'lesson-plans'.
router.post(
    '/planning/:kind/:id/submit',
    authenticate,
    param('kind').isIn(['schemes', 'lesson-plans']),
    uuid('id'),
    validate,
    planning.submitDocument
);

router.post(
    '/planning/:kind/:id/review',
    authenticate,
    authorize(ROLES.ADMIN),
    param('kind').isIn(['schemes', 'lesson-plans']),
    uuid('id'),
    body('decision').isIn(['approved', 'changes_requested']).withMessage('Invalid decision'),
    validate,
    planning.reviewDocument
);

// =============================================================================
// CALENDAR
// =============================================================================
router.get('/calendar', authenticate, calendar.listEvents);
router.get('/calendar/upcoming', authenticate, calendar.getUpcoming);

router.post(
    '/calendar',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.MAIN_TEACHER),
    body('title').trim().notEmpty().withMessage('A title is required'),
    body('startsOn').isISO8601().withMessage('A start date is required'),
    body('endsOn').optional().isISO8601(),
    body('category').optional().isIn(['event', 'exam', 'meeting', 'holiday', 'trip', 'deadline', 'training']),
    body('audience').optional().isIn(['all', ...TEACHER_ROLES]),
    body('classId').optional({ nullable: true }).isUUID(),
    validate,
    calendar.createEvent
);

router.patch(
    '/calendar/:id',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.MAIN_TEACHER),
    uuid('id'),
    body('category').optional().isIn(['event', 'exam', 'meeting', 'holiday', 'trip', 'deadline', 'training']),
    validate,
    calendar.updateEvent
);

router.delete('/calendar/:id', authenticate, authorize(ROLES.ADMIN, ROLES.MAIN_TEACHER), uuid('id'), validate, calendar.deleteEvent);

// =============================================================================
// TIMETABLE
//
// Reads are open to all staff; the controller narrows what each role sees.
// Only admins may edit the schedule.
// =============================================================================
router.get('/timetable', authenticate, timetable.getTimetable);
router.get('/timetable/my-week', authenticate, timetable.getMyWeek);
router.get('/timetable/my-current', authenticate, timetable.getMyCurrent);

router.get(
    '/timetable/class/:classId/roster',
    authenticate,
    uuid('classId'),
    validate,
    timetable.getClassRoster
);

router.post(
    '/timetable',
    authenticate,
    authorize(ROLES.ADMIN),
    body('classSubjectId').isUUID().withMessage('Choose a subject assignment'),
    body('dayOfWeek').isInt({ min: 1, max: 7 }).withMessage('Day must be 1 (Mon) to 7 (Sun)'),
    body('startsAt').matches(/^\d{2}:\d{2}(:\d{2})?$/).withMessage('Start time must be HH:MM'),
    body('endsAt').matches(/^\d{2}:\d{2}(:\d{2})?$/).withMessage('End time must be HH:MM'),
    validate,
    timetable.createSlot
);

router.patch(
    '/timetable/:id',
    authenticate,
    authorize(ROLES.ADMIN),
    uuid('id'),
    body('dayOfWeek').optional().isInt({ min: 1, max: 7 }),
    validate,
    timetable.updateSlot
);

router.delete('/timetable/:id', authenticate, authorize(ROLES.ADMIN), uuid('id'), validate, timetable.deleteSlot);

// =============================================================================
// STORE REQUESTS — class resource requisitions
//
// Teachers request items for their class; the store manager reviews first,
// then the admin gives the final approval. The approved form is printed and
// kept in the school's records.
// =============================================================================

router.get('/store/requests', authenticate, store.listRequests);
router.get('/store/requests/:id', authenticate, uuid('id'), validate, store.getRequest);

router.post(
    '/store/requests',
    authenticate,
    authorize(...STAFF, ROLES.STORE_MANAGER),
    body('classId').optional({ nullable: true }).isUUID(),
    body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
    body('items.*.item').trim().notEmpty().withMessage('Every item needs a name'),
    body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be a positive number'),
    body('purpose').optional().trim(),
    validate,
    store.createRequest
);

router.patch(
    '/store/requests/:id',
    authenticate,
    uuid('id'),
    body('classId').optional({ nullable: true }).isUUID(),
    body('items').optional().isArray({ min: 1 }),
    body('items.*.item').optional().trim().notEmpty(),
    body('items.*.quantity').optional().isInt({ min: 1 }),
    body('purpose').optional().trim(),
    validate,
    store.updateRequest
);

router.delete('/store/requests/:id', authenticate, uuid('id'), validate, store.cancelRequest);

// Stage one — store manager (admin may stand in while there is no store account).
router.post(
    '/store/requests/:id/store-review',
    authenticate,
    authorize(ROLES.STORE_MANAGER, ROLES.ADMIN),
    uuid('id'),
    body('decision').isIn(['approved', 'rejected']).withMessage('Decision must be approved or rejected'),
    body('note').optional().trim(),
    validate,
    store.storeReview
);

// Stage two — admin only.
router.post(
    '/store/requests/:id/admin-review',
    authenticate,
    authorize(ROLES.ADMIN),
    uuid('id'),
    body('decision').isIn(['approved', 'rejected']).withMessage('Decision must be approved or rejected'),
    body('note').optional().trim(),
    validate,
    store.adminReview
);


// =============================================================================
// PERMISSION REQUESTS (Admin Communications — "Request")
//
// A teacher asks the admin for permission tied to a specific roster student
// (e.g. a parent picking the child up mid-class); the admin approves or
// declines. Teachers manage only their own requests.
// =============================================================================
router.get('/permission-requests', authenticate, permissionRequests.listRequests);

router.post(
    '/permission-requests',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.MAIN_TEACHER, ROLES.SUBJECT_TEACHER),
    body('classId').isUUID(),
    body('studentId').isUUID(),
    body('reason').isString().trim().isLength({ min: 3 }),
    body('pickupTime').optional({ nullable: true }).isISO8601(),
    validate,
    permissionRequests.createRequest
);

router.post(
    '/permission-requests/:id/review',
    authenticate,
    authorize(ROLES.ADMIN),
    uuid('id'),
    body('decision').isIn(['approved', 'declined']),
    body('note').optional().trim(),
    validate,
    permissionRequests.reviewRequest
);

router.delete('/permission-requests/:id', authenticate, uuid('id'), validate, permissionRequests.deleteRequest);

// Admin Communications — unread/badge counters for the admin home.
router.get(
    '/communications/badge-counts',
    authenticate,
    authorize(ROLES.ADMIN),
    permissionRequests.badgeCounts
);

// =============================================================================
// CONDUCT REPORTS (Admin Communications — "Conduct report")
//
// A teacher records student behavior (praise / concern / serious incident)
// for the admin; the admin acknowledges it and eventually marks it actioned,
// noting what was done so the teacher sees the follow-through.
// =============================================================================
router.get('/conduct-reports', authenticate, conductReports.listReports);

router.post(
    '/conduct-reports',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.MAIN_TEACHER, ROLES.SUBJECT_TEACHER),
    body('classId').isUUID(),
    body('studentId').isUUID(),
    body('type').isIn(['praise', 'concern', 'serious']),
    body('body').isString().trim().isLength({ min: 5 }),
    validate,
    conductReports.createReport
);

router.post(
    '/conduct-reports/:id/status',
    authenticate,
    authorize(ROLES.ADMIN),
    uuid('id'),
    body('status').isIn(['acknowledged', 'actioned']),
    body('note').optional().trim(),
    validate,
    conductReports.updateStatus
);

router.delete('/conduct-reports/:id', authenticate, uuid('id'), validate, conductReports.deleteReport);



// =============================================================================
// NOTICES
// =============================================================================
router.get('/notices', authenticate, notices.listNotices);

// The bell — merged announcement + system-nudge feed.
router.get('/notifications', authenticate, bellNotifications.listNotifications);
router.post('/notifications/:id/read', authenticate, uuid('id'), validate, bellNotifications.markNotificationRead);

// Announcements are pushed by the office only — admins, not teachers.
router.post(
    '/notices',
    authenticate,
    authorize(ROLES.ADMIN),
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('body').trim().notEmpty().withMessage('Body is required'),
    body('audience').optional().isIn(['all', ...TEACHER_ROLES]),
    body('requiresAck').optional().isBoolean(),
    body('isPinned').optional().isBoolean(),
    validate,
    notices.createNotice
);

router.patch('/notices/:id', authenticate, authorize(ROLES.ADMIN), uuid('id'), validate, notices.updateNotice);
router.post('/notices/:id/read', authenticate, uuid('id'), validate, notices.markRead);
router.get('/notices/:id/receipts', authenticate, authorize(ROLES.ADMIN), uuid('id'), validate, notices.getReceipts);
router.delete('/notices/:id', authenticate, authorize(ROLES.ADMIN), uuid('id'), validate, notices.deleteNotice);

// =============================================================================
// PUSH NOTIFICATIONS (PWA)
// =============================================================================

router.get('/push/config', authenticate, push.getConfig);
router.get('/push/stats', authenticate, push.getStats);

router.post(
    '/push/subscribe',
    authenticate,
    body('endpoint').isString().notEmpty().withMessage('A valid endpoint is required'),
    body('keys.p256dh').isString().notEmpty().withMessage('p256dh key is required'),
    body('keys.auth').isString().notEmpty().withMessage('auth key is required'),
    validate,
    push.subscribe,
);

const unsubscribeChain = [
    authenticate,
    body('endpoint').isString().notEmpty().withMessage('A valid endpoint is required'),
    validate,
    push.unsubscribe,
];
router.post('/push/unsubscribe', ...unsubscribeChain);
router.delete('/push/unsubscribe', ...unsubscribeChain);

router.post(
    '/push/send',
    authenticate,
    authorize(ROLES.ADMIN),
    body('title').trim().notEmpty().withMessage('A title is required'),
    body('body').trim().notEmpty().withMessage('A body is required'),
    body('url').optional({ values: 'falsy' }).isString(),
    body('audience').optional({ values: 'falsy' }).isIn([...PUSH_ROLES, 'all']),
    body('userIds').optional({ values: 'falsy' }).isArray(),
    body('userIds.*').optional().isUUID(),
    validate,
    push.send,
);

// =============================================================================
// CONVERSATIONS
// =============================================================================
router.get('/threads', authenticate, threads.listThreads);
router.get('/threads/unread-count', authenticate, threads.getUnreadCount);
router.get('/threads/:id', authenticate, uuid('id'), validate, threads.getThread);

router.post(
    '/threads',
    authenticate,
    body('subject').trim().notEmpty().withMessage('A subject is required'),
    body('body').trim().notEmpty().withMessage('A message is required'),
    body('participantIds').isArray({ min: 1 }).withMessage('Choose at least one recipient'),
    body('participantIds.*').isUUID(),
    body('studentId').optional({ nullable: true }).isUUID(),
    body('classId').optional({ nullable: true }).isUUID(),
    body('category').optional().isIn(['general', 'student', 'class', 'academic', 'welfare', 'admin']),
    body('priority').optional().isIn(['low', 'normal', 'high']),
    validate,
    threads.createThread
);

router.post(
    '/threads/:id/messages',
    authenticate,
    uuid('id'),
    body('body').trim().notEmpty().withMessage('Message cannot be empty'),
    validate,
    threads.postMessage
);

router.patch(
    '/threads/:id',
    authenticate,
    uuid('id'),
    body('status').optional().isIn(['open', 'resolved']),
    body('priority').optional().isIn(['low', 'normal', 'high']),
    validate,
    threads.updateThread
);

// =============================================================================
// TASKS
// =============================================================================
router.get('/tasks', authenticate, tasks.listTasks);

router.post(
    '/tasks',
    authenticate,
    authorize(ROLES.ADMIN, ROLES.MAIN_TEACHER),
    body('title').trim().notEmpty().withMessage('A title is required'),
    body('assignedTo').isUUID().withMessage('Choose who the task is for'),
    body('dueOn').optional({ nullable: true }).isISO8601(),
    body('priority').optional().isIn(['low', 'normal', 'high']),
    body('classId').optional({ nullable: true }).isUUID(),
    body('studentId').optional({ nullable: true }).isUUID(),
    validate,
    tasks.createTask
);

router.patch(
    '/tasks/:id',
    authenticate,
    uuid('id'),
    body('status').optional().isIn(['pending', 'in_progress', 'done', 'cancelled']),
    body('priority').optional().isIn(['low', 'normal', 'high']),
    body('assignedTo').optional().isUUID(),
    validate,
    tasks.updateTask
);

router.delete('/tasks/:id', authenticate, uuid('id'), validate, tasks.deleteTask);

// =============================================================================
// DASHBOARD
// =============================================================================
router.get('/dashboard/summary', authenticate, authorize(ROLES.ADMIN), dashboard.getAdminSummary);
router.get('/dashboard/me', authenticate, dashboard.getMySummary);
router.get('/dashboard/data-flow', authenticate, dashboard.getDataFlow);

// =============================================================================
// PUBLIC DATA CENTER
// =============================================================================
router.get('/datacenter/stats', datacenter.getStats);
router.get('/datacenter/academic', datacenter.getAcademic);

// =============================================================================
// FILES (Google Drive integration)
// =============================================================================
const uploadMemory = require('multer')({
    storage: require('multer').memoryStorage(),
    limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
    fileFilter: (req, file, cb) => {
        const allowed = [
            'application/pdf', 'image/', 'video/', 'audio/',
            'application/msword', 'application/vnd.openxmlformats-officedocument',
            'application/vnd.ms-excel', 'application/vnd.ms-powerpoint',
            'text/plain', 'text/csv', 'application/zip',
        ];
        if (allowed.some((t) => file.mimetype.startsWith(t) || file.mimetype === t)) {
            cb(null, true);
        } else {
            cb(new Error(`File type "${file.mimetype}" is not allowed`));
        }
    },
});

router.get('/files', authenticate, files.listFiles);
router.get('/files/:id', authenticate, uuid('id'), validate, files.getFile);
router.post('/files/upload', authenticate, uploadMemory.single('file'), files.uploadFile);
router.get('/files/:id/download', authenticate, uuid('id'), validate, files.downloadFile);
router.delete('/files/:id', authenticate, uuid('id'), validate, files.deleteFile);

module.exports = router;
