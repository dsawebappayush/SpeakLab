import type { Language } from './content'

export type VivaMode = 'supportive' | 'strict'
export type PracticeType = 'viva' | 'speaking'
export type VivaStage = 'setup' | 'room' | 'scorecard'
export type ConceptStatus = 'unprobed' | 'probing' | 'defended'
export type TurnVerdict = 'SOLID' | 'HAND_WAVY' | 'PARTIAL' | 'INCORRECT'
export type LogicStatus = 'Solid' | 'Hand-Wavy' | 'Missing Step' | 'Contradiction'
export type SourceMode = 'ncert' | 'open-domain'

export interface VivaConcept {
  id: string
  label: string
  status: ConceptStatus
}

// The weakest answered question in a viva, kept so the learner can retry it.
export interface VivaRetry {
  question: string
  conceptId: string
  answer: string
  verdict: TurnVerdict
  retryAnswer?: string
  retryVerdict?: TurnVerdict
}

export const TURN_SCORES: Record<TurnVerdict, number> = { INCORRECT: 0, HAND_WAVY: 1, PARTIAL: 2, SOLID: 3 }

export interface VivaState {
  stage: VivaStage
  practiceType?: PracticeType
  practiceLanguage?: Language
  mode: VivaMode
  timeLimitMinutes?: number | null
  topic: string
  classGrade: number | null
  subject: string
  sourceMode: SourceMode
  sourceClass: number | null
  concepts: VivaConcept[]
  activeConceptId: string | null
  xpEarned: number
  turnVerdict: TurnVerdict | null
  coreClaim: string
  logicStatus: LogicStatus | null
  accessibilityNote: string
  currentQuestion: string
  bestTurn: string
  stumble: string
  modelFix: string
  summary: string
  startedAt: string | null
  completedAt: string | null
  retry?: VivaRetry
  // Teacher assignments and review sessions keep their concept list instead of the model's plan.
  fixedConcepts?: boolean
  assignmentCode?: string
}

export interface VivaGrounding {
  groundedInNcert: boolean
  classGrade: number | null
  passages: Array<{ source: string; text: string; score: number }>
}

export interface VivaLaunchOptions {
  practiceType: PracticeType
  practiceLanguage: Language
  mode: VivaMode
  timeLimitMinutes: number | null
  classGrade: number | null
  subject: string
  sourceMode: SourceMode
  sourceClass: number | null
  concepts: VivaConcept[]
  retryQuestion?: string
}

export function createSetupVivaState(practiceType: PracticeType, practiceLanguage: Language = 'en'): VivaState {
  return {
    stage: 'setup',
    practiceType,
    practiceLanguage,
    mode: 'supportive',
    timeLimitMinutes: null,
    topic: '',
    classGrade: null,
    subject: '',
    sourceMode: 'open-domain',
    sourceClass: null,
    concepts: [],
    activeConceptId: null,
    xpEarned: 0,
    turnVerdict: null,
    coreClaim: '',
    logicStatus: null,
    accessibilityNote: '',
    currentQuestion: '',
    bestTurn: '',
    stumble: '',
    modelFix: '',
    summary: '',
    startedAt: null,
    completedAt: null,
  }
}

export interface VivaTurnUpdate {
  activeConceptId: string
  conceptStatus: ConceptStatus
  turnVerdict: TurnVerdict
  coreClaim: string
  logicStatus: LogicStatus
  accessibilityNote: string
  currentQuestion: string
}

export interface VivaPlanUpdate {
  concepts: VivaConcept[]
  firstQuestion: string
}

export interface VivaSummaryUpdate {
  bestTurn: string
  stumble: string
  modelFix: string
  summary: string
}

