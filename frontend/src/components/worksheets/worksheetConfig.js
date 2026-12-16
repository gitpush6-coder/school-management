import { Palette, GitCompare, PenTool, Puzzle } from 'lucide-react';

export const CLASS_OPTIONS = [
  'Nursery',
  'LKG',
  'UKG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
];

export const SUBJECT_OPTIONS = ['English', 'Mathematics', 'EVS', 'Other'];

export const WORKSHEET_TYPES = [
  {
    id: 'coloring',
    label: 'Coloring Sheet',
    description: 'Clean outline shapes for coloring practice.',
    icon: Palette,
  },
  {
    id: 'matching',
    label: 'Match the Pairs',
    description: 'Two columns to connect matching items.',
    icon: GitCompare,
  },
  {
    id: 'tracing',
    label: 'Tracing Sheet',
    description: 'Dotted guides and practice lines.',
    icon: PenTool,
  },
  {
    id: 'puzzle',
    label: 'Small Puzzles',
    description: 'Simple counting and observation puzzle.',
    icon: Puzzle,
  },
];

export const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English' },
  { code: 'mr', label: 'Marathi' },
  { code: 'hi', label: 'Hindi' },
];

export const LOCALIZED_TEXT = {
  en: {
    schoolPlaceholder: 'School Name',
    studentNameLabel: 'Student Name',
    dateLabel: 'Date',
    classLabel: 'Class',
    subjectLabel: 'Subject',
    topicFallback: 'General Practice',
    typeTitles: {
      coloring: 'Coloring Worksheet',
      matching: 'Match the Pairs',
      tracing: 'Tracing Worksheet',
      puzzle: 'Mini Activity Puzzle',
    },
    instructions: {
      coloring: 'Instructions: Color the shapes neatly using crayons or colored pencils.',
      matching: 'Instructions: Draw a line from each item on the left to its matching pair on the right.',
      tracing: 'Instructions: Trace carefully along the dotted lines and shapes.',
      puzzle: 'Instructions: Count the shapes in each box and write the correct number.',
    },
    coloringLabels: ['Circle', 'Star', 'House', 'Leaf'],
    matchingLeft: ['Sun', 'Apple', 'Ball', 'Fish'],
    matchingRight: ['Ball', 'Fish', 'Sun', 'Apple'],
    tracingPrompt: 'Trace the letters and shapes:',
    puzzlePrompt: 'Count the shapes and write the number in the box:',
    puzzleQuestion: 'How many?',
  },
  mr: {
    schoolPlaceholder: 'शाळेचे नाव',
    studentNameLabel: 'विद्यार्थ्याचे नाव',
    dateLabel: 'दिनांक',
    classLabel: 'इयत्ता',
    subjectLabel: 'विषय',
    topicFallback: 'सराव कार्यपत्रिका',
    typeTitles: {
      coloring: 'रंगकाम कार्यपत्रिका',
      matching: 'जोड्या जुळवा',
      tracing: 'गिरवण्याचा सराव',
      puzzle: 'छोटे कोडे',
    },
    instructions: {
      coloring: 'सूचना: खालील चित्रांमध्ये सुंदर रंग भरा.',
      matching: 'सूचना: डाव्या बाजूच्या शब्दांची उजव्या बाजूच्या योग्य जोडीशी रेघ ओढून जुळणी करा.',
      tracing: 'सूचना: ठिपक्यांच्या रेषांवर पेन्सिलने काळजीपूर्वक गिरवा.',
      puzzle: 'सूचना: प्रत्येक चौकटीतील आकार मोजा आणि योग्य संख्या लिहा.',
    },
    coloringLabels: ['वर्तुळ', 'चांदणी', 'घर', 'पान'],
    matchingLeft: ['सूर्य', 'सफरचंद', 'चेंडू', 'मासा'],
    matchingRight: ['चेंडू', 'मासा', 'सूर्य', 'सफरचंद'],
    tracingPrompt: 'ठिपक्यांवर गिरवा:',
    puzzlePrompt: 'आकार मोजा आणि चौकटीत संख्या लिहा:',
    puzzleQuestion: 'किती आहेत?',
  },
  hi: {
    schoolPlaceholder: 'विद्यालय का नाम',
    studentNameLabel: 'छात्र का नाम',
    dateLabel: 'दिनांक',
    classLabel: 'कक्षा',
    subjectLabel: 'विषय',
    topicFallback: 'अभ्यास कार्यपत्रक',
    typeTitles: {
      coloring: 'रंग भरने का अभ्यास',
      matching: 'सही जोड़े मिलाएँ',
      tracing: 'रेखाओं पर लिखने का अभ्यास',
      puzzle: 'छोटी पहेली',
    },
    instructions: {
      coloring: 'निर्देश: नीचे दिए गए चित्रों में सुंदर रंग भरें।',
      matching: 'निर्देश: बाईं ओर दिए गए शब्दों को दाईं ओर के सही जोड़े से रेखा खींचकर मिलाएँ।',
      tracing: 'निर्देश: बिंदुओं वाली रेखाओं और अक्षरों पर पेंसिल से सावधानीपूर्वक लिखें।',
      puzzle: 'निर्देश: प्रत्येक डिब्बे में आकृतियों को गिनें और सही संख्या लिखें।',
    },
    coloringLabels: ['गोला', 'तारा', 'घर', 'पत्ता'],
    matchingLeft: ['सूरज', 'सेब', 'गेंद', 'मछली'],
    matchingRight: ['गेंद', 'मछली', 'सूरज', 'सेब'],
    tracingPrompt: 'बिंदुओं पर लिखें:',
    puzzlePrompt: 'आकृतियाँ गिनें और डिब्बे में संख्या लिखें:',
    puzzleQuestion: 'कितने हैं?',
  },
};

export const DEFAULT_WORKSHEET_CONFIG = {
  classLevel: 'UKG',
  subject: 'English',
  customSubject: '',
  topic: '',
  worksheetType: 'coloring',
  language: 'en',
  schoolName: '',
  logoUrl: '',
  logoName: '',
};
