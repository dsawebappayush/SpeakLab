# SpeakLab

SpeakLab is a voice-first practice space for viva preparation, everyday speaking drills, and building confidence. Choose an oral exam or a relaxed speaking practice, set a goal, and track your progress and XP across sessions.

## How to use SpeakLab

### Quick start (5 minutes)

1. Start the app (see [Run locally](#run-locally)) and open [http://localhost:5173](http://localhost:5173).
2. Click **Create account**, enter an email and a password (10+ characters), and choose **Student** or **Teacher** under **I am a**. The role is fixed for that account and can't be switched later (see [Student and teacher accounts](#student-and-teacher-accounts)).
3. As a student, click **+ New Viva**, type a topic (for example `Class 10 electricity`), and click **Start Viva**.
4. Allow microphone access and answer the examiner's questions out loud.
5. Say “I’m done for today” or click **Finish practice** to get your scorecard.

### Student and teacher accounts

Every account is either a **Student** or a **Teacher**, chosen once on the **Create account** screen.

| | Student account | Teacher account |
|---|---|---|
| What you see after signing in | Vivas, speaking practice, scorecards, XP, **Due for review** | Only the **Teacher dashboard** (create assignments, class heatmaps) |
| Can practise vivas | ✅ | ❌ |
| Can create assignments and see heatmaps | ❌ | ✅ |
| Can open a teacher's assignment link | ✅ | ❌ |

- There is no switch between the two. The server enforces it too: a student account can't call the teacher APIs, and a teacher account can't start a practice.
- Need both? Use two accounts with different emails (for example, a teacher who also wants to try a viva).
- Accounts created before roles were added are **Student** accounts.

### For students: practise, retry, and review

**Retry a question you got wrong**

1. After a viva ends, scroll down the scorecard to the **↻ Practice loop** card. It shows the question you found hardest and what you answered.
2. Click **Retry this exact question**. SpeakLab asks the same question again. Answer it once; the session ends on its own after the feedback.
3. The card now shows three boxes side by side:

   | Your previous answer | Your retry | Model answer |
   |---|---|---|
   | what you said first, with its turn score | what you said this time, with the score change (for example `+2`) | a short ideal answer |

   Turn scores: **0** Incorrect · **1** Hand-wavy · **2** Partial · **3** Solid.
4. Not happy yet? Click **Retry this exact question** again. Each retry is compared with your last attempt.

**Come back to weak concepts later**

- SpeakLab remembers every concept you worked on, across all sessions.
- A concept you struggled with comes back **the next day**. A concept you explained well comes back after **3, 7, 14, then 30 days**, so you don't forget it.
- When something is due, it appears in the left sidebar under **Due for review**. Click the topic to start a short viva on just those concepts.

**Do a viva your teacher assigned**

1. Sign in with your **Student** account. Every assignment a teacher has created appears in the left sidebar under **Assignments**. Ones you have finished are marked **✓ Done**.
2. Click an assignment. A new viva opens with the chapter and concepts already filled in.
   (Or open the link your teacher shared, which looks like `http://<host>/?assign=AbC12xYz`. It does the same thing. If you're signed in as a teacher, the link does nothing; sign out and use a student account.)
3. Click **Start Viva** and answer as usual. Your teacher sees your results when you finish.

### For teachers: assign a viva and see class results

1. Create an account and choose **Teacher** under **I am a** (or sign in to your existing teacher account). The **Teacher dashboard** opens straight away.
2. Fill in the form:
   - **Chapter or topic** (required), for example `Class 10 Electricity`
   - **Subject** and **NCERT class** (optional)
   - **Concepts to check**: one per line, up to 8, for example:
     ```text
     Ohm's law
     Resistance in series
     Resistance in parallel
     Heating effect of current
     ```
     Leave it blank to use a default set of five concepts.
3. Click **Create assignment link**. The assignment is live straight away: **every student account sees it under Assignments** in their sidebar, so you don't have to send anything.
   You can also click **Copy link** and send it (WhatsApp, email, LMS…). If copying isn't allowed in your browser, select the link in the box and press Ctrl/Cmd + C.
   The link uses the address you opened SpeakLab with. For students on other devices, open SpeakLab using an address they can reach (for example `http://192.168.1.20:5173`, with the app started using `npm run dev -- --host` or Docker Compose), not `localhost`.
4. Click the assignment name to open the **Class concept mastery** heatmap:
   - each **row** is a student (by account email), each **column** is a concept
   - 🟩 green = defended · 🟨 amber = needs work · ⬜ grey = not reached yet
   - the bottom **Class defended** row shows what percentage of students defended each concept, so you can see which concept to re-teach
5. Click the assignment name again any time to refresh the heatmap. Your assignments stay listed every time you sign in.

### FAQ

- **A student isn't in the heatmap.** Students appear only after they finish at least one session of that assignment (by saying they're done or clicking **Finish practice**) and answer at least one concept question.
- **What does a heatmap cell show?** The student's latest result for that concept.
- **Does a retry give XP?** Yes. A retry is a short session and earns XP with the usual formula.
- **Where is this data stored?** In the same local SQLite database as everything else. The new tables (`concept_mastery`, `assignments`, `assignment_results`) are created automatically when the app starts; you don't need to run a migration.
- **Who can be a teacher?** Anyone who chose **Teacher** when creating their account. Teachers see the email address of each student who completed their assignment.
- **I picked the wrong role.** Roles can't be changed. Create a new account with a different email and the right role.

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
