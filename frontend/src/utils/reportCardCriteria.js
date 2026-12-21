/*
 * BIS term report-card criteria — learning objectives per year level and
 * subject, shown in the BIS Preview (Report Cards → BIS preview).
 *
 * Sources: "year 3 criteria and table structure.pdf" and
 * "year 4 criteria and table structure .pdf" (the school's filled
 * report-card documents for each year level). Only the objective texts
 * and the Work Habits lists are transcribed here — a sample student's
 * ratings, effort/exam marks, targets and teacher names are
 * student-specific and deliberately NOT included (teachers come from
 * class assignments, exam % from saved marksheets).
 *
 * Page layout follows both documents (identical structure): Work Habits
 * & Social Skills (P/G/S/N columns) above English on page 1, then
 * Mathematics + Science, Global Citizenship + Art + Amharic, then ICT +
 * French + Music + Physical Education. Neither document includes
 * History/Geography, so that page only renders when a student actually
 * has marks in one of those subjects (placeholder objectives until
 * criteria are supplied).
 */

export const REPORT_CARD_SUBJECT_PAGES = [
    { subjects: ['English'], workHabits: true },
    { subjects: ['Mathematics', 'Science'] },
    { subjects: ['Global Citizenship', 'Art', 'Amharic'] },
    { subjects: ['ICT', 'French', 'Music', 'Physical Education'] },
    { subjects: ['History', 'Geography'], onlyWithMarks: true },
];

/** Tick columns for subject sections. */
export const REPORT_CARD_RATING_COLUMNS = ['WT', 'WW', 'WA'];

/** Tick columns for Work Habits & Social Skills (Pleasing/Good/Satisfactory/Needs improvement). */
export const REPORT_CARD_WORK_HABIT_RATING_COLUMNS = ['P', 'G', 'S', 'N'];

const SUBJECT_ALIASES = {
    english: 'English',
    mathematics: 'Mathematics',
    maths: 'Mathematics',
    math: 'Mathematics',
    science: 'Science',
    'global citizenship': 'Global Citizenship',
    amharic: 'Amharic',
    art: 'Art',
    ict: 'ICT',
    it: 'ICT',
    music: 'Music',
    'physical education': 'Physical Education',
    pe: 'Physical Education',
    french: 'French',
    history: 'History',
    geography: 'Geography',
    'work habits & social skills': 'Work Habits & Social Skills',
    work_habits: 'Work Habits & Social Skills',
};

/** Map a stored subject name to the canonical name used in the criteria. */
export const canonicalReportCardSubject = (name) => {
    if (!name) return '';
    const trimmed = String(name).trim();
    return SUBJECT_ALIASES[trimmed.toLowerCase()] || trimmed;
};

