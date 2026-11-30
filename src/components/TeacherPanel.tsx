import { useEffect, useState, type FormEvent } from 'react'
import {
  createAssignment,
  listAssignments,
  loadAssignmentHeatmap,
  type Assignment,
  type AssignmentHeatmap,
} from '../chatApi'
import type { Language } from '../content'

const copy = {
  en: {
    eyebrow: 'Teacher dashboard',
    title: 'Assign a chapter viva',
    description: 'Create a viva and every student account sees it under Assignments straight away. You can also share the link. Then see which concepts each student has defended.',
    topic: 'Chapter or topic',
    subject: 'Subject',
    classGrade: 'NCERT class',
    anyClass: 'Any class',
    concepts: 'Concepts to check (one per line, up to 8; leave blank for defaults)',
    create: 'Create assignment link',
    assignments: 'Your assignments',
    none: 'No assignments yet.',
    copyLink: 'Copy link',
    copied: 'Copied',
    copyFailed: 'Could not copy automatically. Select the link in the box and copy it (Ctrl/Cmd + C).',
    created: 'Assignment created. All students can now see it under Assignments in their sidebar.',
    heatmap: 'Class concept mastery',
    student: 'Student',
    classRow: 'Class defended',
    noStudents: 'No student has finished this viva yet. Share the link above.',
    legend: 'Green: defended · Amber: needs work · Grey: not reached',
  },
  hi: {
    eyebrow: 'शिक्षक डैशबोर्ड',
    title: 'अध्याय वाइवा सौंपें',
    description: 'वाइवा बनाएँ, और हर विद्यार्थी को यह तुरंत असाइनमेंट सूची में दिखेगा। आप लिंक भी साझा कर सकते हैं। फिर देखें कि हर विद्यार्थी ने कौन-सी अवधारणाएँ समझाईं।',
    topic: 'अध्याय या विषय',
    subject: 'विषय',
    classGrade: 'NCERT कक्षा',
    anyClass: 'कोई भी कक्षा',
    concepts: 'जाँचने की अवधारणाएँ (हर पंक्ति में एक, अधिकतम 8; खाली छोड़ें तो सामान्य सूची)',
    create: 'असाइनमेंट लिंक बनाएँ',
    assignments: 'आपके असाइनमेंट',
    none: 'अभी कोई असाइनमेंट नहीं।',
    copyLink: 'लिंक कॉपी करें',
    copied: 'कॉपी हुआ',
    copyFailed: 'अपने-आप कॉपी नहीं हो सका। बॉक्स में लिंक चुनकर कॉपी करें (Ctrl/Cmd + C)।',
    created: 'असाइनमेंट बन गया। सभी विद्यार्थी इसे अपनी साइडबार में असाइनमेंट के अंतर्गत देख सकते हैं।',
    heatmap: 'कक्षा की अवधारणा महारत',
    student: 'विद्यार्थी',
    classRow: 'कक्षा में समझाया',
    noStudents: 'अभी किसी विद्यार्थी ने यह वाइवा पूरा नहीं किया। ऊपर का लिंक साझा करें।',
    legend: 'हरा: समझाया · पीला: अभ्यास चाहिए · स्लेटी: नहीं पहुँचे',
  },
}

function assignmentLink(code: string): string {
  return `${window.location.origin}/?assign=${encodeURIComponent(code)}`
}

function conceptKey(label: string): string {
  return label.trim().toLocaleLowerCase().replace(/\s+/g, ' ')
}

interface TeacherPanelProps {
  language: Language
}

