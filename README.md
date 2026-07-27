# AIVOA Co-Pilot — AI-Powered Customer Complaint Management System

Pharmaceutical (API/FDF) Customer Complaint Management module, built for the
AIVOA Round 1 assessment (AI Product Engineer track).

**Stack:** React + Redux Toolkit (frontend) · FastAPI (backend) · LangGraph
(AI agent workflow) · Groq (`openai/gpt-oss-20b`) · PostgreSQL (via
SQLAlchemy) · Google Inter font.

---

## 1. The interaction model (per the demo video)

**The Log Customer Complaint form (left panel) is read-only.** It is only
ever filled or updated by the **AIVOA Co-Pilot** (right panel), via three
tools that all funnel through the same backend workflow:

1. **Log Complaint tool** — type a fresh, ChatGPT-style prompt describing a
   complaint, e.g. *"Apollo Pharmacy reported discolored capsules in
   Amoxicillin capsules 500mg."* The assistant extracts every field it can
   (product name, strength, batch number, dates, etc.) and populates the form,
   plus produces the **AI Co-Pilot Risk Assessment** (severity, priority,
   recommended next action, reasoning).

2. **Edit Complaint tool** — send a short natural-language correction, e.g.
   *"sorry, the batch number is BMX24602 and the affected quantity is 48
   capsules."* The assistant updates only the fields mentioned and preserves
   everything else already on the form, then re-runs the risk assessment
   against the updated picture.

3. **Document Extraction tool** — drag/drop or browse a PDF/DOCX/TXT/EML
   complaint document. Same workflow, with the document's text standing in
   for the chat message. You can still send follow-up edit messages
   afterward, exactly like tool #2.

All three call `POST /api/ai/assistant-message` (or `/api/ai/extract-file`
for the upload case), which always sends the **current form state** to the
backend. The backend returns only a **patch** — the fields the new
message actually mentions — merges it onto the current form, and re-runs the
reasoning nodes against the merged result. That's what makes edits additive
instead of destructive.

## 2. Project layout

```
backend/
  app/
    main.py                FastAPI app, CORS, router registration
    database.py              SQLAlchemy engine/session (Postgres)
    models.py                 Complaint ORM model (form fields + AI risk fields)
    schemas.py                  Pydantic request/response schemas
    routers/
      complaints.py            CRUD: GET/POST/PUT/DELETE /api/complaints
      ai.py                      POST /api/ai/assistant-message, /extract-file
    agent/
      graph.py                   LangGraph StateGraph — the Co-Pilot workflow
      groq_client.py                Thin Groq chat-completions wrapper
      file_parser.py                  PDF/DOCX/TXT/EML → plain text
frontend/
  src/
    store/
      store.js                   Redux store
      complaintSlice.js            Form + risk-assessment state, async thunks
    components/
      ComplaintForm.jsx          Left panel — READ-ONLY, AI-populated only
      AIAssistantPanel.jsx         Right panel — chat box + upload + insights
    api/client.js                 Axios instance (proxied to backend in dev)
docker-compose.yml              Postgres + backend containers
sample_edit_commands.txt         Exact-style prompts from the demo video
```

## 3. The LangGraph workflow (`agent/graph.py`)

```
(current_form, message) ──▶ extract_patch ──▶ merge
      ──▶ completeness_check ──▶ risk_assessment ──▶ duplicate_detection
      ──▶ root_cause_suggestion ──▶ summarize ──▶ END
```

- **extract_patch** — Groq `openai/gpt-oss-20b`. Given the current form + new
  message, returns ONLY the fields the message adds/changes (a patch), which
  is merged onto the current form. This single mechanism covers Log, Edit,
  and Document Extraction.