export const REPORT_CARD_CRITERIA = {
    3: {
        English: [
            'To sort words up to the third letter and apply ABC order to dictionary and reference tasks.',
            'To write their own non-fiction report, focusing on clear structure, factual accuracy, topic-specific vocabulary and grammar punctuation.',
            'To distinguish fact from opinion, to tell what can be proven true with evidence versus what expresses a personal feeling, belief, or judgment.',
            'To modify root words accurately using spelling rules and morphological patterns.',
            'To use noun phrases purposefully to add precision and description in context.',
            'To select and apply the correct quantifier based on whether the noun is countable or uncountable.',
        ],
        Mathematics: [
            'To read, represent and round three-digit numbers to the nearest 10 and 100 using number lines.',
            'To add and subtract two- and three-digit numbers using partitioning and counting-up strategies, including solving word problems.',
            'To multiply and divide numbers by 3, 4, 5 and 10.',
            'To identify, represent and calculate unit and non-unit fractions of given amounts.',
            'To recognise, represent and calculate amounts of money using pounds and pence.',
            'To measure and convert lengths (metres, centimetres and millimetres) and capacity (litres and millilitres).',
        ],
        Science: [
            'To explain how the shape and structure of different teeth are related to their functions.',
            'To classify animals according to their feeding habits as herbivores, carnivores and omnivores.',
            'To define and distinguish between producers, consumers and prey.',
            'To explain the meaning and importance of food chains and food webs.',
            'To define and identify the different trophic levels in a food chain.',
        ],
        'Global Citizenship': [
            'To define social justice and social injustice.',
            'To explain the differences between wealth and poverty in society.',
            'To identify barriers to equality of opportunity in the past and present.',
            'To define and distinguish between stereotypes, generalisations and assumptions.',
            'To explain how our behaviour can positively or negatively affect ourselves and others.',
            'To demonstrate ways of resolving conflicts peacefully.',
            'To explain the role and responsibilities of a UN Goodwill Ambassador.',
            'To identify different animals and describe their habitats.',
        ],
        Amharic: [
            'To construct words using given letters.',
            'To identify synonyms of given words.',
            'To demonstrate reading comprehension by answering questions based on a text.',
            'To use appropriate punctuation marks correctly in sentences.',
            'To change words from singular to plural and vice versa.',
        ],
        Art: [
            'To know and identify the principles of art.',
            'To understand and demonstrate still-life drawing techniques.',
            'To know and identify Ethiopian art history.',
        ],
        ICT: [
            'To identify and describe different types of computers.',
            'To identify the main parts of a computer and explain their functions.',
            'To differentiate between input and output devices and give examples of each.',
            'To explain how a computer system works.',
        ],
        Music: [
            'To demonstrate an understanding of different rhythmic patterns.',
            'To identify and demonstrate different tempos in music.',
            'To recognise and apply variations in dynamics (loud and soft) in musical performances.',
        ],
        'Physical Education': [
            'To know the correct starting command before a race; ready, get set, go.',
            'To perform activities that help maintain balance and agility during movement.',
            'To learn and perform basic skills of basketball/dribbling and bouncing the ball.',
        ],
        French: [
            'To read, recognise and identify numbers from 0 to 20 in French.',
            'To identify and name the days of the week in French.',
            'To identify and name the months of the year in French.',
            'To recognise, identify and name different colours in French.',
        ],
    },
    4: {
        English: [
            'To use correct irregular past forms, base verbs after future auxiliaries, and consistent tenses within sentences and short paragraphs.',
            'To demonstrate accurate chronological sequencing, include core story elements, and use appropriate language.',
            'To follow, reconstruct, and write chronological narratives or step-by-step procedures.',
            'To build on earlier foundational skills while introducing more complex sentence structures and dialogue.',
            'To include facts and personal details, organize chronologically, keep a consistent point of view and past tense, and apply basic editing conventions.',
            'To organize ideas, connect thoughts, and sequence a narrative before drafting.',
        ],
        Mathematics: [
            'To read, write, compare and order 4-digit numbers and understand place value.',
            'To use mental and written methods to solve addition and subtraction problems.',
            'To recall multiplication and division facts for the 6 and 9 times tables and solve related problems.',
            'To understand fractions and decimals, identify equivalent fractions and convert between fractions and decimals.',
            'To tell and write time, calculate time intervals and measure lengths using appropriate units.',
            'To convert units of measurement (g, kg, ml and L), interpret data and read and construct bar charts.',
        ],
        Science: [
            'To understand variation and classify living things according to their characteristics.',
            'To understand water transportation and describe the pathway of water in plants.',
            'To identify the minerals, fertilizers and other nutrients that plants need for healthy growth.',
            'To identify and explain the main functions of the skeleton.',
            'To identify different types of joints and understand the functions of muscles.',
        ],
        'Global Citizenship': [
            'To understand social justice, injustice, wealth, poverty and equality of opportunity.',
            'To identify ways of challenging injustice and promoting peace, fairness and peaceful conflict resolution.',
            'To understand sustainable development and recognise its importance for protecting the environment and future generations.',
            'To understand biodiversity, climate change and habitat loss and recognise the importance of connecting with and protecting nature.',
        ],
        Amharic: [
            'To construct meaningful and grammatically correct sentences.',
            'To use appropriate punctuation marks correctly.',
            'To demonstrate reading comprehension.',
            'To identify nouns correctly.',
        ],
        Art: [
            'To identify and understand the principles of art.',
            'To understand and demonstrate landscape drawing techniques.',
            'To understand and demonstrate still-life drawing techniques.',
        ],
        ICT: [
            'Understands how to combine text and images.',
            'Understands the importance of planning before filming.',
            'Identifies positive and negative impacts of technology.',
            'Understands the difference between files and folders.',
        ],
        Music: [
            'To understand the basic concept of harmony and how different notes combine.',
            'To write and play a chord correctly.',
            'To sing a harmony part confidently alongside a melody.',
        ],
        'Physical Education': [
            'To understand and demonstrate basic basketball skills and techniques.',
            'To understand and demonstrate basic gymnastics skills, movements and techniques.',
        ],
        French: [
            'To understand the importance of different shapes and colours.',
            'To listen to and respond appropriately to instructions.',
            'To identify common items found in a pencil case.',
            'To recognise and name different animals.',
            'To identify fruits by their colours and shapes.',
        ],
    },
};