export function createVivaConcepts(topic: string): VivaConcept[] {
  const subject = topic.trim() || 'this topic'
  return [
    { id: 'core-idea', label: `${subject}: core idea`, status: 'unprobed' },
    { id: 'reasoning', label: 'Reasoning and mechanism', status: 'unprobed' },
    { id: 'application', label: 'Application or example', status: 'unprobed' },
    { id: 'connections', label: 'Connections and causes', status: 'unprobed' },
    { id: 'misconception', label: 'Limits and misconceptions', status: 'unprobed' },
  ]
}

export function conceptsFromLabels(labels: string[]): VivaConcept[] {
  return labels.map((label, index) => ({ id: `concept-${index + 1}`, label, status: 'unprobed' }))
}

const VERDICTS = ['SOLID', 'HAND_WAVY', 'PARTIAL', 'INCORRECT']

function isVivaRetry(value: unknown): value is VivaRetry {
  if (typeof value !== 'object' || value === null) return false
  const retry = value as Record<string, unknown>
  return (
    typeof retry.question === 'string' &&
    typeof retry.conceptId === 'string' &&
    typeof retry.answer === 'string' &&
    VERDICTS.includes(String(retry.verdict)) &&
    (retry.retryAnswer === undefined || typeof retry.retryAnswer === 'string') &&
    (retry.retryVerdict === undefined || VERDICTS.includes(String(retry.retryVerdict)))
  )
}

export function isVivaState(value: unknown): value is VivaState {
  if (typeof value !== 'object' || value === null) return false
  const state = value as Record<string, unknown>
  return (
    (state.stage === 'setup' || state.stage === 'room' || state.stage === 'scorecard') &&
    (state.practiceType === undefined || state.practiceType === 'viva' || state.practiceType === 'speaking') &&
    (state.practiceLanguage === undefined || state.practiceLanguage === 'en' || state.practiceLanguage === 'hi') &&
    (state.mode === 'supportive' || state.mode === 'strict') &&
    (state.timeLimitMinutes === undefined ||
      state.timeLimitMinutes === null ||
      (Number.isSafeInteger(state.timeLimitMinutes) && Number(state.timeLimitMinutes) > 0)) &&
    typeof state.topic === 'string' &&
    (typeof state.classGrade === 'number' || state.classGrade === null) &&
    typeof state.subject === 'string' &&
    (state.sourceMode === 'ncert' || state.sourceMode === 'open-domain') &&
    (typeof state.sourceClass === 'number' || state.sourceClass === null) &&
    Array.isArray(state.concepts) &&
    state.concepts.every((concept) =>
      typeof concept === 'object' &&
      concept !== null &&
      typeof concept.id === 'string' &&
      typeof concept.label === 'string' &&
      (concept.status === 'unprobed' || concept.status === 'probing' || concept.status === 'defended'),
    ) &&
    (typeof state.activeConceptId === 'string' || state.activeConceptId === null) &&
    typeof state.xpEarned === 'number' &&
    (state.turnVerdict === null || ['SOLID', 'HAND_WAVY', 'PARTIAL', 'INCORRECT'].includes(String(state.turnVerdict))) &&
    typeof state.coreClaim === 'string' &&
    (state.logicStatus === null || ['Solid', 'Hand-Wavy', 'Missing Step', 'Contradiction'].includes(String(state.logicStatus))) &&
    typeof state.accessibilityNote === 'string' &&
    typeof state.currentQuestion === 'string' &&
    typeof state.bestTurn === 'string' &&
    typeof state.stumble === 'string' &&
    typeof state.modelFix === 'string' &&
    typeof state.summary === 'string' &&
    (typeof state.startedAt === 'string' || state.startedAt === null) &&
    (typeof state.completedAt === 'string' || state.completedAt === null) &&
    (state.retry === undefined || isVivaRetry(state.retry)) &&
    (state.fixedConcepts === undefined || typeof state.fixedConcepts === 'boolean') &&
    (state.assignmentCode === undefined ||
      (typeof state.assignmentCode === 'string' && state.assignmentCode.length <= 40))
  )
}
