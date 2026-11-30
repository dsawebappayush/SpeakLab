import type { DueConcept } from '../chatApi'

interface ReviewQueueProps {
  due: DueConcept[]
  title: string
  disabled: boolean
  onReview: (topic: string, labels: string[]) => void
}

export function ReviewQueue({ due, title, disabled, onReview }: ReviewQueueProps) {
  if (!due.length) return null
  const byTopic = new Map<string, string[]>()
  for (const concept of due) byTopic.set(concept.topic, [...(byTopic.get(concept.topic) ?? []), concept.label])

  return (
    <section className="review-queue">
      <div className="sidebar-section-label">{title} · {due.length}</div>
      {[...byTopic].map(([topic, labels]) => (
        <button
          type="button"
          className="review-queue-item"
          key={topic}
          disabled={disabled}
          onClick={() => onReview(topic, labels)}
        >
          <strong>{topic}</strong>
          <span>{labels.join(' · ')}</span>
        </button>
      ))}
    </section>
  )
}
