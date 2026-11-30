import type { Scorecard } from '../chatApi'
import { TURN_SCORES, type PracticeType, type VivaConcept, type VivaRetry } from '../viva'

interface VivaScorecardProps {
  practiceType: PracticeType
  concepts: VivaConcept[]
  scores: Scorecard | null
  xpEarned: number
  totalXp: number
  bestTurn: string
  stumble: string
  modelFix: string
  summary: string
  canDrill: boolean
  retry?: VivaRetry
  labels: {
    title: string
    summary: string
    mastery: string
    xp: string
    totalXp: string
    conceptBreakdown: string
    defended: string
    needsWork: string
    micDrop: string
    stumble: string
    modelFix: string
    drillWeak: string
    continuePractice: string
    scorecard: string
    vocal: string
    accuracy: string
    clarity: string
    language: string
    notEnough: string
    retryQuestion: string
    retryTitle: string
    previousAnswer: string
    retryAnswer: string
    turnScore: string
  }
  onDrill: () => void
  onRetry: () => void
}

export function VivaScorecard({
  practiceType,
  concepts,
  scores,
  xpEarned,
  totalXp,
  bestTurn,
  stumble,
  modelFix,
  summary,
  canDrill,
  retry,
  labels,
  onDrill,
  onRetry,
}: VivaScorecardProps) {
  const defendedCount = concepts.filter((concept) => concept.status === 'defended').length
  const mastery = concepts.length ? Math.round(defendedCount / concepts.length * 100) : 0
  const isViva = practiceType === 'viva'
  const dimensions = [
    ['vocalConfidence', labels.vocal],
    ['accuracy', labels.accuracy],
    ['vivaClarity', labels.clarity],
    ['language', labels.language],
  ] as const
  const scoreChange = retry?.retryVerdict
    ? TURN_SCORES[retry.retryVerdict] - TURN_SCORES[retry.verdict]
    : null

  return (
    <section className="viva-scorecard">
      <div className="viva-scorecard-hero">
        <span className="viva-eyebrow">{labels.title}</span>
        <h1>SpeakLab.</h1>
        <p>{summary || labels.summary}</p>
        <div className="viva-score-hero-stats">
          <div><span>{labels.xp}</span><strong>+{xpEarned}</strong></div>
          <div><span>{labels.totalXp}</span><strong>✦ {totalXp}</strong></div>
          {isViva && <div><span>{labels.mastery}</span><strong>{mastery}%</strong></div>}
        </div>
      </div>

      <div className="viva-scorecard-grid">
        {isViva && <section className="viva-summary-card">
          <h2>{labels.conceptBreakdown}</h2>
          <div className="viva-breakdown-list">
            {concepts.map((concept) => (
              <div key={concept.id} className="viva-breakdown-row">
                <span className={`viva-concept-dot ${concept.status}`} />
                <span>{concept.label}</span>
                <strong>{concept.status === 'defended' ? labels.defended : labels.needsWork}</strong>
              </div>
            ))}
          </div>
        </section>}

        <section className="viva-summary-card">
          <h2>{labels.scorecard}</h2>
          <div className="viva-dimension-grid">
            {dimensions.map(([key, label]) => (
              <div key={key}><span>{label}</span><strong>{scores?.[key] === null || !scores ? labels.notEnough : `${scores[key]}/10`}</strong></div>
            ))}
          </div>
        </section>

        {isViva && <section className="viva-summary-card highlight">
          <h2>✦ {labels.micDrop}</h2>
          <p>{bestTurn || labels.notEnough}</p>
        </section>}
        {isViva && <section className="viva-summary-card stumble">
          <h2>{labels.stumble}</h2>
          <p>{stumble || labels.notEnough}</p>
          {isViva && modelFix && <div className="viva-model-fix"><strong>{labels.modelFix}</strong><p>{modelFix}</p></div>}
        </section>}

        {isViva && retry && <section className="viva-summary-card viva-retry-card">
          <h2>↻ {labels.retryTitle}</h2>
          <p className="viva-retry-question">“{retry.question}”</p>
          <div className="viva-retry-grid">
            <div>
              <span>{labels.previousAnswer}</span>
              <strong>{labels.turnScore}: {TURN_SCORES[retry.verdict]}/3</strong>
              <p>{retry.answer}</p>
            </div>
            {retry.retryVerdict && <div className="improved">
              <span>{labels.retryAnswer}</span>
              <strong>
                {labels.turnScore}: {TURN_SCORES[retry.retryVerdict]}/3
                {scoreChange !== null && ` (${scoreChange >= 0 ? '+' : ''}${scoreChange})`}
              </strong>
              <p>{retry.retryAnswer || labels.notEnough}</p>
            </div>}
            <div className="model">
              <span>{labels.modelFix}</span>
              <p>{modelFix || labels.notEnough}</p>
            </div>
          </div>
          <button type="button" className="viva-primary-button" onClick={onRetry}>
            {labels.retryQuestion}<span aria-hidden="true">↻</span>
          </button>
        </section>}
      </div>
      {(isViva || practiceType === 'speaking') && <button type="button" className="viva-primary-button viva-drill-button" disabled={isViva && !canDrill} onClick={onDrill}>
        {isViva ? labels.drillWeak : labels.continuePractice}<span aria-hidden="true">↗</span>
      </button>}
    </section>
  )
}
