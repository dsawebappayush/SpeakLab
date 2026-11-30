import type { Language } from '../content'
import type { PracticeType, VivaMode } from '../viva'

interface VivaSetupConsoleProps {
  practiceType: PracticeType
  topic: string
  subject: string
  classGrade: number | null
  practiceLanguage: Language
  mode: VivaMode
  timeLimitMinutes: string | null
  busy: boolean
  labels: {
    eyebrow: string
    title: string
    description: string
    speakingTitle: string
    speakingDescription: string
    speakingGoal: string
    speakingGoalPlaceholder: string
    topic: string
    topicPlaceholder: string
    classLabel: string
    anyClass: string
    subjectLabel: string
    subjectPlaceholder: string
    practiceLanguage: string
    english: string
    hindi: string
    modeLabel: string
    speakingModeLabel: string
    supportive: string
    supportiveHint: string
    strict: string
    strictHint: string
    speakingSupportive: string
    speakingSupportiveHint: string
    speakingStrict: string
    speakingStrictHint: string
    timeLimit: string
    setTimeLimit: string
    noTimeLimit: string
    minutes: string
    timeLimitEndHint: string
    timeLimitInvalid: string
    upload: string
    start: string
    loading: string
  }
  onTopic: (value: string) => void
  onSubject: (value: string) => void
  onClass: (value: number | null) => void
  onPracticeLanguage: (value: Language) => void
  onMode: (value: VivaMode) => void
  onTimeLimitMinutes: (value: string | null) => void
  onUpload: () => void
  onStart: () => void
}

export function VivaSetupConsole({
  practiceType,
  topic,
  subject,
  classGrade,
  practiceLanguage,
  mode,
  timeLimitMinutes,
  busy,
  labels,
  onTopic,
  onSubject,
  onClass,
  onPracticeLanguage,
  onMode,
  onTimeLimitMinutes,
  onUpload,
  onStart,
}: VivaSetupConsoleProps) {
  const isViva = practiceType === 'viva'
  return (
    <section className="viva-setup-console">
      <div className="viva-setup-intro">
        <span className="viva-eyebrow">{labels.eyebrow}</span>
        <h1>{isViva ? labels.title : labels.speakingTitle}</h1>
        <p>{isViva ? labels.description : labels.speakingDescription}</p>
      </div>
      <div className="viva-setup-grid">
        <label className="viva-field">
          <span>{labels.practiceLanguage}</span>
          <select
            value={practiceLanguage}
            onChange={(event) => onPracticeLanguage(event.target.value === 'hi' ? 'hi' : 'en')}
          >
            <option value="en">{labels.english}</option>
            <option value="hi">{labels.hindi}</option>
          </select>
        </label>
        <label className="viva-field viva-topic-field">
          <span>{isViva ? labels.topic : labels.speakingGoal}</span>
          <textarea
            value={topic}
            onChange={(event) => onTopic(event.target.value)}
            placeholder={isViva ? labels.topicPlaceholder : labels.speakingGoalPlaceholder}
            rows={2}
          />
        </label>
        {isViva && <div className="viva-fields-row">
          <label className="viva-field">
            <span>{labels.classLabel}</span>
            <select
              value={classGrade ?? ''}
              onChange={(event) => onClass(event.target.value ? Number(event.target.value) : null)}
            >
              <option value="">{labels.anyClass}</option>
              {Array.from({ length: 7 }, (_, index) => index + 6).map((grade) => (
                <option value={grade} key={grade}>Class {grade}</option>
              ))}
            </select>
          </label>
          <label className="viva-field">
            <span>{labels.subjectLabel}</span>
            <input value={subject} onChange={(event) => onSubject(event.target.value)} placeholder={labels.subjectPlaceholder} />
          </label>
        </div>}
        <fieldset className="viva-choice-field">
          <legend>{isViva ? labels.modeLabel : labels.speakingModeLabel}</legend>
          <div className="viva-choice-grid">
            <button type="button" className={mode === 'supportive' ? 'selected' : ''} onClick={() => onMode('supportive')}>
              <strong>{isViva ? labels.supportive : labels.speakingSupportive}</strong>
              <span>{isViva ? labels.supportiveHint : labels.speakingSupportiveHint}</span>
            </button>
            <button type="button" className={mode === 'strict' ? 'selected' : ''} onClick={() => onMode('strict')}>
              <strong>{isViva ? labels.strict : labels.speakingStrict}</strong>
              <span>{isViva ? labels.strictHint : labels.speakingStrictHint}</span>
            </button>
          </div>
        </fieldset>
        <fieldset className="viva-choice-field">
          <legend>{labels.timeLimit}</legend>
          <label className="viva-time-limit-toggle">
            <input
              type="checkbox"
              checked={timeLimitMinutes !== null}
              onChange={(event) => onTimeLimitMinutes(event.target.checked ? '' : null)}
            />
            <span>{labels.setTimeLimit}</span>
          </label>
          {timeLimitMinutes !== null ? (
            <label className="viva-time-limit-input">
              <span>{labels.minutes}</span>
              <input
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={timeLimitMinutes}
                required
                aria-label={labels.minutes}
                aria-invalid={!/^[1-9]\d*$/.test(timeLimitMinutes) || !Number.isSafeInteger(Number(timeLimitMinutes))}
                onChange={(event) => onTimeLimitMinutes(event.target.value)}
              />
              <span className="viva-time-limit-hint">{labels.timeLimitEndHint}</span>
              {(!/^[1-9]\d*$/.test(timeLimitMinutes) || !Number.isSafeInteger(Number(timeLimitMinutes))) && (
                <span className="viva-time-limit-error" role="alert">{labels.timeLimitInvalid}</span>
              )}
            </label>
          ) : (
            <p className="viva-time-limit-hint">{labels.noTimeLimit}</p>
          )}
        </fieldset>
        <div className="viva-setup-actions">
          <button type="button" className="viva-upload-button" onClick={onUpload}>＋ {labels.upload}</button>
          <button
            type="button"
            className="viva-primary-button"
            disabled={busy || (timeLimitMinutes !== null &&
              (!/^[1-9]\d*$/.test(timeLimitMinutes) || !Number.isSafeInteger(Number(timeLimitMinutes))))}
            onClick={onStart}
          >
            {busy ? labels.loading : labels.start}<span aria-hidden="true">↗</span>
          </button>
        </div>
      </div>
    </section>
  )
}
