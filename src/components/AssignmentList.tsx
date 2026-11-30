import type { Assignment } from '../chatApi'

interface AssignmentListProps {
  assignments: Assignment[]
  labels: { title: string; done: string; classLabel: string }
  disabled: boolean
  onOpen: (assignment: Assignment) => void
}

export function AssignmentList({ assignments, labels, disabled, onOpen }: AssignmentListProps) {
  if (!assignments.length) return null

  return (
    <section className="review-queue">
      <div className="sidebar-section-label">{labels.title} · {assignments.length}</div>
      {assignments.map((assignment) => (
        <button
          type="button"
          className="review-queue-item"
          key={assignment.code}
          disabled={disabled}
          onClick={() => onOpen(assignment)}
        >
          <strong>{assignment.completed ? '✓ ' : ''}{assignment.topic}</strong>
          <span>
            {[
              assignment.subject,
              assignment.classGrade ? `${labels.classLabel} ${assignment.classGrade}` : '',
              assignment.completed ? labels.done : '',
            ].filter(Boolean).join(' · ')}
          </span>
        </button>
      ))}
    </section>
  )
}
