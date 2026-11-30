import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import initSqlJs, { type Database, type SqlValue } from 'sql.js'
import { isVivaState, type VivaState } from '../src/viva'

export interface User {
  id: string
  email: string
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
    `)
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

  register(emailInput: string, password: string): AccountSession {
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

    const user = { id: randomUUID(), email }
    const salt = randomBytes(16).toString('hex')
    this.transaction(() => {
      this.run(
        'INSERT INTO users (id, email, password_salt, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
        [user.id, email, salt, hashPassword(password, salt), new Date().toISOString()],
      )
    })
    const token = this.addSession(user.id)
    this.persist()
    return { user, token }
  }

  login(emailInput: string, password: string): AccountSession {
    const email = emailInput.trim().toLocaleLowerCase()
    const user = this.rows<StoredUser>(
      'SELECT id, email, password_salt, password_hash FROM users WHERE email = ?',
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
    return { user: { id: user.id, email: user.email }, token }
  }

  userForToken(token: string | null): User | null {
    if (!token) return null
    const user = this.rows<User & { expires_at: string }>(
      `SELECT users.id, users.email, sessions.expires_at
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
    return { id: user.id, email: user.email }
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
      this.run('UPDATE chats SET updated_at = ? WHERE id = ?', [record.createdAt, chatId])
    })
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
