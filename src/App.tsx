import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { Language } from './content'
import {
  createChat,
  getCurrentUser,
  listAssignments,
  listChats,
  loadAssignment,
  loadChat,
  loadDueConcepts,
  loadProgress,
  saveVivaState,
  saveChatTitle,
  searchVivaGrounding,
  saveChatMessages,
  savePractice,
  signIn,
  signOut,
  signUp,
  type Assignment,
  type ChatMessage,
  type ChatSummary,
  type DueConcept,
  type PracticeConcept,
  type Scorecard,
  type User,
  type UserRole,
} from './chatApi'
import { connectLivePractice, type LivePracticeConnection } from './livePractice'
import { getBuiltInPack, type StudyPassage } from './studyMaterials'
import { extractStudyFiles } from './studyFileParsing'
import { VivaSessionRail } from './components/VivaSessionRail'
import { VivaSetupConsole } from './components/VivaSetupConsole'
import { VivaRoomDashboard } from './components/VivaRoomDashboard'
import { VivaScorecard } from './components/VivaScorecard'
import { ReviewQueue } from './components/ReviewQueue'
import { AssignmentList } from './components/AssignmentList'
import { TeacherPanel } from './components/TeacherPanel'
import {
  TURN_SCORES,
  conceptsFromLabels,
  createVivaConcepts,
  createSetupVivaState,
  type PracticeType,
  type VivaMode,
  type VivaPlanUpdate,
  type VivaState,
  type VivaSummaryUpdate,
} from './viva'
import './App.css'

type Phase = 'ready' | 'connecting' | 'live' | 'debriefing' | 'completed' | 'error'
type AuthMode = 'login' | 'register'

interface ChatPreset {
  topic: string
  subject: string
  classGrade: number | null
  concepts: string[]
  assignmentCode?: string
}

