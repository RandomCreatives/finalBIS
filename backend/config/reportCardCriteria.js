/**
 * BIS term report-card criteria templates (Year 3 / Year 4).
 *
 * Backend mirror of the frontend registry in
 * frontend/src/utils/reportCardCriteria.js (source: the Year 3 and Year 4
 * criteria documents). The controller validates saved ratings against these
 * criterion IDs and snapshots them on each saved section, exactly like the
 * Settling In templates in settlingInCriteria.js. Keep the two registries
 * in sync when criteria change — both sides pin per-subject counts in tests.
 * Criterion IDs are shared with the frontend: y{year}-{subject_slug}-{nn}.
 */

const TEMPLATES = {
  "3": {
    "yearLevel": 3,
    "label": "Year 3",
    "version": "report-card-year-3-2026-27-v1",
    "subjects": [
      {
        "key": "english",
        "label": "English",
        "criteria": [
          {
            "id": "y3-english-01",
            "text": "To sort words up to the third letter and apply ABC order to dictionary and reference tasks."
          },
          {
            "id": "y3-english-02",
            "text": "To write their own non-fiction report, focusing on clear structure, factual accuracy, topic-specific vocabulary and grammar punctuation."
          },
          {
            "id": "y3-english-03",
            "text": "To distinguish fact from opinion, to tell what can be proven true with evidence versus what expresses a personal feeling, belief, or judgment."
          },
          {
            "id": "y3-english-04",
            "text": "To modify root words accurately using spelling rules and morphological patterns."
          },
          {
            "id": "y3-english-05",
            "text": "To use noun phrases purposefully to add precision and description in context."
          },
          {
            "id": "y3-english-06",
            "text": "To select and apply the correct quantifier based on whether the noun is countable or uncountable."
          }
        ]
      },
      {
        "key": "mathematics",
        "label": "Mathematics",
        "criteria": [
          {
            "id": "y3-mathematics-01",
            "text": "To read, represent and round three-digit numbers to the nearest 10 and 100 using number lines."
          },
          {
            "id": "y3-mathematics-02",
            "text": "To add and subtract two- and three-digit numbers using partitioning and counting-up strategies, including solving word problems."
          },
          {
            "id": "y3-mathematics-03",
            "text": "To multiply and divide numbers by 3, 4, 5 and 10."
          },
          {
            "id": "y3-mathematics-04",
            "text": "To identify, represent and calculate unit and non-unit fractions of given amounts."
          },
          {
            "id": "y3-mathematics-05",
            "text": "To recognise, represent and calculate amounts of money using pounds and pence."
          },
          {
            "id": "y3-mathematics-06",
            "text": "To measure and convert lengths (metres, centimetres and millimetres) and capacity (litres and millilitres)."
          }
        ]
      },
      {
        "key": "science",
        "label": "Science",
        "criteria": [
          {
            "id": "y3-science-01",
            "text": "To explain how the shape and structure of different teeth are related to their functions."
          },
          {
            "id": "y3-science-02",
            "text": "To classify animals according to their feeding habits as herbivores, carnivores and omnivores."
          },
          {
            "id": "y3-science-03",
            "text": "To define and distinguish between producers, consumers and prey."
          },
          {
            "id": "y3-science-04",
            "text": "To explain the meaning and importance of food chains and food webs."
          },
          {
            "id": "y3-science-05",
            "text": "To define and identify the different trophic levels in a food chain."
          }
        ]
      },
      {
        "key": "global_citizenship",
        "label": "Global Citizenship",
        "criteria": [
          {
            "id": "y3-global_citizenship-01",
            "text": "To define social justice and social injustice."
          },
          {
            "id": "y3-global_citizenship-02",
            "text": "To explain the differences between wealth and poverty in society."
          },
          {
            "id": "y3-global_citizenship-03",
            "text": "To identify barriers to equality of opportunity in the past and present."
          },
          {
            "id": "y3-global_citizenship-04",
            "text": "To define and distinguish between stereotypes, generalisations and assumptions."
          },
          {
            "id": "y3-global_citizenship-05",
            "text": "To explain how our behaviour can positively or negatively affect ourselves and others."
          },
          {
            "id": "y3-global_citizenship-06",
            "text": "To demonstrate ways of resolving conflicts peacefully."
          },
          {
            "id": "y3-global_citizenship-07",
            "text": "To explain the role and responsibilities of a UN Goodwill Ambassador."
          },
          {
            "id": "y3-global_citizenship-08",
            "text": "To identify different animals and describe their habitats."
          }
        ]
      },
      {
        "key": "amharic",
        "label": "Amharic",
        "criteria": [
          {
            "id": "y3-amharic-01",
            "text": "To construct words using given letters."
          },
          {
            "id": "y3-amharic-02",
            "text": "To identify synonyms of given words."
          },
          {
            "id": "y3-amharic-03",
            "text": "To demonstrate reading comprehension by answering questions based on a text."
          },
          {
            "id": "y3-amharic-04",
            "text": "To use appropriate punctuation marks correctly in sentences."
          },
          {
            "id": "y3-amharic-05",
            "text": "To change words from singular to plural and vice versa."
          }
        ]
      },
      {
        "key": "art",
        "label": "Art",
        "criteria": [
          {
            "id": "y3-art-01",
            "text": "To know and identify the principles of art."
          },
          {
            "id": "y3-art-02",
            "text": "To understand and demonstrate still-life drawing techniques."
          },
          {
            "id": "y3-art-03",
            "text": "To know and identify Ethiopian art history."
          }
        ]
      },
      {
        "key": "ict",
        "label": "ICT",
        "criteria": [
          {
            "id": "y3-ict-01",
            "text": "To identify and describe different types of computers."
          },
          {
            "id": "y3-ict-02",
            "text": "To identify the main parts of a computer and explain their functions."
          },
          {
            "id": "y3-ict-03",
            "text": "To differentiate between input and output devices and give examples of each."
          },
          {
            "id": "y3-ict-04",
            "text": "To explain how a computer system works."
          }
        ]
      },
      {
        "key": "music",
        "label": "Music",
        "criteria": [
          {
            "id": "y3-music-01",
            "text": "To demonstrate an understanding of different rhythmic patterns."
          },
          {
            "id": "y3-music-02",
            "text": "To identify and demonstrate different tempos in music."
          },
          {
            "id": "y3-music-03",
            "text": "To recognise and apply variations in dynamics (loud and soft) in musical performances."
          }
        ]
      },
      {
        "key": "physical_education",
        "label": "Physical Education",
        "criteria": [
          {
            "id": "y3-physical_education-01",
            "text": "To know the correct starting command before a race; ready, get set, go."
          },
          {
            "id": "y3-physical_education-02",
            "text": "To perform activities that help maintain balance and agility during movement."
          },
          {
            "id": "y3-physical_education-03",
            "text": "To learn and perform basic skills of basketball/dribbling and bouncing the ball."
          }
        ]
      },
      {
        "key": "french",
        "label": "French",
        "criteria": [
          {
            "id": "y3-french-01",
            "text": "To read, recognise and identify numbers from 0 to 20 in French."
          },
          {
            "id": "y3-french-02",
            "text": "To identify and name the days of the week in French."
          },
          {
            "id": "y3-french-03",
            "text": "To identify and name the months of the year in French."
          },
          {
            "id": "y3-french-04",
            "text": "To recognise, identify and name different colours in French."
          }
        ]
      }
    ],
    "workHabits": {
      "key": "work_habits",
      "label": "Work Habits & Social Skills",
      "criteria": [
        {
          "id": "y3-work_habits-01",
          "text": "Comes to school prepared and ready to learn."
        },
        {
          "id": "y3-work_habits-02",
          "text": "Work space and materials are neat and organized."
        },
        {
          "id": "y3-work_habits-03",
          "text": "Uses class time effectively to produce quality work."
        },
        {
          "id": "y3-work_habits-04",
          "text": "Homework is completed and reflected best effort."
        },
        {
          "id": "y3-work_habits-05",
          "text": "Listens attentively during instruction."
        },
        {
          "id": "y3-work_habits-06",
          "text": "Participates in classroom activities and discussions."
        },
        {
          "id": "y3-work_habits-07",
          "text": "Works cooperatively with peers and small groups."
        },
        {
          "id": "y3-work_habits-08",
          "text": "Follows directions in and outside of the classroom."
        },
        {
          "id": "y3-work_habits-09",
          "text": "Respectful towards teacher and other adults on campus."
        },
        {
          "id": "y3-work_habits-10",
          "text": "Treats other students with kindness and respect."
        }
      ]
    }
  },
  "4": {
    "yearLevel": 4,
    "label": "Year 4",
    "version": "report-card-year-4-2026-27-v1",
    "subjects": [
      {
        "key": "english",
        "label": "English",
        "criteria": [
          {
            "id": "y4-english-01",
            "text": "To use correct irregular past forms, base verbs after future auxiliaries, and consistent tenses within sentences and short paragraphs."
          },
          {
            "id": "y4-english-02",
            "text": "To demonstrate accurate chronological sequencing, include core story elements, and use appropriate language."
          },
          {
            "id": "y4-english-03",
            "text": "To follow, reconstruct, and write chronological narratives or step-by-step procedures."
          },
          {
            "id": "y4-english-04",
            "text": "To build on earlier foundational skills while introducing more complex sentence structures and dialogue."
          },
          {
            "id": "y4-english-05",
            "text": "To include facts and personal details, organize chronologically, keep a consistent point of view and past tense, and apply basic editing conventions."
          },
          {
            "id": "y4-english-06",
            "text": "To organize ideas, connect thoughts, and sequence a narrative before drafting."
          }
        ]
      },
      {
        "key": "mathematics",
        "label": "Mathematics",
        "criteria": [
          {
            "id": "y4-mathematics-01",
            "text": "To read, write, compare and order 4-digit numbers and understand place value."
          },
          {
            "id": "y4-mathematics-02",
            "text": "To use mental and written methods to solve addition and subtraction problems."
          },
          {
            "id": "y4-mathematics-03",
            "text": "To recall multiplication and division facts for the 6 and 9 times tables and solve related problems."
          },
          {
            "id": "y4-mathematics-04",
            "text": "To understand fractions and decimals, identify equivalent fractions and convert between fractions and decimals."
          },
          {
            "id": "y4-mathematics-05",
            "text": "To tell and write time, calculate time intervals and measure lengths using appropriate units."
          },
          {
            "id": "y4-mathematics-06",
            "text": "To convert units of measurement (g, kg, ml and L), interpret data and read and construct bar charts."
          }
        ]
      },
      {
        "key": "science",
        "label": "Science",
        "criteria": [
          {
            "id": "y4-science-01",
            "text": "To understand variation and classify living things according to their characteristics."
          },
          {
            "id": "y4-science-02",
            "text": "To understand water transportation and describe the pathway of water in plants."
          },
          {
            "id": "y4-science-03",
            "text": "To identify the minerals, fertilizers and other nutrients that plants need for healthy growth."
          },
          {
            "id": "y4-science-04",
            "text": "To identify and explain the main functions of the skeleton."
          },
          {
            "id": "y4-science-05",
            "text": "To identify different types of joints and understand the functions of muscles."
          }
        ]
      },
      {
        "key": "global_citizenship",
        "label": "Global Citizenship",
        "criteria": [
          {
            "id": "y4-global_citizenship-01",
            "text": "To understand social justice, injustice, wealth, poverty and equality of opportunity."
          },
          {
            "id": "y4-global_citizenship-02",
            "text": "To identify ways of challenging injustice and promoting peace, fairness and peaceful conflict resolution."
          },
          {
            "id": "y4-global_citizenship-03",
            "text": "To understand sustainable development and recognise its importance for protecting the environment and future generations."
          },
          {
            "id": "y4-global_citizenship-04",
            "text": "To understand biodiversity, climate change and habitat loss and recognise the importance of connecting with and protecting nature."
          }
        ]
      },
      {
        "key": "amharic",
        "label": "Amharic",
        "criteria": [
          {
            "id": "y4-amharic-01",
            "text": "To construct meaningful and grammatically correct sentences."
          },
          {
            "id": "y4-amharic-02",
            "text": "To use appropriate punctuation marks correctly."
          },
          {
            "id": "y4-amharic-03",
            "text": "To demonstrate reading comprehension."
          },
          {
            "id": "y4-amharic-04",
            "text": "To identify nouns correctly."
          }
        ]
      },
      {
        "key": "art",
        "label": "Art",
        "criteria": [
          {
            "id": "y4-art-01",
            "text": "To identify and understand the principles of art."
          },
          {
            "id": "y4-art-02",
            "text": "To understand and demonstrate landscape drawing techniques."
          },
          {
            "id": "y4-art-03",
            "text": "To understand and demonstrate still-life drawing techniques."
          }
        ]
      },
      {
        "key": "ict",
        "label": "ICT",
        "criteria": [
          {
            "id": "y4-ict-01",
            "text": "Understands how to combine text and images."
          },
          {
            "id": "y4-ict-02",
            "text": "Understands the importance of planning before filming."
          },
          {
            "id": "y4-ict-03",
            "text": "Identifies positive and negative impacts of technology."
          },
          {
            "id": "y4-ict-04",
            "text": "Understands the difference between files and folders."
          }
        ]
      },
      {
        "key": "music",
        "label": "Music",
        "criteria": [
          {
            "id": "y4-music-01",
            "text": "To understand the basic concept of harmony and how different notes combine."
          },
          {
            "id": "y4-music-02",
            "text": "To write and play a chord correctly."
          },
          {
            "id": "y4-music-03",
            "text": "To sing a harmony part confidently alongside a melody."
          }
        ]
      },
      {
        "key": "physical_education",
        "label": "Physical Education",
        "criteria": [
          {
            "id": "y4-physical_education-01",
            "text": "To understand and demonstrate basic basketball skills and techniques."
          },
          {
            "id": "y4-physical_education-02",
            "text": "To understand and demonstrate basic gymnastics skills, movements and techniques."
          }
        ]
      },
      {
        "key": "french",
        "label": "French",
        "criteria": [
          {
            "id": "y4-french-01",
            "text": "To understand the importance of different shapes and colours."
          },
          {
            "id": "y4-french-02",
            "text": "To listen to and respond appropriately to instructions."
          },
          {
            "id": "y4-french-03",
            "text": "To identify common items found in a pencil case."
          },
          {
            "id": "y4-french-04",
            "text": "To recognise and name different animals."
          },
          {
            "id": "y4-french-05",
            "text": "To identify fruits by their colours and shapes."
          }
        ]
      }
    ],
    "workHabits": {
      "key": "work_habits",
      "label": "Work Habits & Social Skills",
      "criteria": [
        {
          "id": "y4-work_habits-01",
          "text": "Comes to school prepared and ready to learn."
        },
        {
          "id": "y4-work_habits-02",
          "text": "Work space and materials are neat and organised."
        },
        {
          "id": "y4-work_habits-03",
          "text": "Uses class time effectively to produce quality work."
        },
        {
          "id": "y4-work_habits-04",
          "text": "Homework is completed and reflected best effort."
        },
        {
          "id": "y4-work_habits-05",
          "text": "Listens attentively during instruction."
        },
        {
          "id": "y4-work_habits-06",
          "text": "Participates in classroom activities and discussions."
        },
        {
          "id": "y4-work_habits-07",
          "text": "Works cooperatively with peers and small groups."
        },
        {
          "id": "y4-work_habits-08",
          "text": "Follows directions in and outside of the classroom."
        },
        {
          "id": "y4-work_habits-09",
          "text": "Respectful towards teacher and other adults on campus."
        },
        {
          "id": "y4-work_habits-10",
          "text": "Treats other students with kindness and respect."
        }
      ]
    }
  }
};

