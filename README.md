# SpeakLab

SpeakLab is a voice-first practice space for viva preparation, everyday speaking drills, and building confidence. Choose an oral exam or a relaxed speaking practice, set a goal, and track your progress and XP across sessions.

## Run locally

Use Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
```

Or start the app with Docker Compose:

```sh
docker compose up --build
```

Open [http://localhost:5173](http://localhost:5173) and create an account. Accounts are local to this app instance; there is no email verification or password recovery yet.

## Configure Gemini Live

Copy `.env.example` to `.env`, add a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey), then restart the app:

```env
GEMINI_API_KEY=your-key
GEMINI_LIVE_MODEL=gemini-3.8-live
```

Use `GEMINI_LIVE_MODEL` to select a Live API model enabled for your AI Studio account. Docker Compose reads these variables and the optional Qdrant values from the `.env` file beside `docker-compose.yml`.

## Viva and speaking practice

- Choose **+ New Viva** for a topic/chapter-based oral exam or **+ Speaking Practice** for everyday conversation, English/Hindi practice, presentations, interviews, or another speaking goal. Leave the goal blank and say it after the microphone opens, or enter it first.
- Practise for as long as you like by default, with no question-count limit. Optionally set a custom time limit in minutes; SpeakLab warns before it expires, then ends the session and prepares a scorecard.
- The sidebar tracks each session's type, topic, source or speaking goal, concept progress (for vivas), status, and XP. Selecting an in-progress session restores its state. A separate total displays account-wide XP.
- The examiner evaluates conceptual reasoning before responding, tracks concepts as unprobed, probing, or defended, and ignores stutters, filler words, repetitions, and Hindi-English code-switching when judging technical logic. The microphone activity detector allows a four-second pause before ending a turn; **Need 5s to Think** is also available in the room.
- Topic lookup checks the configured NCERT Class 6–12 question bank first. Relevant passages are used to ground the examiner and show an NCERT class badge; if no relevant passage is found, the examiner switches to general knowledge instead of refusing. With no Qdrant configuration, practice is open-domain.
- Ending a session produces a SpeakLab scorecard with session XP, account XP, and speaking feedback. Viva scorecards also include concept mastery and a best turn / weak point summary when the model provides them. **Drill weak concepts** resumes the same viva; its session XP is added to that viva's total.
- Add up to five PDF, DOCX, or TXT files (10 MB each, 20 MB combined). Files are extracted in the browser, and only relevant passages are sent to Gemini when requested. Uploaded files and extracted text are cleared when the practice ends and are not retained by the app.
- Your account uses a local SQLite database. It stores a scrypt password hash, session tokens as hashes, messages, viva state, completed-session ratings, and XP. The existing XP formula is unchanged: 20 XP for finishing plus 2 XP per rated score point.
- Conversation transcripts and scores are saved locally. Live audio is sent to Google Gemini for the conversation and is not saved by SpeakLab. Review Google’s terms and data settings before sharing sensitive material.

Set the database location with `SPEAKLAB_DB_PATH` (default: `data/speaklab.sqlite`). In Docker Compose, the `speaklab-data` named volume preserves the database when the container is recreated. Back up this database file/volume if you need to preserve local accounts and progress.

## Optional Qdrant question bank

To search a Qdrant Cloud collection during practice, add its server-side connection values to `.env`:

```env
QDRANT_URL=https://your-cluster-url
QDRANT_API_KEY=your-qdrant-api-key
QDRANT_COLLECTION=ncert_questions_all_v1
```

The local Vite server embeds each short search query with `Xenova/all-MiniLM-L6-v2` and sends the vector to Qdrant. The model weights are downloaded to the server's Hugging Face cache on first search. The Qdrant key is only used on the server and is never sent to the browser. The first search may take longer while the model downloads and initializes. Viva grounding applies a provisional relevance threshold to retrieved passages; tune it against your configured collection before relying on it for high-stakes assessment.

The contents of the collection determine which subjects can be retrieved; this integration does not make the starter packs a general curriculum. Retrieved passages are references for the examiner and are not printed in the conversation. Community-curated answers should not be treated as independently verified or official.

## Practice and scoring

Allow microphone access when starting a live practice. Speak naturally, ask for a hint, or request a repeat. To end, say “I’m done for today,” “I want to end the session for today,” “I just want to end the session here,” “goodbye,” or “that’s it for today,” or use the finish button to request a debrief. Casual phrases such as “okay,” “okay bro,” “thanks,” and “got it” should not end a session.

The debrief includes conservative 1–10 coaching estimates for vocal delivery, answer accuracy, viva clarity, and language, or “not enough evidence” when a category lacks sufficient evidence. Vocal delivery reflects audible presentation, not internal confidence; accent and dialect are not scoring criteria. These estimates are not grades or a diagnosis. If Gemini omits the required scorecard, the app does not invent scores.

## Local-development scope

The authenticated API and SQLite store run as Vite middleware for local development. This is a prototype, not a production deployment: before hosting it for other people, move the API to a protected production server, configure secure cookies and HTTPS, choose a managed/persistent database, and establish appropriate privacy, retention, account-recovery, and deletion policies. Never expose the Gemini or Qdrant API keys in browser code.