const ui = {
  en: {
    tagline: 'A space to think out loud',
    login: 'Sign in',
    register: 'Create account',
    email: 'Email',
    password: 'Password (10+ characters)',
    welcomeBack: 'Welcome back',
    createYourAccount: 'Create your SpeakLab account',
    authHint: 'Your practice sessions, scores, and XP are private to your account.',
    authError: 'Could not connect to SpeakLab. Check that the app server is running.',
    chats: 'Your chats',
    newChat: 'New chat',
    totalXp: 'Cumulative XP',
    recentProgress: 'This Viva',
    firstSession: 'First',
    latestAverage: 'Latest',
    scoreAverage: 'Average',
    xpShort: 'XP',
    noProgress: 'Complete a practice to start your progress trail.',
    signOut: 'Sign out',
    placeholder: 'What can we practise today?',
    welcomeTitle: 'What can I do for you?',
    welcomeCopy: 'Tell me the subject, topic, or speaking skill you want to work on. Add notes if you like.',
    examples: ['Physics viva: electric fields', 'Practise explaining photosynthesis', 'Help me speak English more clearly'],
    addFiles: 'Add study material',
    removeFiles: 'Remove files',
    filesLoading: 'Reading files…',
    filesReady: 'PDF, DOCX, and TXT · read in this browser',
    startPractice: 'Start practice',
    newViva: '+ New Viva',
    newSpeakingPractice: '+ Speaking Practice',
    railProgress: 'Practice progress',
    inProgress: 'In Progress',
    completed: 'Completed',
    needsReview: 'Needs Review',
    ncert: 'NCERT',
    openDomain: 'Open Domain',
    conceptsDefended: 'Defended',
    noVivas: 'Start a viva to track its concept progress.',
    setupEyebrow: 'Your practice space',
    setupTitle: 'Prepare your viva',
    setupDescription: 'Choose a chapter or speak about any topic. For school subjects, SpeakLab checks NCERT first, then uses general knowledge when needed.',
    speakingTitle: 'What would you like to practise saying?',
    speakingDescription: 'Choose a goal such as everyday English, a presentation, an interview, or simply speaking with more ease.',
    speakingGoal: 'Speaking goal',
    speakingGoalPlaceholder: 'e.g. Practise everyday English conversation',
    topicLabel: 'Topic or chapter',
    topicPlaceholder: 'e.g. Class 10 electricity, or photosynthesis',
    classLabel: 'NCERT class',
    anyClass: 'Auto-detect / open topic',
    subjectLabel: 'Subject',
    subjectPlaceholder: 'Physics, Biology, English…',
    sessionLanguage: 'Session language',
    interfaceLanguage: 'Interface language',
    modeLabel: 'Examiner mode',
    speakingModeLabel: 'Practice style',
    supportive: 'Supportive Coach',
    supportiveHint: 'Patient pauses, gentle hints, Hinglish welcome',
    strict: 'Strict Viva Examiner',
    strictHint: 'Step-by-step reasoning and tough follow-ups',
    speakingSupportive: 'Relaxed conversation',
    speakingSupportiveHint: 'Patient prompts, gentle suggestions, no pressure',
    speakingStrict: 'Focused speaking drill',
    speakingStrictHint: 'Clear prompts and direct feedback on expression',
    timeLimit: 'Time limit (optional)',
    setTimeLimit: 'Set a time limit',
    noTimeLimit: 'No limit — practise for as long as you like.',
    minutes: 'Minutes',
    timeLimitEndHint: 'We’ll warn you, then finish the session when time runs out.',
    timeLimitInvalid: 'Enter a whole number of minutes greater than zero.',
    timeRemaining: 'left',
    timeLimitWarning: 'Your time limit is almost up. SpeakLab will wrap up when it reaches zero.',
    timeLimitReached: 'Time is up. SpeakLab is preparing your scorecard.',
    upload: 'Add notes',
    startViva: 'Start Viva',
    resumeViva: 'Resume Viva',
    speakingRecapTitle: 'Speaking practice recap',
    speakingRecapSummary: 'A quick review of your speaking session and what to try next.',
    continueSpeakingPractice: 'Continue this practice',
    startSpeaking: 'Start speaking practice',
    speakingRoom: 'Speaking practice',
    speakingPrompt: 'YOUR PRACTICE PROMPT',
    speakingSource: 'Speaking Practice',
    defaultSpeakingTitle: 'Speaking Practice',
    grounding: 'Checking NCERT…',
    room: 'Live viva room',
    coverage: 'Concept coverage',
    defended: 'Defended',
    currentQuestion: 'CURRENT QUESTION',
    waiting: 'Listening for your answer…',
    needTime: 'Need 5s to Think',
    holdActive: 'Take your time…',
    notepad: 'Examiner notepad',
    coreClaim: 'Core claim',
    awaitingTurn: 'Your key idea will appear here after your first answer.',
    logicStatus: 'Logic status',
    verdict: 'Turn verdict',
    xpDelta: 'XP delta',
    xpSettled: 'Settles after scorecard',
    accessNote: 'Accessibility note',
    micDropTitle: 'SpeakLab scorecard',
    micDropSummary: 'A clear look at what you defended well and what to revisit next.',
    vivaXp: 'Session XP',
    unprobed: 'Unprobed',
    probing: 'Probing',
    defendedState: 'Defended',
    ncertBadge: 'Grounded in NCERT Class',
    openBadge: 'Open Domain Mode · General Knowledge',
    mastery: 'Mastery',
    conceptBreakdown: 'Concept mastery',
    micDropTurn: 'Best answer',
    stumble: 'Biggest stumble',
    modelFix: 'Model fix',
    drillWeak: 'Drill weak concepts',
    vivaScorecard: 'Performance scorecard',
    drillStart: 'Resume this viva and drill weak concepts',
    startVoiceChat: 'Start my chat for today',
    voiceChatHint: 'Start speaking right away. Tell SpeakLab what you want to explore today.',
    continuePractice: 'Practise this',
    connecting: 'Connecting…',
    listening: 'Listening',
    debriefing: 'Preparing your debrief…',
    finish: 'Finish practice',
    emptyChat: 'Your practice conversation will appear here.',
    coach: 'SpeakLab',
    you: 'You',
    title: 'SpeakLab',
    subtitle: 'Practise speaking, learn through conversation, and build confidence.',
    language: 'Interface language',
    english: 'English',
    hindi: 'हिन्दी',
    chatError: 'Could not save this chat. Please try again.',
    startAnother: 'Share another goal to start a new practice in this chat.',
    scorecard: 'Session scorecard',
    vocal: 'Vocal delivery',
    accuracy: 'Accuracy',
    clarity: 'Viva clarity',
    languageScore: 'Language',
    notEnough: 'Not enough evidence',
    xpEarned: '+{xp} XP earned',
    badge: 'Badge',
    finisher: 'Practice Finisher',
    champion: 'Viva Champion',
    communicator: 'Clear Communicator',
    risingStar: 'Rising Star',
    brave: 'Brave Beginner',
    scoreNote: 'Coaching estimates, not grades. Vocal delivery reflects audible presentation, not how you feel inside.',
    readyTitle: 'Ready when you are',
    attachHint: 'Attach notes, then describe what you want to practise.',
    userLabel: 'Learner',
    historyTitle: 'Your progress',
    recentSessions: 'Recent sessions',
    noChats: 'No chats yet. Start one whenever you’re ready.',
    privacy: 'Your account and progress are stored in this app’s local SQLite database. Live audio is sent to Google Gemini.',
    retryQuestion: 'Retry this exact question',
    retryTitle: 'Practice loop',
    previousAnswer: 'Your previous answer',
    retryAnswer: 'Your retry',
    turnScore: 'Turn score',
    reviewDue: 'Due for review',
    assignments: 'Assignments',
    assignmentDone: 'Done',
    assignmentClass: 'Class',
    accountType: 'I am a',
    studentRole: 'Student',
    teacherRole: 'Teacher',
    roleHint: 'This can’t be changed later. Teachers assign vivas and see class results; students practise.',
  },
  hi: {
    tagline: 'बोलकर सीखने की जगह',
    login: 'साइन इन',
    register: 'खाता बनाएँ',
    email: 'ईमेल',
    password: 'पासवर्ड (कम-से-कम 10 अक्षर)',
    welcomeBack: 'वापस स्वागत है',
    createYourAccount: 'अपना SpeakLab खाता बनाएँ',
    authHint: 'आपकी चैट, अंक और अभ्यास XP सिर्फ़ आपके खाते में रहेंगे।',
    authError: 'SpeakLab से कनेक्ट नहीं हो पाया। ऐप सर्वर चल रहा है या नहीं जाँचें।',
    chats: 'आपकी चैट',
    newChat: 'नई चैट',
    totalXp: 'कुल XP',
    recentProgress: 'इस वाइवा की प्रगति',
    firstSession: 'पहला',
    latestAverage: 'नवीनतम',
    scoreAverage: 'औसत',
    xpShort: 'XP',
    noProgress: 'प्रगति शुरू करने के लिए एक अभ्यास पूरा करें।',
    signOut: 'साइन आउट',
    placeholder: 'आज किसका अभ्यास करें?',
    welcomeTitle: 'आज किसमें मदद करूँ?',
    welcomeCopy: 'विषय, टॉपिक या बोलने का कौशल बताएँ। चाहें तो अपने नोट्स भी जोड़ें।',
    examples: ['भौतिकी मौखिक परीक्षा: विद्युत क्षेत्र', 'प्रकाश संश्लेषण समझाने का अभ्यास', 'अंग्रेज़ी अधिक स्पष्ट बोलना'],
    addFiles: 'पढ़ाई की सामग्री जोड़ें',
    removeFiles: 'फ़ाइलें हटाएँ',
    filesLoading: 'फ़ाइलें पढ़ी जा रही हैं…',
    filesReady: 'PDF, DOCX और TXT · इसी ब्राउज़र में पढ़ी जाएँगी',
    startPractice: 'अभ्यास शुरू करें',
    newViva: '+ नया वाइवा',
    newSpeakingPractice: '+ बोलने का अभ्यास',
    railProgress: 'अभ्यास की प्रगति',
    inProgress: 'जारी है',
    completed: 'पूरा',
    needsReview: 'दोहराएँ',
    ncert: 'NCERT',
    openDomain: 'खुला विषय',
    conceptsDefended: 'समझाए',
    noVivas: 'प्रगति देखने के लिए वाइवा शुरू करें।',
    setupEyebrow: 'आपका अभ्यास',
    setupTitle: 'अपना वाइवा तैयार करें',
    setupDescription: 'अध्याय चुनें या कोई भी विषय बताएँ। स्कूल के विषयों के लिए SpeakLab पहले NCERT खोजेगा, फिर सामान्य जानकारी का उपयोग करेगा।',
    speakingTitle: 'आप किसका बोलकर अभ्यास करना चाहेंगे?',
    speakingDescription: 'रोज़मर्रा की हिंदी/अंग्रेज़ी, प्रस्तुति, इंटरव्यू या सहजता से बोलने का लक्ष्य चुनें।',
    speakingGoal: 'बोलने का लक्ष्य',
    speakingGoalPlaceholder: 'जैसे रोज़मर्रा की अंग्रेज़ी बातचीत का अभ्यास',
    topicLabel: 'विषय या अध्याय',
    topicPlaceholder: 'जैसे कक्षा 10 विद्युत या प्रकाश संश्लेषण',
    classLabel: 'NCERT कक्षा',
    anyClass: 'स्वतः पहचानें / खुला विषय',
    subjectLabel: 'विषय',
    subjectPlaceholder: 'भौतिकी, जीवविज्ञान, अंग्रेज़ी…',
    sessionLanguage: 'अभ्यास की भाषा',
    interfaceLanguage: 'इंटरफ़ेस की भाषा',
    modeLabel: 'परीक्षक का तरीका',
    speakingModeLabel: 'अभ्यास का तरीका',
    supportive: 'सहायक कोच',
    supportiveHint: 'धैर्य, संकेत, Hinglish का स्वागत',
    strict: 'सख़्त वाइवा परीक्षक',
    strictHint: 'चरणबद्ध तर्क और कठिन सवाल',
    speakingSupportive: 'आराम से बातचीत',
    speakingSupportiveHint: 'धैर्य से संकेत, बिना दबाव के सुझाव',
    speakingStrict: 'केंद्रित बोलने का अभ्यास',
    speakingStrictHint: 'स्पष्ट संकेत और अभिव्यक्ति पर सीधी प्रतिक्रिया',
    timeLimit: 'समय सीमा (वैकल्पिक)',
    setTimeLimit: 'समय सीमा तय करें',
    noTimeLimit: 'कोई सीमा नहीं — जितनी देर चाहें अभ्यास करें।',
    minutes: 'मिनट',
    timeLimitEndHint: 'समय पूरा होने से पहले चेतावनी मिलेगी, फिर अभ्यास समाप्त होगा।',
    timeLimitInvalid: 'शून्य से बड़ी पूरी मिनट संख्या दर्ज करें।',
    timeRemaining: 'बाकी',
    timeLimitWarning: 'समय सीमा पास आ रही है। समय पूरा होने पर SpeakLab अभ्यास समेटेगा।',
    timeLimitReached: 'समय पूरा हुआ। SpeakLab आपका स्कोरकार्ड तैयार कर रहा है।',
    upload: 'नोट्स जोड़ें',
    startViva: 'वाइवा शुरू करें',
    resumeViva: 'वाइवा जारी रखें',
    speakingRecapTitle: 'बोलने के अभ्यास का सार',
    speakingRecapSummary: 'आपके बोलने के अभ्यास और आगे की कोशिशों का संक्षिप्त सार।',
    continueSpeakingPractice: 'इस अभ्यास को जारी रखें',
    startSpeaking: 'बोलने का अभ्यास शुरू करें',
    speakingRoom: 'बोलने का अभ्यास',
    speakingPrompt: 'आपका अभ्यास संकेत',
    speakingSource: 'बोलने का अभ्यास',
    defaultSpeakingTitle: 'बोलने का अभ्यास',
    grounding: 'NCERT खोज रहे हैं…',
    room: 'लाइव वाइवा कक्ष',
    coverage: 'अवधारणा प्रगति',
    defended: 'समझाए',
    currentQuestion: 'वर्तमान प्रश्न',
    waiting: 'आपका जवाब सुन रहे हैं…',
    needTime: 'सोचने के लिए 5 सेकंड',
    holdActive: 'आराम से सोचें…',
    notepad: 'परीक्षक के नोट्स',
    coreClaim: 'मुख्य दावा',
    awaitingTurn: 'पहले जवाब के बाद आपकी मुख्य बात यहाँ दिखेगी।',
    logicStatus: 'तर्क की स्थिति',
    verdict: 'जवाब का मूल्यांकन',
    xpDelta: 'XP',
    xpSettled: 'स्कोरकार्ड के बाद',
    accessNote: 'सुलभता नोट',
    micDropTitle: 'SpeakLab स्कोरकार्ड',
    micDropSummary: 'आपने किन बातों का अच्छा बचाव किया और आगे क्या दोहराना है, इसका स्पष्ट सार।',
    vivaXp: 'सत्र XP',
    unprobed: 'अभी नहीं पूछा',
    probing: 'और पूछ रहे हैं',
    defendedState: 'समझाया',
    ncertBadge: 'NCERT कक्षा से जुड़ा',
    openBadge: 'खुला विषय · सामान्य ज्ञान',
    mastery: 'महारत',
    conceptBreakdown: 'अवधारणा की महारत',
    micDropTurn: 'सबसे अच्छा जवाब',
    stumble: 'जहाँ अटके',
    modelFix: 'बेहतर जवाब',
    drillWeak: 'कमज़ोर अवधारणाओं का अभ्यास',
    vivaScorecard: 'प्रदर्शन स्कोरकार्ड',
    drillStart: 'कमज़ोर अवधारणाओं का अभ्यास जारी रखें',
    startVoiceChat: 'आज की चैट शुरू करें',
    voiceChatHint: 'सीधे बोलना शुरू करें। SpeakLab को बताएँ कि आज आप क्या सीखना चाहते हैं।',
    continuePractice: 'इसका अभ्यास करें',
    connecting: 'कनेक्ट हो रहा है…',
    listening: 'सुन रहे हैं',
    debriefing: 'अभ्यास की प्रतिक्रिया तैयार हो रही है…',
    finish: 'अभ्यास समाप्त करें',
    emptyChat: 'आपकी अभ्यास बातचीत यहाँ दिखाई देगी।',
    coach: 'SpeakLab',
    you: 'आप',
    title: 'SpeakLab',
    subtitle: 'बोलने का अभ्यास करें, बातचीत से सीखें और आत्मविश्वास बढ़ाएँ।',
    language: 'इंटरफ़ेस की भाषा',
    english: 'English',
    hindi: 'हिन्दी',
    chatError: 'चैट सहेजी नहीं जा सकी। फिर कोशिश करें।',
    startAnother: 'इसी चैट में नया अभ्यास शुरू करने के लिए अपना अगला लक्ष्य लिखें।',
    scorecard: 'सत्र का स्कोरकार्ड',
    vocal: 'बोलने का अंदाज़',
    accuracy: 'सटीकता',
    clarity: 'जवाब की स्पष्टता',
    languageScore: 'भाषा',
    notEnough: 'पर्याप्त प्रमाण नहीं',
    xpEarned: '+{xp} XP मिले',
    badge: 'बैज',
    finisher: 'अभ्यास पूरा',
    champion: 'वाइवा चैंपियन',
    communicator: 'स्पष्ट वक्ता',
    risingStar: 'उभरता सितारा',
    brave: 'साहसी शुरुआत',
    scoreNote: 'ये अभ्यास के अनुमान हैं, परीक्षा के अंक नहीं। बोलने का स्कोर सुनाई देने वाली प्रस्तुति दर्शाता है, भीतरी भावना नहीं।',
    readyTitle: 'जब चाहें शुरू करें',
    attachHint: 'नोट्स जोड़ें और बताएँ कि किसका अभ्यास करना है।',
    userLabel: 'सीखने वाला',
    historyTitle: 'आपकी प्रगति',
    recentSessions: 'हाल के सत्र',
    noChats: 'अभी कोई चैट नहीं। जब चाहें नई चैट शुरू करें।',
    privacy: 'आपका खाता और प्रगति इस ऐप के SQLite डेटाबेस में सहेजे जाते हैं। लाइव ऑडियो Google Gemini को भेजा जाता है।',
    retryQuestion: 'यही प्रश्न फिर से करें',
    retryTitle: 'अभ्यास लूप',
    previousAnswer: 'आपका पिछला जवाब',
    retryAnswer: 'आपका नया जवाब',
    turnScore: 'जवाब का स्कोर',
    reviewDue: 'दोहराने का समय',
    assignments: 'असाइनमेंट',
    assignmentDone: 'पूरा',
    assignmentClass: 'कक्षा',
    accountType: 'मैं हूँ',
    studentRole: 'विद्यार्थी',
    teacherRole: 'शिक्षक',
    roleHint: 'इसे बाद में बदला नहीं जा सकता। शिक्षक वाइवा सौंपते हैं और कक्षा के नतीजे देखते हैं; विद्यार्थी अभ्यास करते हैं।',
  },
} satisfies Record<Language, Record<string, string | string[]>>