const RATING_ORDER = ['WT', 'WW', 'WA'];
// Work Habits & Social Skills ticks Pleasing/Good/Satisfactory/Needs
// improvement (P/G/S/N) in the criteria documents, not WT/WW/WA.
const WORK_HABIT_RATING_ORDER = ['P', 'G', 'S', 'N'];
const EFFORT_VALUES = ['E', 'G', 'S', 'N'];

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

const canonicalReportCardSubject = (name) => {
    if (!name) return '';
    const trimmed = String(name).trim();
    return SUBJECT_ALIASES[trimmed.toLowerCase()] || trimmed;
};

const getReportCardTemplate = (yearLevel) => {
    const grade = Number(yearLevel);
    return [3, 4].includes(grade) ? TEMPLATES[grade] : null;
};

const getReportCardWorkHabits = (yearLevel) => {
    const template = getReportCardTemplate(yearLevel);
    return template ? template.workHabits : null;
};

const getReportCardSubject = (yearLevel, subjectName) => {
    const template = getReportCardTemplate(yearLevel);
    if (!template || !subjectName) return null;
    const canonical = canonicalReportCardSubject(subjectName);
    if (canonical === template.workHabits.label) return template.workHabits;
    const key = canonical.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    return template.subjects.find((subject) => subject.label === canonical || subject.key === key) || null;
};

module.exports = {
    getReportCardTemplate,
    getReportCardSubject,
    getReportCardWorkHabits,
    canonicalReportCardSubject,
    RATING_ORDER,
    WORK_HABIT_RATING_ORDER,
    EFFORT_VALUES,
};