- **completeness_check** — flags missing mandatory fields (bonus feature).
- **risk_assessment** — Groq `openai/gpt-oss-20b`. Produces severity,
  priority, a recommended next action (e.g. "Route to QA investigation and
  issue replacement"), and short reasoning — this is the AI Co-Pilot Risk
  Assessment section from the demo video.
- **duplicate_detection** — flags existing complaints with the same
  product + batch number (bonus feature).
- **root_cause_suggestion** — CAPA-style root cause hypotheses (bonus feature).
- **summarize** — 2-3 sentence exec summary + a short conversational reply
  shown in the chat (bonus feature).

## 4. Running it locally

### Backend + Postgres (Docker)

```bash
cd aivoa-complaint-system
cp backend/.env.example backend/.env
# edit backend/.env and set GROQ_API_KEY=<your key from console.groq.com>
docker compose up --build
```

Postgres runs on `5432`, FastAPI on `http://localhost:8000` (docs at
`http://localhost:8000/docs`). Tables are created automatically on startup.

### Backend without Docker

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in GROQ_API_KEY and DATABASE_URL (needs a running Postgres)
uvicorn app.main:app --reload
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Visit `http://localhost:5173`. Vite proxies `/api/*` to `http://localhost:8000`.

### Try it (matches the demo video exactly)

1. Type: `Apollo Pharmacy reported discolored capsules in Amoxicillin capsules 500mg.`
   → form populates, risk assessment appears.
2. Type: `sorry, the batch number is BMX24602 and the affected quantity is 48 capsules.`
   → only batch number + quantity change; everything else stays.
3. Upload a sample complaint PDF/email (see `sample_edit_commands.txt` for
   more prompt ideas, or write your own realistic complaint document) → form
   populates from the document; you can still send a follow-up edit message
   afterward.

## 5. Notes on the mandatory stack

- **Frontend:** React 18 + Redux Toolkit — `complaintSlice.js` is the single
  source of truth for the form, the AI Co-Pilot risk assessment, and the
  chat history. The form component never dispatches a manual field edit;
  only the async thunks (`sendAssistantMessage`, `extractFromFile`) do.
- **Backend:** FastAPI, typed Pydantic schemas.
- **AI Agent Framework:** LangGraph `StateGraph`, 6 nodes (see above) —
  chosen so each concern (patch-extraction, completeness, risk, duplicates,
  root cause, summary) is a separately testable node, mapping directly onto
  the bonus feature list in the brief.
- **LLMs:** Groq `openai/gpt-oss-20b` for patch extraction, risk assessment,
  root-cause suggestions, and summaries.
- **Database:** PostgreSQL via SQLAlchemy ORM — `Complaint` model stores both
  the form fields and the AI-derived risk assessment fields.
- **Font:** Google Inter, loaded in `index.html`.
- **OCR/parsing:** intentionally simple (`pypdf` / `python-docx` / plain
  decode) — the brief explicitly says production-grade parsing isn't required.

## 6. Talking points for the demo video

1. Send a Log Complaint message → show the request hitting
   `/api/ai/assistant-message` with `current_form: {}`.
2. Open `agent/graph.py` → walk through the 6-node graph, and specifically
   explain the patch-and-merge design: why one mechanism handles both fresh
   logging and edits, and why that matches the "don't fill the form
   manually" requirement.
3. Send an Edit Complaint message → show the SAME endpoint being called,
   but now with a populated `current_form` in the request, and show only the
   mentioned fields changing in the response/UI.
4. Upload a sample document → show `/api/ai/extract-file`, `file_parser.py`,
   and the same merge logic running on the extracted text.
5. Walk through `complaintSlice.js`'s `handleFulfilled` reducer — how
   `merged_form` overwrites `state.form`, `risk_assessment` overwrites
   `state.riskAssessment`, and the reply gets appended to the chat.
6. Show the AI Co-Pilot Risk Assessment section, the bonus insight cards
   (completeness / duplicate / root cause / summary), and the read-only
   left-hand form.
7. Click **Save Complaint**, then open the **Saved Complaints** tab to show
   the row loaded back from Postgres.

## 7. What's intentionally minimal (given the deadline)

- Auth/roles and a full CAPA workflow beyond the suggestion field are out of
  scope — the brief focuses on the AI-assisted intake and QA triage flow.
- Duplicate detection is a heuristic (same product + batch number) rather
  than semantic/embedding-based, since production-grade behavior isn't required.