function readScorecard(transcript: string): Scorecard | null {
  const marker = Math.max(
    transcript.toLowerCase().lastIndexOf('scorecard'),
    transcript.lastIndexOf('स्कोरकार्ड'),
  )
  if (marker < 0) return null
  const scoreText = transcript.slice(marker)
  const parse = (label: string): number | null | undefined => {
    const match = scoreText.match(
      new RegExp(
        `(?:${label})\\s*[:：-]?\\s*(N\\s*\\/\\s*A|not enough evidence|insufficient evidence|पर्याप्त प्रमाण नहीं|10|[1-9]|one|two|three|four|five|six|seven|eight|nine|ten|१०|[१-९])(?:\\s*(?:\\/\\s*10|out of\\s+10))?`,
        'i',
      ),
    )
    if (!match) return undefined
    const value = match[1].toLowerCase()
    const words: Record<string, number> = {
      one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
      '१': 1, '२': 2, '३': 3, '४': 4, '५': 5, '६': 6, '७': 7, '८': 8, '९': 9, '१०': 10,
    }
    if (/^(?:[1-9]|10)$/.test(value)) return Number(value)
    if (value in words) return words[value]
    return null
  }
  const vocalConfidence = parse('vocal\\s+confidence|आवाज़\\s+में\\s+आत्मविश्वास')
  const accuracy = parse('accuracy|सटीकता')
  const vivaClarity = parse('viva\\s+clarity|clarity|मौखिक\\s+उत्तर\\s+की\\s+स्पष्टता|उत्तर\\s+की\\s+स्पष्टता')
  const language = parse('language|भाषा')
  if (
    vocalConfidence === undefined ||
    accuracy === undefined ||
    vivaClarity === undefined ||
    language === undefined
  ) return null
  return { vocalConfidence, accuracy, vivaClarity, language }
}

