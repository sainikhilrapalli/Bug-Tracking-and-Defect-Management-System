# BugSense AI — Intelligent Bug Tracking & Automated Bug Reporting System

> **Project Title:** AI-Powered Intelligent Bug Tracking and Automated Bug Reporting System Using NLP, Deep Learning and Knowledge Management.

This full-stack SaaS application integrates:
1. **Core Bug Tracking Workflow** (*Bug Tracking System – 2024*): Structured defect submission, lifecycle state machine, developer assignments, comments, attachments, and audit trails.
2. **Software Quality Evolution & Analytics** (*The Evolution of Bug Tracking Systems: A Review of Advancements in Software Quality – 2025*): Role-based dashboards, resolution time tracking, project-level quality metrics, and CSV reporting.
3. **AI & Knowledge Systems Automation** (*Integrating AI and Knowledge Systems to Automate Bug Reporting in Software Testing – 2026*): NLP text preprocessing, TF-IDF + Cosine Similarity duplicate detection, ML/DL classification & severity prediction (including PyTorch **Bi-LSTM with Attention**, CNN, LSTM, GRU architectures), developer recommendation, and a searchable Knowledge Base.

---

## Project Structure

```text
bug management/
├── backend/
│   ├── alembic/                  # Database migrations
│   ├── app/
│   │   ├── core/                 # Config, SQLAlchemy DB session, JWT & bcrypt security
│   │   ├── models/               # 12 PostgreSQL SQLAlchemy models
│   │   ├── routers/              # FastAPI REST endpoints (auth, users, projects, bugs, ai, knowledge, analytics, notifications, settings)
│   │   ├── schemas/              # Pydantic v2 request/response schemas
│   │   ├── services/             # AI/NLP pipeline, notifications, seed data, lifecycle helpers
│   │   └── main.py               # FastAPI entrypoint
│   ├── tests/                    # Automated Pytest integration tests
│   ├── alembic.ini
│   ├── requirements.txt
│   └── .env.example
├── database/
│   ├── schema.sql                # Complete PostgreSQL DDL
│   ├── seed.sql                  # SQL seed settings
│   └── BACKUP_AND_SETUP.md       # PostgreSQL setup & pg_dump backup guide
├── frontend/
│   ├── src/
│   │   ├── api/                  # Axios JWT client
│   │   ├── components/           # SaaS Layout, Sidebar, TopNavbar, Badges, BugDetailModal
│   │   ├── context/              # AuthContext, ThemeContext (Light/Dark), ToastContext
│   │   └── pages/                # All 12 application pages
│   ├── package.json
│   └── .env.example
├── docker-compose.yml            # Full PostgreSQL + FastAPI + React stack
└── README.md
```

---

## Prerequisites

- **PostgreSQL 15+** (or Docker)
- **Python 3.11+**
- **Node.js 18+ & npm**

---

## Local Setup Instructions

### Option A: Run with Docker Compose (Recommended)
```bash
docker compose up --build
```
- Frontend: `http://localhost:5173`
- Backend API & Swagger Docs: `http://localhost:8000/docs`
- PostgreSQL: `localhost:5432` (`bug_tracker_db`)

### Option B: Run Manually on Windows / Linux / macOS

#### 1. PostgreSQL Database Setup
```bash
psql -U postgres -c "CREATE DATABASE bug_tracker_db;"
psql -U postgres -d bug_tracker_db -f database/schema.sql
```
See [database/BACKUP_AND_SETUP.md](database/BACKUP_AND_SETUP.md) for `pg_dump` / `pg_restore` backup guidance.

#### 2. Backend (FastAPI + Alembic + AI Pipeline)
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# Linux/macOS:
# source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # Update DATABASE_URL & JWT_SECRET_KEY
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```
- FastAPI automatically seeds realistic demonstration accounts, projects, bugs, history, and knowledge articles on first startup when `AUTO_SEED=true` and `users` is empty.
- Interactive OpenAPI documentation is available at `http://localhost:8000/docs`.

#### 3. Frontend (React + Vite + Tailwind CSS + Recharts)
```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```
Open `http://localhost:5173`.

---

## Demonstration Accounts (Seed Data)

All demonstration accounts use password: **`Demo@123`**

| Role | Email | Capabilities |
| :--- | :--- | :--- |
| **Admin** | `admin@bugsense.ai` | Full user management, system settings, projects, bugs, analytics |
| **Project Manager** | `pm@bugsense.ai` | Project creation, team assignment, triage, workload & analytics |
| **Developer** | `elena.dev@bugsense.ai` | Assigned bugs, status transitions, comments, resolution notes, KB |
| **Tester** | `tester@bugsense.ai` | Bug submission, screenshot uploads, duplicate warnings, status tracking |

---

## AI & Deep Learning Transparency Note

- **Duplicate Detection:** Uses real Scikit-learn `TfidfVectorizer` + `cosine_similarity` against live PostgreSQL bug records.
- **Classification & Severity Prediction:** When 12+ multi-class bugs exist in the database, runs Scikit-learn TF-IDF + LogisticRegression; below that threshold, falls back to an explicit NLP keyword-signal baseline.
- **Deep Learning Architectures (`backend/app/services/ai_pipeline.py`):** Includes PyTorch implementations of **Bi-LSTM with Attention**, **Text-CNN**, **LSTM**, and **GRU**, plus live holdout evaluation (`Accuracy`, `Precision`, `Recall`, `F1-score`, `Confusion Matrix`) via `GET /api/ai/evaluate`.
- **No Fabricated Metrics:** All UI predictions and evaluation numbers come directly from the backend algorithms run on the database records, with clear notices distinguishing demonstration/baseline outputs from external research datasets.

---

## Running Backend Tests

```bash
cd backend
pytest -v
```
