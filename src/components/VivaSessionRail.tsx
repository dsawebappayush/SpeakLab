import type { ChatSummary } from '../chatApi'
import type { Language } from '../content'
import type { PracticeType, VivaState } from '../viva'

interface VivaSessionRailProps {
  chats: ChatSummary[]
  activeChatId: string | null
  progressXp: number
  language: Language
  labels: {
    newViva: string
    newSpeakingPractice: string
    progress: string
    totalXp: string
    inProgress: string
    completed: string
    needsReview: string
    ncert: string
    openDomain: string
    speakingPractice: string
    defaultSpeakingTitle: string
    englishCode: string
    hindiCode: string
    conceptsDefended: string
    noVivas: string
  }
  onNew: (type: PracticeType) => void
  onSelect: (chatId: string) => void
}

function getVivaStatus(state: VivaState | null, defended: number): string {
  if (!state || state.stage === 'setup') return 'setup'
  if (state.stage === 'scorecard') return defended < state.concepts.length ? 'review' : 'completed'
  return 'in-progress'
}

export function VivaSessionRail({
  chats,
  activeChatId,
  progressXp,
  language,
  labels,
  onNew,
  onSelect,
}: VivaSessionRailProps) {
  return (
    <>
      <button className="new-chat-button" type="button" onClick={() => onNew('viva')}>
        <span aria-hidden="true">＋</span>{labels.newViva}
      </button>
      <button className="new-speaking-button" type="button" onClick={() => onNew('speaking')}>
        <span aria-hidden="true">◉</span>{labels.newSpeakingPractice}
      </button>
      <div className="sidebar-section-label">{labels.progress}</div>
      <nav className="chat-list viva-session-list" aria-label={labels.progress}>
        {chats.length === 0 && <p className="chat-list-empty">{labels.noVivas}</p>}
        {chats.map((chat) => {
          const state = chat.viva
          const concepts = state?.concepts ?? []
          const defended = concepts.filter((concept) => concept.status === 'defended').length
          const percent = concepts.length ? Math.round(defended / concepts.length * 100) : 0
          const status = getVivaStatus(state, defended)
          const title = chat.title !== 'New Viva'
            ? chat.title
            : state?.topic || (state?.practiceType === 'speaking' ? labels.defaultSpeakingTitle : chat.title)
          const sourceLabel = state?.practiceType === 'speaking'
            ? labels.speakingPractice
            : state?.sourceMode === 'ncert' ? labels.ncert : labels.openDomain

          return (
            <button
              className={`chat-list-item viva-session-item ${chat.id === activeChatId ? 'active' : ''}`}
              type="button"
              key={chat.id}
              onClick={() => onSelect(chat.id)}
              title={title}
            >
              <span className="viva-session-copy">
                <span className="viva-session-title">{title}</span>
                <span className="viva-source-tag">{state?.practiceLanguage === 'hi' ? labels.hindiCode : labels.englishCode}</span>
                <span className={`viva-source-tag ${state?.practiceType === 'speaking' ? 'speaking' : state?.sourceMode === 'ncert' ? 'ncert' : 'open-domain'}`}>
                  {state ? sourceLabel : labels.openDomain}
                  {state?.practiceType !== 'speaking' && state?.sourceMode === 'ncert' && state.sourceClass ? ` · ${state.sourceClass}` : ''}
                </span>
                {state && concepts.length > 0 ? (
                  <>
                    <span className="viva-progress-caption">
                      {defended}/{concepts.length} {labels.conceptsDefended}
                    </span>
                    <span className="viva-progress-track" aria-label={`${percent}% mastery`}>
                      <span style={{ width: `${percent}%` }} />
                    </span>
                  </>
                ) : (
                  <span className="viva-progress-caption">{language === 'hi' ? 'शुरू करने के लिए तैयार' : 'Ready to start'}</span>
                )}
              </span>
              <span className="viva-session-meta">
                {state && (
                  <span className={`viva-status-tag ${status}`}>
                    {status === 'completed' ? labels.completed : status === 'review' ? labels.needsReview : labels.inProgress}
                  </span>
                )}
                <strong className="viva-xp-badge">✦ {chat.viva?.xpEarned ?? 0}</strong>
              </span>
            </button>
          )
        })}
      </nav>
      <section className="progress-card viva-total-card">
        <div className="progress-card-top">
          <span>{labels.totalXp}</span>
          <strong>✦ {progressXp}</strong>
        </div>
      </section>
    </>
  )
}