export const REPORT_CARD_WORK_HABITS = {
    3: [
        'Comes to school prepared and ready to learn.',
        'Work space and materials are neat and organized.',
        'Uses class time effectively to produce quality work.',
        'Homework is completed and reflected best effort.',
        'Listens attentively during instruction.',
        'Participates in classroom activities and discussions.',
        'Works cooperatively with peers and small groups.',
        'Follows directions in and outside of the classroom.',
        'Respectful towards teacher and other adults on campus.',
        'Treats other students with kindness and respect.',
    ],
    4: [
        'Comes to school prepared and ready to learn.',
        'Work space and materials are neat and organised.',
        'Uses class time effectively to produce quality work.',
        'Homework is completed and reflected best effort.',
        'Listens attentively during instruction.',
        'Participates in classroom activities and discussions.',
        'Works cooperatively with peers and small groups.',
        'Follows directions in and outside of the classroom.',
        'Respectful towards teacher and other adults on campus.',
        'Treats other students with kindness and respect.',
    ],
};

/** Learning objectives for a subject in a year level ([] when not configured). */
export const reportCardObjectivesFor = (yearLevel, subjectName, criteria = REPORT_CARD_CRITERIA) =>
    criteria?.[Number(yearLevel)]?.[canonicalReportCardSubject(subjectName)] || [];

/** Work Habits & Social Skills items for a year level ([] when not configured). */
export const reportCardWorkHabitsFor = (yearLevel, habits = REPORT_CARD_WORK_HABITS) =>
    habits?.[Number(yearLevel)] || [];

/** Subject names that have criteria configured for a year level. */
export const reportCardSubjectsForYear = (yearLevel, criteria = REPORT_CARD_CRITERIA) =>
    Object.keys(criteria?.[Number(yearLevel)] || {});

const subjectSlug = (name) => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

/** Backend subject_key for a report-card subject (matches backend/config/reportCardCriteria.js). */
export const reportCardSubjectKey = (subjectName, yearLevel) => {
    const canonical = canonicalReportCardSubject(subjectName);
    if (canonical === 'Work Habits & Social Skills' || subjectSlug(canonical) === 'work_habits') {
        return 'work_habits';
    }
    return subjectSlug(canonical);
};

/**
 * Criteria entries with stable IDs for a subject — the same IDs the backend
 * validates and snapshots (y{year}-{subject_slug}-{nn}), so saved ratings
 * keyed here line up with report_card_sections rows.
 */
export const reportCardCriteriaFor = (yearLevel, subjectName) => {
    const canonical = canonicalReportCardSubject(subjectName);
    return reportCardObjectivesFor(yearLevel, canonical).map((text, index) => ({
        id: `y${Number(yearLevel)}-${subjectSlug(canonical)}-${String(index + 1).padStart(2, '0')}`,
        text,
    }));
};

/** Work Habits & Social Skills entries with stable IDs (backend work_habits section). */
export const reportCardWorkHabitCriteriaFor = (yearLevel) =>
    reportCardWorkHabitsFor(yearLevel).map((text, index) => ({
        id: `y${Number(yearLevel)}-work_habits-${String(index + 1).padStart(2, '0')}`,
        text,
    }));

/*
 * Effort grades are derived from the exam percentage: 86-100 E (Excellent),
 * 76-85 G (Good), 60-75 S (Satisfactory), below 60 N (Needs Improvement).
 * Art, Music, Physical Education and ICT have no exam (Exam: N/A), so their
 * effort stays teacher-assessed.
 */
export const REPORT_CARD_NO_EXAM_SUBJECTS = new Set([
    'Art',
    'Music',
    'Physical Education',
    'ICT',
]);

export const reportCardHasExam = (subjectName) =>
    !REPORT_CARD_NO_EXAM_SUBJECTS.has(canonicalReportCardSubject(subjectName));

export const reportCardEffortForPercentage = (percentage) => {
    if (percentage === null || percentage === undefined || percentage === '') return null;
    const value = Number(percentage);
    if (!Number.isFinite(value)) return null;
    if (value >= 86) return 'E';
    if (value >= 76) return 'G';
    if (value >= 60) return 'S';
    return 'N';
};
