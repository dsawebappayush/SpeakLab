import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import initSqlJs, { type Database, type SqlValue } from 'sql.js'
import { createVivaConcepts, isVivaState, type VivaState } from '../src/viva'

export type UserRole = 'student' | 'teacher'

export interface User {
  id: string
  email: string
  role: UserRole
}

export interface Chat {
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
  createdAt: string
}

export interface PracticeRecord {
  id: string
  subject: string
  topic: string
  xp: number
  scores: {
    vocalConfidence: number | null
    accuracy: number | null
    vivaClarity: number | null
    language: number | null
  }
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
}

export interface AssignmentHeatmap {
  assignment: Assignment
  students: Array<{ email: string; cells: Record<string, 'probing' | 'defended'> }>
}

export interface AccountSession {
  user: User
  token: string
}

export class StoreError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

interface StoredUser extends User {
  password_salt: string
  password_hash: string
}

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DAY_MS = 24 * 60 * 60 * 1000
// Days until a concept comes back: weak concepts after 1 day, defended ones progressively later.
const REVIEW_INTERVAL_DAYS = [1, 3, 7, 14, 30]

export function conceptKey(label: string): string {
  return label.trim().toLocaleLowerCase().replace(/\s+/g, ' ')
}

function makeChatTitle(prompt: string): string {
  const withoutFillers = prompt
    .replace(/\s+/g, ' ')
    .replace(/^(?:(?:hi|hello|hey|namaste|okay|ok|so|well|um|uh|today|for today)\b[.,!?:;\s-]*)+/i, '')
    .trim()
  const topic = withoutFillers.replace(
    /^(?:(?:i(?:'d| would) like to|i want to|i need to|i(?:'m| am) here to|can we|let's|help me|please help me)\s+)?(?:(?:talk|learn|read|study|practise|practice|revise|prepare|prep)\s+(?:about|for|on|with)?\s*|(?:do|have)\s+(?:a\s+)?(?:mock\s+)?(?:practice|session|viva|interview)\s+(?:about|for|on|with)?\s*|(?:get ready for|work on|focus on)\s+)/i,
    '',
  ).replace(/^(?:(?:i have|i've got|i am preparing for|i'm preparing for|my topic is|the topic is)\s+)/i, '')
    .replace(/^(?:my|the)\s+(?=(?:physics|chemistry|biology|maths?|english|hindi)\b)/i, '')
    .replace(/\s+/g, ' ')
    .trim()
  const candidate = topic.length >= 3 ? topic : withoutFillers
  const words = candidate.split(/\s+/).slice(0, 7).join(' ')
  const shortened = words.length > 46
    ? `${words.slice(0, 43).replace(/\s+\S*$/, '')}…`
    : words
  return shortened ? shortened[0].toLocaleUpperCase() + shortened.slice(1) : 'Practice session'
}

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64, { N: 16_384, r: 8, p: 1 }).toString('hex')
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export class Store {
  private constructor(
    private readonly database: Database,
    private readonly filePath: string,
  ) {}

  static async open(filePath: string): Promise<Store> {
    const absolutePath = resolve(filePath)
    mkdirSync(dirname(absolutePath), { recursive: true, mode: 0o700 })
    const SQL = await initSqlJs({
      locateFile: (filename) => resolve(process.cwd(), 'node_modules/sql.js/dist', filename),
    })
    const bytes = (() => {
      try {
        return readFileSync(absolutePath)
      } catch (error) {
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
          return undefined
        }
        throw error
      }
    })()
    const database = new SQL.Database(bytes)
    database.run('PRAGMA foreign_keys = ON')
    database.run(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_salt TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher')),
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS chats (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        viva_state_json TEXT
      );
      CREATE INDEX IF NOT EXISTS chats_user_updated ON chats(user_id, updated_at DESC);
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
        speaker TEXT NOT NULL CHECK (speaker IN ('you', 'coach')),
        text TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS messages_chat_created ON messages(chat_id, created_at);
      CREATE TABLE IF NOT EXISTS practice_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
        subject TEXT NOT NULL,
        topic TEXT NOT NULL,
        vocal_confidence INTEGER,
        accuracy INTEGER,
        viva_clarity INTEGER,
        language INTEGER,
        xp INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS practice_user_created ON practice_sessions(user_id, created_at);
      CREATE TABLE IF NOT EXISTS concept_mastery (
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        topic_key TEXT NOT NULL,
        concept_key TEXT NOT NULL,
        topic TEXT NOT NULL,
        label TEXT NOT NULL,
        strength INTEGER NOT NULL,
        due_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (user_id, topic_key, concept_key)
      );
      CREATE TABLE IF NOT EXISTS assignments (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        topic TEXT NOT NULL,
        subject TEXT NOT NULL,
        class_grade INTEGER,
        concepts_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS assignment_results (
        assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        concept_key TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('probing', 'defended')),
        updated_at TEXT NOT NULL,
        PRIMARY KEY (assignment_id, user_id, concept_key)
      );
    `)
    // Accounts created before roles existed become students.
    const userColumns = database.exec('PRAGMA table_info(users)')[0]?.values ?? []
    if (!userColumns.some((column) => column[1] === 'role')) {
      database.run("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'student'")
    }
    const chatColumns = database.exec('PRAGMA table_info(chats)')[0]?.values ?? []
    if (!chatColumns.some((column) => column[1] === 'viva_state_json')) {
      database.run('ALTER TABLE chats ADD COLUMN viva_state_json TEXT')
    }
    const store = new Store(database, absolutePath)
    store.persist()
    return store
  }

  private rows<T extends Record<string, SqlValue>>(sql: string, params: SqlValue[] = []): T[] {
    const statement = this.database.prepare(sql)
    try {
      statement.bind(params)
      const results: T[] = []
      while (statement.step()) results.push(statement.getAsObject() as T)
      return results
    } finally {
      statement.free()
    }
  }

  private run(sql: string, params: SqlValue[] = []): void {
    this.database.run(sql, params)
  }

  private persist(): void {
    const temporaryPath = `${this.filePath}.tmp`
    writeFileSync(temporaryPath, this.database.export(), { mode: 0o600 })
    renameSync(temporaryPath, this.filePath)
  }

  private transaction(action: () => void): void {
    this.database.run('BEGIN IMMEDIATE')
    try {
      action()
      this.database.run('COMMIT')
    } catch (error) {
      this.database.run('ROLLBACK')
      throw error
    }
    this.persist()
  }

  private addSession(userId: string): string {
    const token = randomBytes(32).toString('base64url')
    const now = new Date()
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString()
    this.run(
      'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
      [hashToken(token), userId, expiresAt, now.toISOString()],
    )
    return token
  }

  register(emailInput: string, password: string, role: UserRole): AccountSession {
    const email = emailInput.trim().toLocaleLowerCase()
    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      throw new StoreError('Enter a valid email address.', 400)
    }
    if (password.length < 10 || password.length > 256) {
      throw new StoreError('Password must be between 10 and 256 characters.', 400)
    }
    if (this.rows('SELECT id FROM users WHERE email = ?', [email]).length) {
      throw new StoreError('An account with this email already exists.', 409)
    }

    const user: User = { id: randomUUID(), email, role }
    const salt = randomBytes(16).toString('hex')
    this.transaction(() => {
      this.run(
        'INSERT INTO users (id, email, password_salt, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [user.id, email, salt, hashPassword(password, salt), role, new Date().toISOString()],
      )
    })
    const token = this.addSession(user.id)
    this.persist()
    return { user, token }
  }

  login(emailInput: string, password: string): AccountSession {
    const email = emailInput.trim().toLocaleLowerCase()
    const user = this.rows<StoredUser>(
      'SELECT id, email, role, password_salt, password_hash FROM users WHERE email = ?',
      [email],
    )[0]
    const candidate = Buffer.from(
      hashPassword(password, user?.password_salt ?? 'speaklab-invalid-account-salt'),
      'hex',
    )
    const expected = user ? Buffer.from(user.password_hash, 'hex') : Buffer.alloc(64)
    if (!user || candidate.length !== expected.length || !timingSafeEqual(candidate, expected)) {
      throw new StoreError('Email or password is incorrect.', 401)
    }
    const token = this.addSession(user.id)
    this.persist()
    return { user: { id: user.id, email: user.email, role: user.role }, token }
  }

  userForToken(token: string | null): User | null {
    if (!token) return null
    const user = this.rows<User & { expires_at: string }>(
      `SELECT users.id, users.email, users.role, sessions.expires_at
       FROM sessions JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ?`,
      [hashToken(token)],
    )[0]
    if (!user) return null
    if (Date.parse(user.expires_at) <= Date.now()) {
      this.run('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)])
      this.persist()
      return null
    }
    return { id: user.id, email: user.email, role: user.role }
  }

  logout(token: string | null): void {
    if (!token) return
    this.run('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)])
    this.persist()
  }

  createChat(userId: string): Chat {
    const now = new Date().toISOString()
    const chat = { id: randomUUID(), title: 'New Viva', updatedAt: now, preview: '', viva: null }
    this.run(
      'INSERT INTO chats (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      [chat.id, userId, chat.title, now, now],
    )
    this.persist()
    return chat
  }

  listChats(userId: string): Chat[] {
    return this.rows<{
      id: string
      title: string
      updated_at: string
      preview: string | null
      viva_state_json: string | null
    }>(
      `SELECT chats.id, chats.title, chats.updated_at,
        (SELECT substr(text, 1, 120) FROM messages
         WHERE messages.chat_id = chats.id AND speaker = 'you'
         ORDER BY created_at ASC LIMIT 1) AS preview,
        chats.viva_state_json
       FROM chats WHERE user_id = ? ORDER BY updated_at DESC`,
      [userId],
    ).map((row) => ({
      id: row.id,
      title: row.title,
      updatedAt: row.updated_at,
      preview: row.preview ?? '',
      viva: this.parseVivaState(row.viva_state_json),
    }))
  }

  private parseVivaState(value: string | null): VivaState | null {
    if (!value) return null
    const parsed: unknown = JSON.parse(value)
    if (!isVivaState(parsed)) throw new Error('Stored viva state is invalid.')
    return parsed
  }

  chat(userId: string, chatId: string): { chat: Chat; messages: ChatMessage[] } | null {
    const chatRow = this.rows<{
      id: string
      title: string
      updated_at: string
      viva_state_json: string | null
    }>('SELECT id, title, updated_at, viva_state_json FROM chats WHERE id = ? AND user_id = ?', [chatId, userId])[0]
    if (!chatRow) return null
    const messages = this.rows<{
      id: string
      speaker: 'you' | 'coach'
      text: string
      created_at: string
    }>(
      'SELECT id, speaker, text, created_at FROM messages WHERE chat_id = ? ORDER BY created_at, rowid',
      [chatId],
    ).map((row) => ({
      id: row.id,
      speaker: row.speaker,
      text: row.text,
      createdAt: row.created_at,
    }))
    return {
      chat: {
        id: chatRow.id,
        title: chatRow.title,
        updatedAt: chatRow.updated_at,
        preview: '',
        viva: this.parseVivaState(chatRow.viva_state_json),
      },
      messages,
    }
  }

  updateVivaState(userId: string, chatId: string, state: VivaState): void {
    const chat = this.rows<{ id: string }>(
      'SELECT id FROM chats WHERE id = ? AND user_id = ?',
      [chatId, userId],
    )[0]
    if (!chat) throw new StoreError('Viva not found.', 404)
    const updatedAt = new Date().toISOString()
    this.run(
      'UPDATE chats SET viva_state_json = ?, updated_at = ? WHERE id = ? AND user_id = ?',
      [JSON.stringify(state), updatedAt, chatId, userId],
    )
    this.persist()
  }

  updateChatTitle(userId: string, chatId: string, title: string): void {
    const chat = this.rows<{ id: string }>(
      'SELECT id FROM chats WHERE id = ? AND user_id = ?',
      [chatId, userId],
    )[0]
    if (!chat) throw new StoreError('Chat not found.', 404)
    const normalizedTitle = title.trim()
    if (!normalizedTitle || normalizedTitle.length > 60) {
      throw new StoreError('Chat title must be between 1 and 60 characters.', 400)
    }
    this.run(
      'UPDATE chats SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?',
      [normalizedTitle, new Date().toISOString(), chatId, userId],
    )
    this.persist()
  }

  replaceMessages(
    userId: string,
    chatId: string,
    messages: Array<Pick<ChatMessage, 'id' | 'speaker' | 'text'>>,
  ): void {
    const chat = this.rows<{ id: string }>(
      'SELECT id FROM chats WHERE id = ? AND user_id = ?',
      [chatId, userId],
    )[0]
    if (!chat) throw new StoreError('Chat not found.', 404)
    if (messages.length > 2_000) throw new StoreError('This chat has reached its message limit.', 413)
    if (messages.some((message) =>
      !message.id ||
      message.id.length > 80 ||
      (message.speaker !== 'you' && message.speaker !== 'coach') ||
      !message.text.trim() ||
      message.text.length > 20_000
    )) {
      throw new StoreError('One or more chat messages are invalid.', 400)
    }

    const now = new Date().toISOString()
    this.transaction(() => {
      this.run('DELETE FROM messages WHERE chat_id = ?', [chatId])
      for (const message of messages) {
        this.run(
          'INSERT INTO messages (id, chat_id, speaker, text, created_at) VALUES (?, ?, ?, ?, ?)',
          [message.id, chatId, message.speaker, message.text, now],
        )
      }
      const currentTitle = this.rows<{ title: string }>(
        'SELECT title FROM chats WHERE id = ? AND user_id = ?',
        [chatId, userId],
      )[0]?.title
      const firstUserMessage = messages.find((message) => message.speaker === 'you')?.text.trim()
      if (currentTitle === 'New Viva' && firstUserMessage) {
        this.run(
          'UPDATE chats SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?',
          [makeChatTitle(firstUserMessage), now, chatId, userId],
        )
      } else {
        this.run('UPDATE chats SET updated_at = ? WHERE id = ? AND user_id = ?', [now, chatId, userId])
      }
    })
  }

  savePractice(
    userId: string,
    chatId: string,
    record: PracticeRecord,
    concepts: PracticeConcept[] = [],
  ): void {
    const chat = this.rows<{ id: string }>(
      'SELECT id FROM chats WHERE id = ? AND user_id = ?',
      [chatId, userId],
    )[0]
    if (!chat) throw new StoreError('Chat not found.', 404)
    this.transaction(() => {
      this.run(
        `INSERT OR IGNORE INTO practice_sessions
         (id, user_id, chat_id, subject, topic, vocal_confidence, accuracy,
          viva_clarity, language, xp, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          record.id,
          userId,
          chatId,
          record.subject.slice(0, 100),
          record.topic.slice(0, 500),
          record.scores.vocalConfidence,
          record.scores.accuracy,
          record.scores.vivaClarity,
          record.scores.language,
          record.xp,
          record.createdAt,
        ],
      )
      // Only the first save of a practice counts towards mastery; retries of the same request are ignored.
      if (this.database.getRowsModified() > 0) this.recordConcepts(userId, chatId, concepts, record.createdAt)
      this.run('UPDATE chats SET updated_at = ? WHERE id = ?', [record.createdAt, chatId])
    })
  }

  private recordConcepts(userId: string, chatId: string, concepts: PracticeConcept[], now: string): void {
    const viva = this.chat(userId, chatId)?.chat.viva
    if (!viva || viva.practiceType === 'speaking' || !viva.topic.trim()) return
    const topic = viva.topic.trim().slice(0, 200)
    const assignmentId = viva.assignmentCode
      ? this.rows<{ id: string }>('SELECT id FROM assignments WHERE code = ?', [viva.assignmentCode])[0]?.id
      : undefined
    for (const concept of concepts) {
      const key = conceptKey(concept.label)
      const existing = this.rows<{ strength: number }>(
        'SELECT strength FROM concept_mastery WHERE user_id = ? AND topic_key = ? AND concept_key = ?',
        [userId, conceptKey(topic), key],
      )[0]
      const strength = concept.status === 'defended' ? (existing?.strength ?? 0) + 1 : 0
      const days = REVIEW_INTERVAL_DAYS[Math.min(strength, REVIEW_INTERVAL_DAYS.length - 1)]
      const dueAt = new Date(Date.parse(now) + days * DAY_MS).toISOString()
      this.run(
        `INSERT INTO concept_mastery
         (user_id, topic_key, concept_key, topic, label, strength, due_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (user_id, topic_key, concept_key) DO UPDATE SET
           label = excluded.label, strength = excluded.strength,
           due_at = excluded.due_at, updated_at = excluded.updated_at`,
        [userId, conceptKey(topic), key, topic, concept.label.trim(), strength, dueAt, now],
      )
      if (assignmentId) {
        this.run(
          `INSERT INTO assignment_results (assignment_id, user_id, concept_key, status, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (assignment_id, user_id, concept_key) DO UPDATE SET
             status = excluded.status, updated_at = excluded.updated_at`,
          [assignmentId, userId, key, concept.status, now],
        )
      }
    }
  }

  dueConcepts(userId: string): DueConcept[] {
    return this.rows<{ topic: string; label: string; strength: number; due_at: string }>(
      `SELECT topic, label, strength, due_at FROM concept_mastery
       WHERE user_id = ? AND due_at <= ? ORDER BY due_at LIMIT 40`,
      [userId, new Date().toISOString()],
    ).map((row) => ({ topic: row.topic, label: row.label, strength: row.strength, dueAt: row.due_at }))
  }

  createAssignment(
    teacherId: string,
    input: { topic: string; subject: string; classGrade: number | null; concepts: string[] },
  ): Assignment {
    const topic = input.topic.trim()
    if (topic.length < 2 || topic.length > 200) {
      throw new StoreError('Assignment topic must be between 2 and 200 characters.', 400)
    }
    const labels = [...new Map(input.concepts
      .map((label) => label.trim())
      .filter((label) => label.length > 0 && label.length <= 80)
      .map((label) => [conceptKey(label), label] as const)).values()].slice(0, 8)
    const assignment: Assignment = {
      code: randomBytes(6).toString('base64url'),
      topic,
      subject: input.subject.trim().slice(0, 100),
      classGrade: input.classGrade,
      concepts: labels.length ? labels : createVivaConcepts(topic).map((concept) => concept.label),
      createdAt: new Date().toISOString(),
    }
    this.transaction(() => {
      this.run(
        `INSERT INTO assignments (id, code, teacher_id, topic, subject, class_grade, concepts_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          assignment.code,
          teacherId,
          assignment.topic,
          assignment.subject,
          assignment.classGrade,
          JSON.stringify(assignment.concepts),
          assignment.createdAt,
        ],
      )
    })
    return assignment
  }

  private assignmentRows(where: string, params: SqlValue[]): Array<{ id: string; assignment: Assignment }> {
    return this.rows<{
      id: string
      code: string
      topic: string
      subject: string
      class_grade: number | null
      concepts_json: string
      created_at: string
    }>(
      `SELECT id, code, topic, subject, class_grade, concepts_json, created_at
       FROM assignments WHERE ${where} ORDER BY created_at DESC`,
      params,
    ).map((row) => ({
      id: row.id,
      assignment: {
        code: row.code,
        topic: row.topic,
        subject: row.subject,
        classGrade: row.class_grade,
        concepts: JSON.parse(row.concepts_json) as string[],
        createdAt: row.created_at,
      },
    }))
  }

  assignment(code: string): Assignment | null {
    return this.assignmentRows('code = ?', [code])[0]?.assignment ?? null
  }

  listAssignments(teacherId: string): Assignment[] {
    return this.assignmentRows('teacher_id = ?', [teacherId]).map((row) => row.assignment)
  }

  // Every student sees every assignment, marked completed once they have a recorded result for it.
  studentAssignments(userId: string): Array<Assignment & { completed: boolean }> {
    const completed = new Set(this.rows<{ assignment_id: string }>(
      'SELECT DISTINCT assignment_id FROM assignment_results WHERE user_id = ?',
      [userId],
    ).map((row) => row.assignment_id))
    return this.assignmentRows('1 = 1', [])
      .map((row) => ({ ...row.assignment, completed: completed.has(row.id) }))
  }

  assignmentHeatmap(teacherId: string, code: string): AssignmentHeatmap {
    const row = this.assignmentRows('code = ? AND teacher_id = ?', [code, teacherId])[0]
    if (!row) throw new StoreError('Assignment not found.', 404)
    const students = new Map<string, Record<string, 'probing' | 'defended'>>()
    for (const result of this.rows<{ email: string; concept_key: string; status: 'probing' | 'defended' }>(
      `SELECT users.email, assignment_results.concept_key, assignment_results.status
       FROM assignment_results JOIN users ON users.id = assignment_results.user_id
       WHERE assignment_results.assignment_id = ? ORDER BY users.email`,
      [row.id],
    )) {
      const cells = students.get(result.email) ?? {}
      cells[result.concept_key] = result.status
      students.set(result.email, cells)
    }
    return {
      assignment: row.assignment,
      students: [...students].map(([email, cells]) => ({ email, cells })),
    }
  }

  progress(userId: string, chatId?: string): { totalXp: number; sessions: PracticeRecord[] } {
    if (chatId && !this.rows(
      'SELECT id FROM chats WHERE id = ? AND user_id = ?',
      [chatId, userId],
    ).length) {
      throw new StoreError('Chat not found.', 404)
    }
    const chatFilter = chatId ? ' AND chat_id = ?' : ''
    const params: SqlValue[] = chatId ? [userId, chatId] : [userId]
    const total = this.rows<{ total_xp: number | null }>(
      `SELECT SUM(xp) AS total_xp FROM practice_sessions WHERE user_id = ?${chatFilter}`,
      params,
    )[0]
    const sessions = this.rows<{
      id: string
      subject: string
      topic: string
      xp: number
      vocal_confidence: number | null
      accuracy: number | null
      viva_clarity: number | null
      language: number | null
      created_at: string
    }>(
      `SELECT id, subject, topic, xp, vocal_confidence, accuracy,
              viva_clarity, language, created_at
       FROM practice_sessions WHERE user_id = ?${chatFilter} ORDER BY created_at DESC LIMIT 100`,
      params,
    ).map((row) => ({
      id: row.id,
      subject: row.subject,
      topic: row.topic,
      xp: row.xp,
      scores: {
        vocalConfidence: row.vocal_confidence,
        accuracy: row.accuracy,
        vivaClarity: row.viva_clarity,
        language: row.language,
      },
      createdAt: row.created_at,
    }))
    return { totalXp: total.total_xp ?? 0, sessions }
  }
}