function getSubjectLabel(prompt: string): string {
  const beforeSeparator = prompt.split(/[:—-]/, 1)[0].trim()
  if (beforeSeparator.length > 1 && beforeSeparator.length <= 100) return beforeSeparator
  const practiceMatch = prompt.match(/^(?:i want to practice|let's practice|practice)\s+([^,.;]+)/i)
  return practiceMatch?.[1]?.trim().slice(0, 100) || 'Open practice'
}

function getBuiltInPassages(prompt: string, language: Language): StudyPassage[] {
  const normalized = prompt.toLowerCase()
  if (normalized.includes('electricity') || normalized.includes('विद्युत')) {
    return getBuiltInPack('electricity', language)
  }
  if (normalized.includes('photosynthesis') || normalized.includes('प्रकाश संश्लेषण')) {
    return getBuiltInPack('photosynthesis', language)
  }
  return []
}

function App() {
  const [language, setLanguage] = useState<Language>('en')
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [authMode, setAuthMode] = useState<AuthMode>('login')
  const [authRole, setAuthRole] = useState<UserRole>('student')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [chats, setChats] = useState<ChatSummary[]>([])
  const [activeChatId, setActiveChatId] = useState<string | null>(null)
  const [accountXp, setAccountXp] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [uploadedPassages, setUploadedPassages] = useState<StudyPassage[]>([])
  const [uploadedFileNames, setUploadedFileNames] = useState<string[]>([])
  const [materialLoading, setMaterialLoading] = useState(false)
  const [materialError, setMaterialError] = useState('')
  const [sessionError, setSessionError] = useState('')
  const [scorecard, setScorecard] = useState<Scorecard | null>(null)
  const [vivaState, setVivaState] = useState<VivaState | null>(null)
  const [setupTopic, setSetupTopic] = useState('')
  const [setupSubject, setSetupSubject] = useState('')
  const [setupPracticeLanguage, setSetupPracticeLanguage] = useState<Language>('en')
  const [selectedClass, setSelectedClass] = useState<number | null>(null)
  const [examinerMode, setExaminerMode] = useState<VivaMode>('supportive')
  const [timeLimitMinutesInput, setTimeLimitMinutesInput] = useState<string | null>(null)
  const [isStartingViva, setIsStartingViva] = useState(false)
  const [thinkingUntil, setThinkingUntil] = useState(0)
  const [sessionTimerStartedAt, setSessionTimerStartedAt] = useState<number | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null)
  const [sessionTimerNotice, setSessionTimerNotice] = useState('')
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [dueConcepts, setDueConcepts] = useState<DueConcept[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const connectionRef = useRef<LivePracticeConnection | null>(null)
  const farewellTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const farewellDetectedRef = useRef(false)
  const debriefRequestedRef = useRef(false)
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve())
  const currentUserIdRef = useRef<string | null>(null)
  const activeChatIdRef = useRef<string | null>(null)
  const conversationRef = useRef<ChatMessage[]>([])
  const learnerTranscriptRef = useRef('')
  const coachTranscriptRef = useRef('')
  const topicRef = useRef('')
  const practiceIdRef = useRef('')
  const vivaStateRef = useRef<VivaState | null>(null)
  const retryModeRef = useRef(false)
  const sessionStartIndexRef = useRef(0)
  const touchedConceptsRef = useRef(new Map<string, PracticeConcept['status']>())
  const fileInputRef = useRef<HTMLInputElement>(null)
  const text = ui[language]
  const isPracticeActive = phase === 'connecting' || phase === 'live' || phase === 'debriefing'
  const activeChat = chats.find((chat) => chat.id === activeChatId)
  const currentViva = vivaState
  const practiceType: PracticeType = currentViva?.practiceType ?? 'viva'
  const vivaUi = language === 'hi'
    ? {
        newViva: text.newViva,
        newSpeakingPractice: text.newSpeakingPractice,
        progress: text.railProgress,
        totalXp: text.totalXp,
        inProgress: text.inProgress,
        completed: text.completed,
        needsReview: text.needsReview,
        ncert: text.ncert,
        openDomain: text.openDomain,
        speakingPractice: text.speakingSource,
        defaultSpeakingTitle: text.defaultSpeakingTitle,
        englishCode: 'EN',
        hindiCode: 'HI',
        conceptsDefended: text.conceptsDefended,
        noVivas: text.noVivas,
      }
    : {
        newViva: text.newViva,
        newSpeakingPractice: text.newSpeakingPractice,
        progress: text.railProgress,
        totalXp: text.totalXp,
        inProgress: text.inProgress,
        completed: text.completed,
        needsReview: text.needsReview,
        ncert: text.ncert,
        openDomain: text.openDomain,
        speakingPractice: text.speakingSource,
        defaultSpeakingTitle: text.defaultSpeakingTitle,
        englishCode: 'EN',
        hindiCode: 'HI',
        conceptsDefended: text.conceptsDefended,
        noVivas: text.noVivas,
      }

  function setCurrentConversation(messages: ChatMessage[]) {
    conversationRef.current = messages
  }

  function setCurrentVivaState(next: VivaState | null) {
    vivaStateRef.current = next
    setVivaState(next)
  }

  function updateVivaState(update: (current: VivaState) => VivaState) {
    const current = vivaStateRef.current
    const chatId = activeChatIdRef.current
    if (!current || !chatId) return
    const next = update(current)
    setCurrentVivaState(next)
    setChats((items) => items.map((chat) => chat.id === chatId ? { ...chat, viva: next } : chat))
    void saveVivaState(chatId, next).catch((error: unknown) => {
      setSessionError(error instanceof Error ? error.message : text.chatError)
    })
  }

  function persistMessagesNow(chatId: string, messages: ChatMessage[]): Promise<void> {
    const pending = persistQueueRef.current.then(async () => {
      setIsSaving(true)
      try {
        await saveChatMessages(chatId, messages)
        const latest = await listChats()
        if (currentUserIdRef.current) setChats(latest)
      } finally {
        setIsSaving(false)
      }
    })
    persistQueueRef.current = pending.catch((error: unknown) => {
      setSessionError(error instanceof Error ? error.message : text.chatError)
    })
    return pending
  }

  function queueMessageSave(chatId: string, messages: ChatMessage[]) {
    if (persistTimerRef.current) clearTimeout(persistTimerRef.current)
    persistTimerRef.current = setTimeout(() => {
      persistTimerRef.current = null
      void persistMessagesNow(chatId, messages)
    }, 500)
  }

  function appendMessage(speaker: ChatMessage['speaker'], chunk: string) {
    if (!chunk.trim()) return
    const current = conversationRef.current
    const last = current[current.length - 1]
    const next = last?.speaker === speaker
      ? [...current.slice(0, -1), { ...last, text: `${last.text}${chunk}` }]
      : [...current, { id: crypto.randomUUID(), speaker, text: chunk }]
    setCurrentConversation(next)
    const chatId = activeChatIdRef.current
    if (chatId) queueMessageSave(chatId, next)
  }

  function containsFarewell(value: string): boolean {
    const normalized = value
      .toLowerCase()
      .replace(/[’]/g, "'")
      .replace(/[.,!?;:]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    const politePrefix = String.raw`(?:(?:okay|ok|well|so|alright|right|please)\s+)*`
    const clearCue = String.raw`(?:goodbye|bye(?: for now)?|that's it(?: for today)?|that is it(?: for today)?|that's all(?: for today)?|that is all(?: for today)?|that's enough for today|that is enough for today|call it a day|i(?:'m| am) done(?: for today| here| now)?|i(?:'m| am) finished(?: for today| here| now)?|i(?:'m| am) ready to (?:stop|finish|wrap up)|(?:i(?: just)? want to|i'd like to|i would like to|i need to|let's|we can|can we|could we)\s+(?:end|finish|stop|wrap up)(?:\s+(?:(?:the|this|our)\s+)?(?:session|practice|chat|conversation|day))?(?:\s+(?:for today|here|now))?)`
    return new RegExp(`^${politePrefix}${clearCue}(?:\\s+(?:thanks|thank you|please))?$`, 'i').test(normalized) ||
      /^(?:आज के लिए इतना ही|बस आज के लिए|आज यहीं रोकते हैं|आज यहीं समाप्त करें|अभ्यास यहीं रोकें|सत्र यहीं समाप्त करें|सत्र समाप्त करें|अलविदा)[।.!]?$/u.test(value.trim())
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAuthError('')
    setAuthBusy(true)
    try {
      const result = authMode === 'login'
        ? await signIn(email, password)
        : await signUp(email, password, authRole)
      setUser(result.user)
      currentUserIdRef.current = result.user.id
      setPassword('')
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : text.authError)
    } finally {
      setAuthBusy(false)
    }
  }

  async function createNewChat(type: PracticeType = 'viva', preset?: ChatPreset) {
    if (!user || isPracticeActive) return
    connectionRef.current?.close()
    connectionRef.current = null
    setSessionTimerStartedAt(null)
    setRemainingSeconds(null)
    setSessionTimerNotice('')
    if (persistTimerRef.current) {
      clearTimeout(persistTimerRef.current)
      persistTimerRef.current = null
      if (activeChatIdRef.current) {
        void persistMessagesNow(activeChatIdRef.current, conversationRef.current)
      }
    }
    try {
      const chat = await createChat()
      const setupState: VivaState = preset
        ? {
            ...createSetupVivaState(type, language),
            topic: preset.topic,
            subject: preset.subject,
            classGrade: preset.classGrade,
            concepts: conceptsFromLabels(preset.concepts),
            fixedConcepts: true,
            assignmentCode: preset.assignmentCode,
          }
        : createSetupVivaState(type, language)
      await saveVivaState(chat.id, setupState)
      setChats((current) => [{ ...chat, viva: setupState }, ...current])
      activeChatIdRef.current = chat.id
      setActiveChatId(chat.id)
      setCurrentConversation([])
      setCurrentVivaState(setupState)
      setTimeLimitMinutesInput(null)
      setSetupTopic(preset?.topic ?? '')
      setSetupSubject(preset?.subject ?? '')
      setSetupPracticeLanguage(language)
      setSelectedClass(preset?.classGrade ?? null)
      setExaminerMode('supportive')
      setScorecard(null)
      setSessionError('')
      setUploadedPassages([])
      setUploadedFileNames([])
      setPhase('ready')
      setSidebarOpen(false)
    } catch (error) {
      setSessionError(error instanceof Error ? error.message : text.chatError)
    }
  }

  function openAssignment(assignment: Assignment) {
    return createNewChat('viva', {
      topic: assignment.topic,
      subject: assignment.subject,
      classGrade: assignment.classGrade,
      concepts: assignment.concepts,
      assignmentCode: assignment.code,
    })
  }

  async function selectChat(chatId: string) {
    if (chatId === activeChatIdRef.current) {
      setSidebarOpen(false)
      return
    }
    connectionRef.current?.close()
    connectionRef.current = null
    setSessionTimerStartedAt(null)
    setRemainingSeconds(null)
    setSessionTimerNotice('')
    if (persistTimerRef.current) {
      clearTimeout(persistTimerRef.current)
      persistTimerRef.current = null
      if (activeChatIdRef.current) {
        void persistMessagesNow(activeChatIdRef.current, conversationRef.current)
      }
    }
    setSessionError('')
    try {
      const [result, chatProgress, accountProgress] = await Promise.all([
        loadChat(chatId),
        loadProgress(chatId),
        loadProgress(),
      ])
      activeChatIdRef.current = chatId
      setActiveChatId(chatId)
      setAccountXp(accountProgress.totalXp)
      setCurrentConversation(result.messages)
      setCurrentVivaState(result.chat.viva)
      setSetupTopic(result.chat.viva?.topic ?? '')
      setSetupSubject(result.chat.viva?.subject ?? '')
      setSetupPracticeLanguage(result.chat.viva?.practiceLanguage ?? 'en')
      setSelectedClass(result.chat.viva?.classGrade ?? null)
      setExaminerMode(result.chat.viva?.mode ?? 'supportive')
      setTimeLimitMinutesInput(
        Number.isSafeInteger(result.chat.viva?.timeLimitMinutes) && Number(result.chat.viva?.timeLimitMinutes) > 0
          ? String(result.chat.viva?.timeLimitMinutes)
          : null,
      )
      setScorecard(result.chat.viva?.stage === 'scorecard' ? chatProgress.sessions[0]?.scores ?? null : null)
      setUploadedPassages([])
      setUploadedFileNames([])
      setPhase(result.chat.viva?.stage === 'scorecard' ? 'completed' : 'ready')
      setSidebarOpen(false)
    } catch (error) {
      setSessionError(error instanceof Error ? error.message : text.chatError)
    }
  }

  async function loadFiles(files: File[]) {
    if (!files.length) return
    setMaterialError('')
    setMaterialLoading(true)
    try {
      const passages = await extractStudyFiles(files)
      if (!passages.length) throw new Error('No readable text was found in the selected files.')
      setUploadedPassages((current) => [...current, ...passages])
      setUploadedFileNames((current) => [...current, ...files.map((file) => file.name)])
    } catch (error) {
      setMaterialError(error instanceof Error ? error.message : 'Could not read the selected files.')
    } finally {
      setMaterialLoading(false)
    }
  }

  function removeFiles() {
    setUploadedPassages([])
    setUploadedFileNames([])
    setMaterialError('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function startViva(retry = false) {
    const existing = vivaStateRef.current
    const topic = setupTopic.trim() || existing?.topic || ''
    const chatId = activeChatIdRef.current
    const retryTarget = retry ? existing?.retry : undefined
    if (!user || !chatId || isPracticeActive || isStartingViva || (retry && !retryTarget)) return
    if (
      timeLimitMinutesInput !== null &&
      (!/^[1-9]\d*$/.test(timeLimitMinutesInput) ||
        !Number.isSafeInteger(Number(timeLimitMinutesInput)))
    ) {
      setSessionError(text.timeLimitInvalid)
      return
    }
    const timeLimitMinutes = timeLimitMinutesInput === null ? null : Number(timeLimitMinutesInput)
    if (!aiConfigured) {
      setSessionError('Gemini Live is not configured. Add GEMINI_API_KEY to .env and restart the app.')
      return
    }
    setIsStartingViva(true)
    setSessionError('')
    let grounded = false
    let sourceClass: number | null = null
    let ncertPassages: StudyPassage[] = []
    if (topic && practiceType === 'viva') {
      try {
        const result = await searchVivaGrounding(topic, selectedClass, setupSubject)
        grounded = result.groundedInNcert
        sourceClass = result.classGrade
        ncertPassages = result.passages.map((passage, index) => ({
          id: `ncert-viva-${chatId}-${index}`,
          source: passage.source,
          page: null,
          text: passage.text,
        }))
      } catch {
        setSessionError('NCERT lookup was unavailable. Continuing in Open Domain Mode.')
      }
    }

    const concepts = practiceType === 'speaking'
      ? []
      : existing?.concepts.length
        ? existing.concepts
        : createVivaConcepts(topic)
    const now = new Date().toISOString()
    const nextState: VivaState = {
      stage: 'room',
      practiceType,
      practiceLanguage: existing?.practiceLanguage ?? setupPracticeLanguage,
      mode: examinerMode,
      timeLimitMinutes,
      topic,
      classGrade: selectedClass,
      subject: setupSubject.trim() || existing?.subject || '',
      sourceMode: grounded ? 'ncert' : 'open-domain',
      sourceClass: sourceClass,
      concepts,
      activeConceptId: existing?.activeConceptId ?? concepts[0]?.id ?? null,
      xpEarned: existing?.xpEarned ?? 0,
      turnVerdict: null,
      coreClaim: '',
      logicStatus: null,
      accessibilityNote: '',
      currentQuestion: '',
      bestTurn: existing?.bestTurn ?? '',
      stumble: existing?.stumble ?? '',
      modelFix: existing?.modelFix ?? '',
      summary: existing?.summary ?? '',
      startedAt: existing?.startedAt ?? now,
      completedAt: null,
      // A retry compares against the latest attempt; a normal session collects a fresh weakest question.
      retry: retryTarget && {
        question: retryTarget.question,
        conceptId: retryTarget.conceptId,
        answer: retryTarget.retryAnswer ?? retryTarget.answer,
        verdict: retryTarget.retryVerdict ?? retryTarget.verdict,
      },
      fixedConcepts: existing?.fixedConcepts,
      assignmentCode: existing?.assignmentCode,
    }
    const launchConcepts = retryTarget
      ? [concepts.find((concept) => concept.id === retryTarget.conceptId) ??
          { id: retryTarget.conceptId, label: retryTarget.conceptId, status: 'probing' as const }]
      : concepts.filter((concept) => concept.status !== 'defended').slice(0, 8)
    setCurrentVivaState(nextState)
    setChats((items) => items.map((chat) => chat.id === chatId ? { ...chat, viva: nextState } : chat))
    try {
      await saveVivaState(chatId, nextState)
    } catch (error) {
      setIsStartingViva(false)
      setSessionError(error instanceof Error ? error.message : 'Could not save this viva.')
      return
    }
    connectionRef.current?.close()
    connectionRef.current = null
    if (farewellTimerRef.current) clearTimeout(farewellTimerRef.current)
    farewellTimerRef.current = null
    topicRef.current = topic
    practiceIdRef.current = crypto.randomUUID()
    learnerTranscriptRef.current = ''
    coachTranscriptRef.current = ''
    farewellDetectedRef.current = false
    debriefRequestedRef.current = false
    retryModeRef.current = Boolean(retryTarget)
    sessionStartIndexRef.current = conversationRef.current.length
    touchedConceptsRef.current = new Map()
    setThinkingUntil(0)
    setScorecard(null)
    setSessionTimerStartedAt(null)
    setRemainingSeconds(null)
    setSessionTimerNotice('')
    setPhase('connecting')
    try {
      const builtInPassages = topic && practiceType === 'viva' ? getBuiltInPassages(topic, language) : []
      const studyPassages = [...builtInPassages, ...uploadedPassages, ...ncertPassages]
      const resumeMessages = existing?.stage === 'scorecard' && !retryTarget ? conversationRef.current : []
      const lastLearnerMessageIndex = resumeMessages.reduce(
        (lastIndex, message, index) => message.speaker === 'you' ? index : lastIndex,
        -1,
      )
      const lastLearnerMessage = lastLearnerMessageIndex >= 0
        ? resumeMessages[lastLearnerMessageIndex]
        : null
      const contextEnd = lastLearnerMessage && containsFarewell(lastLearnerMessage.text)
        ? lastLearnerMessageIndex
        : lastLearnerMessageIndex + 1
      const messagesBeforeDebrief = lastLearnerMessageIndex >= 0
        ? resumeMessages.slice(0, contextEnd)
        : []
      const resumeContext = messagesBeforeDebrief
        .slice(-10)
        .map((message) => `${message.speaker === 'you' ? 'Learner' : 'SpeakLab'}: ${message.text.slice(-700)}`)
        .join('\n')
      const practiceLanguage = nextState.practiceLanguage ?? setupPracticeLanguage
      const connection = await connectLivePractice(topic, practiceLanguage, studyPassages, {
        onMessage: (message) => {
          appendMessage(message.speaker, message.text)
          if (message.speaker === 'coach') {
            coachTranscriptRef.current += ` ${message.text}`
            learnerTranscriptRef.current = ''
            if (practiceType === 'speaking') {
              const latestMessage = conversationRef.current[conversationRef.current.length - 1]
              if (latestMessage?.speaker === 'coach') {
                updateVivaState((current) => ({ ...current, currentQuestion: latestMessage.text.slice(-500) }))
              }
            }
          } else {
            learnerTranscriptRef.current += ` ${message.text}`
          }
        },
        onPracticeGoal: ({ title, topic: practiceTopic }) => {
          // Assignment and review vivas keep their topic so mastery stays keyed to it.
          if (!vivaStateRef.current?.fixedConcepts) {
            topicRef.current = practiceTopic
            updateVivaState((current) => ({ ...current, topic: practiceTopic }))
          }
          setChats((items) => items.map((chat) => chat.id === chatId
            ? { ...chat, title }
            : chat))
          void saveChatTitle(chatId, title).catch((error: unknown) => {
            setSessionError(error instanceof Error ? error.message : text.chatError)
          })
        },
        onLearnerTurn: (turn) => {
          if (containsFarewell(turn)) farewellDetectedRef.current = true
        },
        onAssistantTurnComplete: () => {
          if (farewellDetectedRef.current) {
            farewellDetectedRef.current = false
            if (farewellTimerRef.current) clearTimeout(farewellTimerRef.current)
            farewellTimerRef.current = setTimeout(() => {
              farewellTimerRef.current = null
              finishPractice()
            }, 1_500)
          }
        },
        onVivaPlan: (plan: VivaPlanUpdate) => {
          updateVivaState((current) => current.fixedConcepts
            ? { ...current, currentQuestion: plan.firstQuestion }
            : {
                ...current,
                concepts: plan.concepts,
                activeConceptId: plan.concepts[0]?.id ?? current.activeConceptId,
                currentQuestion: plan.firstQuestion,
              })
        },
        onVivaUpdate: (update) => {
          const learnerMessages = conversationRef.current
            .slice(sessionStartIndexRef.current)
            .filter((message) => message.speaker === 'you')
          const answer = learnerMessages[learnerMessages.length - 1]?.text.trim().slice(0, 1000) ?? ''
          // In a retry, ignore any report made before the learner has actually answered.
          if (retryModeRef.current && !answer) return
          updateVivaState((current) => {
            const existingConcepts = current.concepts.some((concept) => concept.id === update.activeConceptId)
              ? current.concepts
              : [...current.concepts, {
                  id: update.activeConceptId,
                  label: update.activeConceptId.replace(/[-_]/g, ' '),
                  status: 'unprobed' as const,
                }]
            const concepts = existingConcepts.map((concept) =>
              concept.id === update.activeConceptId
                ? { ...concept, status: update.conceptStatus }
                : concept,
            )
            const currentConcept = concepts.find((concept) => concept.id === update.activeConceptId)
            const nextConcept = currentConcept?.status === 'defended'
              ? concepts.find((concept) => concept.status === 'unprobed')
              : currentConcept
            if (currentConcept && currentConcept.status !== 'unprobed') {
              touchedConceptsRef.current.set(currentConcept.label, currentConcept.status)
            }
            let retryState = current.retry
            if (retryModeRef.current && retryState) {
              retryState = { ...retryState, retryAnswer: answer, retryVerdict: update.turnVerdict }
            } else if (
              !retryModeRef.current &&
              update.turnVerdict !== 'SOLID' &&
              current.currentQuestion &&
              answer &&
              (!retryState || TURN_SCORES[update.turnVerdict] <= TURN_SCORES[retryState.verdict])
            ) {
              retryState = {
                question: current.currentQuestion,
                conceptId: update.activeConceptId,
                answer,
                verdict: update.turnVerdict,
              }
            }
            return {
              ...current,
              retry: retryState,
              concepts,
              activeConceptId: nextConcept?.id ?? update.activeConceptId,
              turnVerdict: update.turnVerdict,
              coreClaim: update.coreClaim,
              logicStatus: update.logicStatus,
              accessibilityNote: update.accessibilityNote,
              currentQuestion: update.currentQuestion,
            }
          })
          // A retry is a single question: wrap up once the examiner finishes its feedback.
          if (retryModeRef.current) farewellDetectedRef.current = true
        },
        onVivaSummary: (summary: VivaSummaryUpdate) => {
          updateVivaState((current) => ({
            ...current,
            bestTurn: summary.bestTurn,
            stumble: summary.stumble,
            modelFix: summary.modelFix,
            summary: summary.summary,
          }))
        },
        onGrounding: (isGrounded, grade) => {
          updateVivaState((current) => ({
            ...current,
            sourceMode: isGrounded ? 'ncert' : 'open-domain',
            sourceClass: isGrounded ? grade : null,
          }))
        },
        onError: (message) => {
          setSessionError(message)
          setPhase('error')
          connectionRef.current?.close()
          connectionRef.current = null
        },
        onFinished: () => {
          if (persistTimerRef.current) {
            clearTimeout(persistTimerRef.current)
            persistTimerRef.current = null
          }
          const parsed = readScorecard(coachTranscriptRef.current)
          setScorecard(parsed)
          connectionRef.current = null
          setUploadedPassages([])
          setUploadedFileNames([])
          if (fileInputRef.current) fileInputRef.current.value = ''
          void (async () => {
            await persistMessagesNow(chatId, conversationRef.current)
            const result = await savePractice(chatId, {
              id: practiceIdRef.current,
              subject: getSubjectLabel(topicRef.current || topic),
              topic: topicRef.current || topic || 'Open speaking practice',
              scores: parsed ?? {
                vocalConfidence: null,
                accuracy: null,
                vivaClarity: null,
                language: null,
              },
              concepts: [...touchedConceptsRef.current]
                .slice(0, 30)
                .map(([label, status]) => ({ label: label.slice(0, 120), status })),
            })
            const [accountProgress, due, assignmentList] = await Promise.all([
              loadProgress(),
              loadDueConcepts(),
              listAssignments(),
            ])
            setAccountXp(accountProgress.totalXp)
            setDueConcepts(due)
            setAssignments(assignmentList)
            const completedState: VivaState = {
              ...(vivaStateRef.current ?? nextState),
              stage: 'scorecard',
              xpEarned: (vivaStateRef.current ?? nextState).xpEarned + result.practice.xp,
              currentQuestion: '',
              completedAt: new Date().toISOString(),
            }
            setCurrentVivaState(completedState)
            await saveVivaState(chatId, completedState)
            setChats(await listChats())
            setPhase('completed')
          })().catch((error: unknown) => {
            setSessionError(error instanceof Error ? error.message : text.chatError)
            setPhase(vivaStateRef.current?.stage === 'scorecard' ? 'completed' : 'error')
          })
        },
      }, {
        practiceType,
        practiceLanguage,
        mode: examinerMode,
        timeLimitMinutes,
        classGrade: selectedClass,
        subject: setupSubject.trim(),
        sourceMode: nextState.sourceMode,
        sourceClass: nextState.sourceClass,
        concepts: launchConcepts,
        retryQuestion: retryTarget?.question,
      }, resumeContext)
      connectionRef.current = connection
      setSessionTimerStartedAt(Date.now())
      setPhase((current) => current === 'connecting' ? 'live' : current)
    } catch (error) {
      setSessionError(error instanceof Error ? error.message : 'The practice could not start.')
      setPhase('error')
    } finally {
      setIsStartingViva(false)
    }
  }

  const finishPractice = useCallback(() => {
    if (!connectionRef.current || debriefRequestedRef.current) return
    if (farewellTimerRef.current) clearTimeout(farewellTimerRef.current)
    farewellTimerRef.current = null
    debriefRequestedRef.current = true
    setPhase('debriefing')
    connectionRef.current.requestFinalDebrief()
  }, [])

  useEffect(() => {
    const minutes = vivaState?.timeLimitMinutes
    if (phase !== 'live' || !minutes || sessionTimerStartedAt === null) {
      setRemainingSeconds(null)
      return
    }

    const totalSeconds = minutes * 60
    const warningThreshold = Math.min(60, Math.max(10, Math.floor(totalSeconds / 10)))
    let warningShown = false
    let timeExpired = false
    const updateRemainingTime = () => {
      const remaining = Math.max(0, Math.ceil(
        (sessionTimerStartedAt + totalSeconds * 1_000 - Date.now()) / 1_000,
      ))
      setRemainingSeconds(remaining)
      if (!warningShown && remaining > 0 && remaining <= warningThreshold) {
        warningShown = true
        setSessionTimerNotice(text.timeLimitWarning)
      }
      if (remaining === 0 && !timeExpired) {
        timeExpired = true
        setSessionTimerNotice(text.timeLimitReached)
        finishPractice()
      }
    }

    updateRemainingTime()
    const interval = setInterval(updateRemainingTime, 1_000)
    return () => clearInterval(interval)
  }, [finishPractice, phase, sessionTimerStartedAt, text.timeLimitReached, text.timeLimitWarning, vivaState?.timeLimitMinutes])

  function needThinkingTime() {
    const deadline = Date.now() + 5_000
    setThinkingUntil(deadline)
    setTimeout(() => setThinkingUntil((current) => current === deadline ? 0 : current), 5_050)
  }

  async function handleSignOut() {
    connectionRef.current?.close()
    connectionRef.current = null
    try {
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current)
        persistTimerRef.current = null
        if (activeChatIdRef.current) {
          await persistMessagesNow(activeChatIdRef.current, conversationRef.current)
        }
      }
      await persistQueueRef.current
      await signOut()
      setUser(null)
      currentUserIdRef.current = null
      activeChatIdRef.current = null
      setTimeLimitMinutesInput(null)
      setSessionTimerStartedAt(null)
      setRemainingSeconds(null)
      setSessionTimerNotice('')
      setActiveChatId(null)
      setChats([])
      setDueConcepts([])
      setAssignments([])
      setCurrentVivaState(null)
      setCurrentConversation([])
      setAccountXp(0)
      setPhase('ready')
      setScorecard(null)
      setUploadedPassages([])
      setUploadedFileNames([])
    } catch (error) {
      setSessionError(error instanceof Error ? error.message : text.authError)
    }
  }

  useEffect(() => {
    let active = true
    void Promise.all([
      getCurrentUser(),
      fetch('/api/status').then(async (response) => {
        if (!response.ok) throw new Error('Could not check the Gemini Live setup.')
        const result: unknown = await response.json()
        return typeof result === 'object' && result !== null && 'enabled' in result &&
          typeof result.enabled === 'boolean' ? result.enabled : false
      }),
    ]).then(([currentUser, configured]) => {
      if (!active) return
      setUser(currentUser)
      currentUserIdRef.current = currentUser?.id ?? null
      setAiConfigured(configured)
      setAuthReady(true)
    }).catch((error: unknown) => {
      if (!active) return
      setAuthError(error instanceof Error ? error.message : 'Could not connect to SpeakLab. Check that the app server is running.')
      setAuthReady(true)
    })
    return () => {
      active = false
      if (farewellTimerRef.current) clearTimeout(farewellTimerRef.current)
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current)
      connectionRef.current?.close()
    }
  }, [])

  useEffect(() => {
    const userId = user?.id
    // Teacher accounts only use the assignment dashboard, so there are no practice chats to load.
    if (!userId || user?.role === 'teacher') return
    let active = true
    void (async () => {
      const [chatList, due, assignmentList] = await Promise.all([
        listChats(),
        loadDueConcepts(),
        listAssignments(),
      ])
      if (!active) return
      setChats(chatList)
      setDueConcepts(due)
      setAssignments(assignmentList)
      if (chatList.length) {
        const [latest, chatProgress, accountProgress] = await Promise.all([
          loadChat(chatList[0].id),
          loadProgress(chatList[0].id),
          loadProgress(),
        ])
        if (!active) return
        setAccountXp(accountProgress.totalXp)
        activeChatIdRef.current = chatList[0].id
        setActiveChatId(chatList[0].id)
        setCurrentConversation(latest.messages)
        setCurrentVivaState(latest.chat.viva)
        setSetupTopic(latest.chat.viva?.topic ?? '')
        setSetupSubject(latest.chat.viva?.subject ?? '')
        setSetupPracticeLanguage(latest.chat.viva?.practiceLanguage ?? 'en')
        setSelectedClass(latest.chat.viva?.classGrade ?? null)
        setExaminerMode(latest.chat.viva?.mode ?? 'supportive')
        setTimeLimitMinutesInput(
          Number.isSafeInteger(latest.chat.viva?.timeLimitMinutes) && Number(latest.chat.viva?.timeLimitMinutes) > 0
            ? String(latest.chat.viva?.timeLimitMinutes)
            : null,
        )
        setScorecard(latest.chat.viva?.stage === 'scorecard' ? chatProgress.sessions[0]?.scores ?? null : null)
        setPhase(latest.chat.viva?.stage === 'scorecard' ? 'completed' : 'ready')
      } else {
        const newChat = await createChat()
        if (!active) return
        const setupState = createSetupVivaState('viva')
        await saveVivaState(newChat.id, setupState)
        if (!active) return
        setChats([{ ...newChat, viva: setupState }])
        setAccountXp(0)
        activeChatIdRef.current = newChat.id
        setActiveChatId(newChat.id)
        setCurrentVivaState(setupState)
        setTimeLimitMinutesInput(null)
        setSetupPracticeLanguage('en')
      }
      // A teacher's share link (?assign=CODE) opens a new viva preset with the assignment.
      const assignCode = new URLSearchParams(window.location.search).get('assign')
      if (assignCode) {
        window.history.replaceState(null, '', window.location.pathname)
        const assignment = await loadAssignment(assignCode)
        if (!active) return
        await openAssignment(assignment)
      }
    })().catch((error: unknown) => {
      if (active) setSessionError(error instanceof Error ? error.message : 'Could not load your SpeakLab sessions.')
    })
    return () => {
      active = false
    }
  }, [user?.id, user?.role])

  if (!authReady) {
    return (
      <main className="auth-loading">
        <span className="brand-mark">S</span>
        <p>{text.title}</p>
      </main>
    )
  }

  if (!user) {
    return (
      <main className="auth-shell">
        <section className="auth-card">
          <div className="brand auth-brand"><span className="brand-mark">S</span><span>SpeakLab</span></div>
          <p className="auth-tagline">{text.tagline}</p>
          <h1>{authMode === 'login' ? text.welcomeBack : text.createYourAccount}</h1>
          <p className="auth-copy">{text.authHint}</p>
          <form onSubmit={(event) => void handleAuth(event)} className="auth-form">
            <label>{text.email}<input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label>{text.password}<input autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} type="password" minLength={10} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
            {authMode === 'register' && (
              <fieldset className="auth-role">
                <legend>{text.accountType}</legend>
                {(['student', 'teacher'] as const).map((role) => (
                  <label key={role} className={authRole === role ? 'selected' : ''}>
                    <input type="radio" name="role" value={role} checked={authRole === role} onChange={() => setAuthRole(role)} />
                    {role === 'student' ? text.studentRole : text.teacherRole}
                  </label>
                ))}
                <p>{text.roleHint}</p>
              </fieldset>
            )}
            {authError && <p className="auth-error" role="alert">{authError}</p>}
            <button className="auth-submit" type="submit" disabled={authBusy}>
              {authBusy ? '…' : authMode === 'login' ? text.login : text.register}
            </button>
          </form>
          <button className="auth-switch" type="button" onClick={() => {
            setAuthMode(authMode === 'login' ? 'register' : 'login')
            setAuthError('')
          }}>
            {authMode === 'login' ? text.register : text.login}
          </button>
          <p className="auth-privacy">{text.privacy}</p>
          <label className="auth-language">
            <span>{text.language}</span>
            <select value={language} onChange={(event) => setLanguage(event.target.value === 'hi' ? 'hi' : 'en')}>
              <option value="en">English</option><option value="hi">हिन्दी</option>
            </select>
          </label>
        </section>
      </main>
    )
  }

  return (
    <div className={`chat-shell ${sidebarOpen ? 'sidebar-is-open' : ''}`}>
      {sidebarOpen && <button className="sidebar-backdrop" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />}
      <aside className="chat-sidebar">
        <a className="brand" href="#" aria-label="SpeakLab home">
          <span className="brand-mark">S</span><span>SpeakLab</span>
        </a>
        {user.role === 'teacher' ? <div className="teacher-sidebar-spacer" /> : (
          <>
            <VivaSessionRail
              chats={chats}
              activeChatId={activeChatId}
              progressXp={accountXp}
              language={language}
              labels={vivaUi}
              onNew={(type) => void createNewChat(type)}
              onSelect={(chatId) => void selectChat(chatId)}
            />
            <AssignmentList
              assignments={assignments}
              labels={{ title: text.assignments, done: text.assignmentDone, classLabel: text.assignmentClass }}
              disabled={isPracticeActive}
              onOpen={(assignment) => void openAssignment(assignment)}
            />
            <ReviewQueue
              due={dueConcepts}
              title={text.reviewDue}
              disabled={isPracticeActive}
              onReview={(topic, labels) => void createNewChat('viva', {
                topic,
                subject: '',
                classGrade: null,
                concepts: labels.slice(0, 8),
              })}
            />
          </>
        )}
        <div className="sidebar-account">
          <div className="avatar">{user.email.slice(0, 1).toUpperCase()}</div>
          <div className="account-copy"><strong>{user.role === 'teacher' ? text.teacherRole : text.userLabel}</strong><span>{user.email}</span></div>
          <button type="button" className="signout-button" onClick={() => void handleSignOut()} title={text.signOut}>↗</button>
        </div>
      </aside>

      <main className="chat-main viva-main">
        <header className="chat-header">
          <button className="mobile-menu-button" type="button" onClick={() => setSidebarOpen(true)} aria-label="Open chats">☰</button>
          <div className="chat-header-title">
            <strong>{user.role === 'teacher' ? text.title : activeChat?.title && activeChat.title !== 'New Viva' ? activeChat.title : currentViva?.topic || text.title}</strong>
            <span>{text.subtitle}</span>
          </div>
          <label className="chat-language">
            <span>{text.language}</span>
            <select value={language} disabled={isPracticeActive} onChange={(event) => setLanguage(event.target.value === 'hi' ? 'hi' : 'en')}>
              <option value="en">{text.english}</option><option value="hi">{text.hindi}</option>
            </select>
          </label>
        </header>

        <section className="viva-workspace" aria-live="polite">
          {user.role === 'teacher' ? (
            <TeacherPanel language={language} />
          ) : phase === 'completed' && currentViva ? (
            <VivaScorecard
              practiceType={practiceType}
              concepts={currentViva.concepts}
              scores={scorecard}
              xpEarned={currentViva.xpEarned}
              totalXp={accountXp}
              bestTurn={currentViva.bestTurn}
              stumble={currentViva.stumble}
              modelFix={currentViva.modelFix}
              summary={currentViva.summary}
              canDrill={currentViva.concepts.some((concept) => concept.status !== 'defended')}
              retry={currentViva.retry}
              onRetry={() => void startViva(true)}
              labels={{
                title: practiceType === 'viva' ? text.micDropTitle : text.speakingRecapTitle,
                summary: practiceType === 'viva' ? text.micDropSummary : text.speakingRecapSummary,
                mastery: text.mastery,
                xp: text.vivaXp,
                totalXp: text.totalXp,
                conceptBreakdown: text.conceptBreakdown,
                defended: text.defended,
                needsWork: text.needsReview,
                micDrop: text.micDropTurn,
                stumble: text.stumble,
                modelFix: text.modelFix,
                drillWeak: text.drillWeak,
                continuePractice: text.continueSpeakingPractice,
                scorecard: text.vivaScorecard,
                vocal: text.vocal,
                accuracy: text.accuracy,
                clarity: text.clarity,
                language: text.languageScore,
                notEnough: text.notEnough,
                retryQuestion: text.retryQuestion,
                retryTitle: text.retryTitle,
                previousAnswer: text.previousAnswer,
                retryAnswer: text.retryAnswer,
                turnScore: text.turnScore,
              }}
              onDrill={() => void startViva()}
            />
          ) : currentViva?.stage === 'room' ? (
            <VivaRoomDashboard
              practiceType={practiceType}
              concepts={currentViva.concepts}
              activeConceptId={currentViva.activeConceptId}
              sourceMode={currentViva.sourceMode}
              sourceClass={currentViva.sourceClass}
              xp={currentViva.xpEarned}
              totalXp={accountXp}
              currentQuestion={currentViva.currentQuestion}
              coreClaim={currentViva.coreClaim}
              logicStatus={currentViva.logicStatus}
              turnVerdict={currentViva.turnVerdict}
              accessibilityNote={currentViva.accessibilityNote}
              listening={phase === 'live'}
              thinkingUntil={thinkingUntil}
              remainingSeconds={remainingSeconds}
              timerNotice={sessionTimerNotice}
              language={language}
              modeLabel={currentViva.mode === 'strict' ? text.strict : text.supportive}
              labels={{
                room: text.room,
                coverage: text.coverage,
                defended: text.defended,
                xp: text.vivaXp,
                currentQuestion: text.currentQuestion,
                waiting: text.waiting,
                listening: text.listening,
                needTime: text.needTime,
                holdActive: text.holdActive,
                finish: text.finish,
                notepad: text.notepad,
                coreClaim: text.coreClaim,
                awaitingTurn: text.awaitingTurn,
                logicStatus: text.logicStatus,
                verdict: text.verdict,
                xpDelta: text.xpDelta,
                xpSettled: text.xpSettled,
                timeRemaining: text.timeRemaining,
                accessNote: text.accessNote,
                supportive: text.supportive,
                strict: text.strict,
                unprobed: text.unprobed,
                probing: text.probing,
                defendedState: text.defendedState,
                ncertBadge: text.ncertBadge,
                openBadge: text.openBadge,
                resume: text.resumeViva,
                speakingRoom: text.speakingRoom,
                speakingPrompt: text.speakingPrompt,
              }}
              onNeedTime={needThinkingTime}
              onFinish={finishPractice}
              canResume={!isPracticeActive}
              onResume={() => void startViva()}
            />
          ) : (
            <VivaSetupConsole
              practiceType={practiceType}
              topic={setupTopic}
              subject={setupSubject}
              classGrade={selectedClass}
              practiceLanguage={setupPracticeLanguage}
              mode={examinerMode}
              timeLimitMinutes={timeLimitMinutesInput}
              busy={isStartingViva || phase === 'connecting' || materialLoading}
              labels={{
                eyebrow: text.setupEyebrow,
                title: text.setupTitle,
                description: text.setupDescription,
                speakingTitle: text.speakingTitle,
                speakingDescription: text.speakingDescription,
                speakingGoal: text.speakingGoal,
                speakingGoalPlaceholder: text.speakingGoalPlaceholder,
                topic: text.topicLabel,
                topicPlaceholder: text.topicPlaceholder,
                classLabel: text.classLabel,
                anyClass: text.anyClass,
                subjectLabel: text.subjectLabel,
                subjectPlaceholder: text.subjectPlaceholder,
                practiceLanguage: text.sessionLanguage,
                english: text.english,
                hindi: text.hindi,
                modeLabel: text.modeLabel,
                speakingModeLabel: text.speakingModeLabel,
                supportive: text.supportive,
                supportiveHint: text.supportiveHint,
                strict: text.strict,
                strictHint: text.strictHint,
                speakingSupportive: text.speakingSupportive,
                speakingSupportiveHint: text.speakingSupportiveHint,
                speakingStrict: text.speakingStrict,
                speakingStrictHint: text.speakingStrictHint,
                timeLimit: text.timeLimit,
                setTimeLimit: text.setTimeLimit,
                noTimeLimit: text.noTimeLimit,
                minutes: text.minutes,
                timeLimitEndHint: text.timeLimitEndHint,
                timeLimitInvalid: text.timeLimitInvalid,
                upload: materialLoading ? text.filesLoading : text.upload,
                start: practiceType === 'viva' ? text.startViva : text.startSpeaking,
                loading: text.connecting,
              }}
              onTopic={setSetupTopic}
              onSubject={setSetupSubject}
              onClass={setSelectedClass}
              onPracticeLanguage={(value) => {
                setSetupPracticeLanguage(value)
                updateVivaState((current) => ({ ...current, practiceLanguage: value }))
              }}
              onMode={setExaminerMode}
              onTimeLimitMinutes={setTimeLimitMinutesInput}
              onUpload={() => fileInputRef.current?.click()}
              onStart={() => void startViva()}
            />
          )}
          {uploadedFileNames.length > 0 && (
            <div className="viva-attached-files">
              <span>{text.upload}</span>
              {uploadedFileNames.map((fileName, index) => <span className="file-chip" key={`${fileName}-${index}`}>{fileName}</span>)}
              <button type="button" onClick={removeFiles}>{text.removeFiles} ×</button>
            </div>
          )}
          {materialError && <p className="chat-error" role="alert">{materialError}</p>}
          {sessionError && <p className="chat-error viva-error" role="alert">{sessionError}</p>}
          {isSaving && <span className="viva-saving-indicator" role="status">Saving…</span>}
          <input
            ref={fileInputRef}
            className="viva-hidden-file-input"
            type="file"
            accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            multiple
            disabled={isPracticeActive || materialLoading}
            onChange={(event) => {
              void loadFiles(Array.from(event.currentTarget.files ?? []))
              event.currentTarget.value = ''
            }}
          />
        </section>
      </main>
    </div>
  )
}

export default App