export function TeacherPanel({ language }: TeacherPanelProps) {
  const text = copy[language]
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [heatmap, setHeatmap] = useState<AssignmentHeatmap | null>(null)
  const [topic, setTopic] = useState('')
  const [subject, setSubject] = useState('')
  const [classGrade, setClassGrade] = useState<number | null>(null)
  const [concepts, setConcepts] = useState('')
  const [copiedCode, setCopiedCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const showHeatmap = async (code: string) => {
    setError('')
    try {
      setHeatmap(await loadAssignmentHeatmap(code))
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load the heatmap.')
    }
  }

  useEffect(() => {
    let active = true
    listAssignments()
      .then((items) => { if (active) setAssignments(items) })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load assignments.')
      })
    return () => { active = false }
  }, [])

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const assignment = await createAssignment({
        topic,
        subject,
        classGrade,
        concepts: concepts.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 8),
      })
      setAssignments((items) => [assignment, ...items])
      setTopic('')
      setConcepts('')
      setNotice(text.created)
      await showHeatmap(assignment.code)
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Could not create the assignment.')
    } finally {
      setBusy(false)
    }
  }

  async function copyLink(code: string) {
    setError('')
    let copied = false
    try {
      await navigator.clipboard.writeText(assignmentLink(code))
      copied = true
    } catch {
      // navigator.clipboard is unavailable on plain-http addresses other than localhost; copy from the box instead.
      const input = document.getElementById(`assignment-link-${code}`)
      if (input instanceof HTMLInputElement) {
        input.select()
        copied = document.execCommand('copy')
      }
    }
    setCopiedCode(copied ? code : '')
    if (!copied) setError(text.copyFailed)
  }

  const students = heatmap?.students ?? []

  return (
    <section className="teacher-panel">
      <div className="teacher-panel-head">
        <div>
          <span className="viva-eyebrow">{text.eyebrow}</span>
          <h1>{text.title}</h1>
          <p>{text.description}</p>
        </div>
      </div>

      <form className="teacher-form" onSubmit={(event) => void handleCreate(event)}>
        <label>{text.topic}<input required minLength={2} maxLength={200} value={topic} onChange={(event) => setTopic(event.target.value)} /></label>
        <label>{text.subject}<input maxLength={100} value={subject} onChange={(event) => setSubject(event.target.value)} /></label>
        <label>{text.classGrade}
          <select value={classGrade ?? ''} onChange={(event) => setClassGrade(event.target.value ? Number(event.target.value) : null)}>
            <option value="">{text.anyClass}</option>
            {[6, 7, 8, 9, 10, 11, 12].map((grade) => <option key={grade} value={grade}>{grade}</option>)}
          </select>
        </label>
        <label className="teacher-form-wide">{text.concepts}<textarea rows={4} value={concepts} onChange={(event) => setConcepts(event.target.value)} /></label>
        <button type="submit" className="viva-primary-button" disabled={busy}>{busy ? '…' : text.create}</button>
      </form>
      {error && <p className="chat-error" role="alert">{error}</p>}
      {notice && <p className="teacher-notice" role="status">{notice}</p>}

      <h2 className="teacher-section-title">{text.assignments}</h2>
      {assignments.length === 0 && <p className="teacher-muted">{text.none}</p>}
      <div className="teacher-assignment-list">
        {assignments.map((assignment) => (
          <div key={assignment.code} className={`teacher-assignment ${heatmap?.assignment.code === assignment.code ? 'active' : ''}`}>
            <button type="button" className="teacher-assignment-title" onClick={() => void showHeatmap(assignment.code)}>
              <strong>{assignment.topic}</strong>
              <span>{[assignment.subject, assignment.classGrade ? `${text.classGrade} ${assignment.classGrade}` : ''].filter(Boolean).join(' · ')}</span>
            </button>
            <input id={`assignment-link-${assignment.code}`} readOnly value={assignmentLink(assignment.code)} onFocus={(event) => event.currentTarget.select()} />
            <button type="button" className="teacher-secondary-button" onClick={() => void copyLink(assignment.code)}>
              {copiedCode === assignment.code ? text.copied : text.copyLink}
            </button>
          </div>
        ))}
      </div>

      {heatmap && (
        <>
          <h2 className="teacher-section-title">{text.heatmap}: {heatmap.assignment.topic}</h2>
          {students.length === 0 ? <p className="teacher-muted">{text.noStudents}</p> : (
            <div className="teacher-heatmap-scroll">
              <table className="teacher-heatmap">
                <thead>
                  <tr>
                    <th>{text.student}</th>
                    {heatmap.assignment.concepts.map((label) => <th key={label}>{label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => (
                    <tr key={student.email}>
                      <th>{student.email}</th>
                      {heatmap.assignment.concepts.map((label) => {
                        const status = student.cells[conceptKey(label)] ?? 'none'
                        return <td key={label} className={`heat-${status}`} title={status} />
                      })}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th>{text.classRow}</th>
                    {heatmap.assignment.concepts.map((label) => {
                      const defended = students.filter((student) => student.cells[conceptKey(label)] === 'defended').length
                      const percent = Math.round(defended / students.length * 100)
                      return <td key={label} style={{ background: `rgba(118, 179, 124, ${0.15 + percent / 100 * 0.85})` }}>{percent}%</td>
                    })}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
          <p className="teacher-muted">{text.legend}</p>
        </>
      )}
    </section>
  )
}
