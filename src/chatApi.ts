import type { VivaGrounding, VivaState } from './viva'

export type UserRole = 'student' | 'teacher'

export interface User {
  id: string
  email: string
  role: UserRole
}

export interface ChatSummary {
  id: string
  title: string
  updatedAt: string
  preview: string
  viva: VivaState | null
}

export interface ChatMessage {
  id: string
  speaker: 'you' | 'coach'
  text: string
  createdAt?: string
}

export interface Scorecard {
  vocalConfidence: number | null
  accuracy: number | null
  vivaClarity: number | null
  language: number | null
}

export interface PracticeRecord {
  id: string
  subject: string
  topic: string
  xp: number
  scores: Scorecard
  createdAt: string
}

export interface PracticeConcept {
  label: string
  status: 'probing' | 'defended'
}

export interface DueConcept {
  topic: string
  label: string
  strength: number
  dueAt: string
}

export interface Assignment {
  code: string
  topic: string
  subject: string
  classGrade: number | null
  concepts: string[]
  createdAt: string
  // Only set on the student list: whether this student has finished the assignment.
  completed?: boolean
}

export interface AssignmentHeatmap {
  assignment: Assignment
  students: Array<{ email: string; cells: Record<string, 'probing' | 'defended'> }>
}

export interface Progress {
  totalXp: number
  sessions: PracticeRecord[]
}

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const result: unknown = await response.json()
  if (!response.ok) {
    const message = typeof result === 'object' && result !== null && 'error' in result &&
      typeof result.error === 'string'
      ? result.error
      : 'The request could not be completed.'
    throw new Error(message)
  }
  return result as T
}

export async function getCurrentUser(): Promise<User | null> {
  const result = await request<{ user: User | null }>('/api/auth/me')
  return result.user
}

export function signIn(email: string, password: string): Promise<{ user: User }> {
  return request('/api/auth/login', 'POST', { email, password })
}

export function signUp(email: string, password: string, role: UserRole): Promise<{ user: User }> {
  return request('/api/auth/register', 'POST', { email, password, role })
}

export function signOut(): Promise<{ ok: boolean }> {
  return request('/api/auth/logout', 'POST', {})
}

export async function listChats(): Promise<ChatSummary[]> {
  const result = await request<{ chats: ChatSummary[] }>('/api/chats')
  return result.chats
}

export async function createChat(): Promise<ChatSummary> {
  const result = await request<{ chat: ChatSummary }>('/api/chats', 'POST', {})
  return result.chat
}

export async function loadChat(chatId: string): Promise<{
  chat: ChatSummary
  messages: ChatMessage[]
}> {
  return request(`/api/chats/${encodeURIComponent(chatId)}`)
}

export function saveChatMessages(chatId: string, messages: ChatMessage[]): Promise<{ ok: boolean }> {
  return request(`/api/chats/${encodeURIComponent(chatId)}/messages`, 'PUT', {
    messages: messages.map(({ id, speaker, text }) => ({ id, speaker, text })),
  })
}

export function savePractice(
  chatId: string,
  practice: Omit<PracticeRecord, 'xp' | 'createdAt'> & { concepts: PracticeConcept[] },
): Promise<{ practice: PracticeRecord; progress: Progress }> {
  return request(`/api/chats/${encodeURIComponent(chatId)}/practice`, 'POST', practice)
}

export function loadProgress(chatId?: string): Promise<Progress> {
  const query = chatId ? `?chatId=${encodeURIComponent(chatId)}` : ''
  return request(`/api/progress${query}`)
}

export function saveVivaState(chatId: string, viva: VivaState): Promise<{ ok: boolean }> {
  return request(`/api/chats/${encodeURIComponent(chatId)}/viva`, 'PUT', { viva })
}

export function saveChatTitle(chatId: string, title: string): Promise<{ ok: boolean }> {
  return request(`/api/chats/${encodeURIComponent(chatId)}/title`, 'PUT', { title })
}

export async function loadDueConcepts(): Promise<DueConcept[]> {
  const result = await request<{ due: DueConcept[] }>('/api/mastery')
  return result.due
}

export async function listAssignments(): Promise<Assignment[]> {
  const result = await request<{ assignments: Assignment[] }>('/api/assignments')
  return result.assignments
}

export async function createAssignment(
  input: Pick<Assignment, 'topic' | 'subject' | 'classGrade' | 'concepts'>,
): Promise<Assignment> {
  const result = await request<{ assignment: Assignment }>('/api/assignments', 'POST', input)
  return result.assignment
}

export async function loadAssignment(code: string): Promise<Assignment> {
  const result = await request<{ assignment: Assignment }>(`/api/assignments/${encodeURIComponent(code)}`)
  return result.assignment
}

export function loadAssignmentHeatmap(code: string): Promise<AssignmentHeatmap> {
  return request(`/api/assignments/${encodeURIComponent(code)}/heatmap`)
}

export function searchVivaGrounding(
  query: string,
  classGrade: number | null,
  subject: string,
): Promise<VivaGrounding> {
  return request('/api/viva-grounding', 'POST', { query, classGrade, subject })
}
