import type { CSSProperties } from 'react'
import type { Language } from '../content'
import type { LogicStatus, PracticeType, SourceMode, TurnVerdict, VivaConcept } from '../viva'

interface VivaRoomDashboardProps {
  practiceType: PracticeType
  concepts: VivaConcept[]
  activeConceptId: string | null
  sourceMode: SourceMode
  sourceClass: number | null
  xp: number
  totalXp: number
  currentQuestion: string
  coreClaim: string
  logicStatus: LogicStatus | null
  turnVerdict: TurnVerdict | null
  accessibilityNote: string
  listening: boolean
  thinkingUntil: number
  remainingSeconds: number | null
  timerNotice: string
  language: Language
  labels: {
    room: string
    coverage: string
    defended: string
    xp: string
    currentQuestion: string
    waiting: string
    listening: string
    needTime: string
    holdActive: string
    finish: string
    notepad: string
    coreClaim: string
    awaitingTurn: string
    logicStatus: string
    verdict: string
    xpDelta: string
    xpSettled: string
    timeRemaining: string
    accessNote: string
    supportive: string
    strict: string
    unprobed: string
    probing: string
    defendedState: string
    ncertBadge: string
    openBadge: string
    resume: string
    speakingRoom: string
    speakingPrompt: string
  }
  modeLabel: string
  canResume: boolean
  onResume: () => void
  onNeedTime: () => void
  onFinish: () => void
}

export function VivaRoomDashboard({
  practiceType,
  concepts,
  activeConceptId,
  sourceMode,
  sourceClass,
  xp,
  totalXp,
  currentQuestion,
  coreClaim,
  logicStatus,
  turnVerdict,
  accessibilityNote,
  listening,
  thinkingUntil,
  remainingSeconds,
  timerNotice,
  language,
  labels,
  modeLabel,
  canResume,
  onResume,
  onNeedTime,
  onFinish,
}: VivaRoomDashboardProps) {
  const isViva = practiceType === 'viva'
  const defendedCount = concepts.filter((concept) => concept.status === 'defended').length
  const progressPercent = concepts.length ? Math.round(defendedCount / concepts.length * 100) : 0
  const thinking = thinkingUntil > Date.now()
  const logicClass = logicStatus?.toLowerCase().replace(/[\s-]+/g, '-') ?? 'pending'
  const remainingMinutes = remainingSeconds === null ? null : Math.floor(remainingSeconds / 60)
  const remainingSecondsPart = remainingSeconds === null ? null : String(remainingSeconds % 60).padStart(2, '0')

  return (
    <section className="viva-room">
      <header className={`viva-room-topbar ${isViva ? '' : 'speaking-practice-topbar'}`}>
        <div>
          <span className="viva-eyebrow">{labels.room}</span>
          <strong>{isViva
            ? sourceMode === 'ncert' ? `${labels.ncertBadge} ${sourceClass ?? ''}` : labels.openBadge
            : labels.speakingRoom}</strong>
        </div>
        <div className="viva-live-stat"><span>{labels.xp}</span><strong>✦ {xp}</strong><small>{labels.xpSettled} · {totalXp}</small></div>
        {remainingMinutes !== null && remainingSecondsPart !== null && (
          <div className={`viva-time-limit-stat ${remainingSeconds !== null && remainingSeconds <= 60 ? 'ending-soon' : ''}`}>
            <span>{labels.timeRemaining}</span>
            <strong>{remainingMinutes}:{remainingSecondsPart}</strong>
          </div>
        )}
        {isViva && (
          <div className="viva-coverage-stat">
          <span>{labels.coverage}</span>
          <strong>{defendedCount}/{concepts.length} {labels.defended}</strong>
          <span className="viva-progress-track"><span style={{ width: `${progressPercent}%` }} /></span>
          </div>
        )}
      </header>
      {timerNotice && <p className="viva-time-limit-notice" role="status">{timerNotice}</p>}

      {isViva && (
        <div className="viva-concept-tracker">
          {concepts.map((concept) => (
            <div
              className={`viva-concept-pill ${concept.status} ${concept.id === activeConceptId ? 'active' : ''}`}
              key={concept.id}
            >
              <span>{concept.status === 'defended' ? '✓' : concept.status === 'probing' ? '↗' : '○'}</span>
              {concept.label}
              <small>{concept.status === 'defended' ? labels.defendedState : concept.status === 'probing' ? labels.probing : labels.unprobed}</small>
            </div>
          ))}
        </div>
      )}

      <div className={`viva-room-columns ${isViva ? '' : 'speaking-practice-columns'}`}>
        <section className={`viva-mic-stage ${isViva ? '' : 'speaking-practice-stage'}`}>
          <div className={`viva-audio-visualizer ${listening ? 'listening' : ''}`} aria-label={listening ? labels.listening : labels.waiting}>
            {Array.from({ length: 31 }, (_, index) => (
              <span key={index} style={{ height: `${10 + (index % 8) * 5}px`, '--bar-index': index } as CSSProperties} />
            ))}
          </div>
          <span className="viva-stage-status">{thinking ? labels.holdActive : listening ? labels.listening : labels.waiting}</span>
          <article className="viva-question-card">
            <span>{isViva ? labels.currentQuestion : labels.speakingPrompt}</span>
            <p>{currentQuestion || labels.waiting}</p>
          </article>
          <div className="viva-mic-actions">
            {canResume ? (
              <button type="button" className="viva-finish-button" onClick={onResume}>{labels.resume}</button>
            ) : (
              <>
                <button type="button" className={thinking ? 'thinking' : ''} onClick={onNeedTime}>
                  {thinking ? labels.holdActive : labels.needTime}
                </button>
                <button type="button" className="viva-finish-button" onClick={onFinish}>{labels.finish}</button>
              </>
            )}
          </div>
          <p className="viva-inclusive-note">{language === 'hi'
            ? 'विराम लें और अपनी गति से बोलें। हकलाहट और भाषा बदलने से आपके उत्तर का मूल्यांकन प्रभावित नहीं होगा।'
            : 'Take your time. Pauses, stutters, fillers, and Hindi-English code-switching do not reduce your concept score.'}</p>
        </section>

        {isViva && <aside className="viva-examiner-notepad">
          <div className="viva-notepad-heading"><span>✎</span><div><h2>{labels.notepad}</h2><small>{modeLabel}</small></div></div>
          <div className="viva-note-item">
            <span>{labels.coreClaim}</span>
            <p>{coreClaim || labels.awaitingTurn}</p>
          </div>
          <div className="viva-note-item">
            <span>{labels.logicStatus}</span>
            <strong className={`viva-logic-tag ${logicClass}`}>{logicStatus ?? '—'}</strong>
          </div>
          <div className="viva-note-item">
            <span>{labels.verdict}</span>
            <strong className={`viva-verdict-tag ${(turnVerdict ?? 'pending').toLowerCase()}`}>{turnVerdict ?? '—'}</strong>
          </div>
          <div className="viva-note-item">
            <span>{labels.xpDelta}</span>
            <strong className="viva-xp-pending">+0 · {labels.xpSettled}</strong>
          </div>
          <div className="viva-accessibility-note">
            <strong>{labels.accessNote}</strong>
            <span>{accessibilityNote || 'Hinglish and disfluencies evaluated for meaning, not fluency.'}</span>
          </div>
        </aside>}
      </div>
    </section>
  )
}
