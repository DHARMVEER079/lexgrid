# LexGrid - Multiplayer Word Strategy Game

LexGrid is a real-time multiplayer word strategy web game where players take turns placing letters on a shared grid to form English words and compete for the highest score.

Built with a **NestJS** + **Socket.IO** + **Prisma (SQLite)** backend and a **Next.js (App Router)** + **Tailwind CSS** + **Framer Motion** frontend.

---

## Key Features

1. **Custom Room Creation & Public Arenas Directory**:
   - Compulsory **Room Name** when creating a room, plus **Public / Private** lobby modes.
   - **Join Match** displays an alphabetically ordered **Public Arenas Directory** with live search and one-click join.
   - Configurable **Grid Size** (presets or custom 6×6 up to 30×30), **Max Players** (2–20), and **Turn Timer** (5s–300s).
2. **Real-Time Multiplayer Synchronization**:
   - Socket.IO binds grid placements, turn order, timers, pause/resume, leave handling, and standings across all connected players.
3. **Word Engine & Scoring Rules**:
   - **Trie-based Offline Dictionary** (~80,000 words) for fast word lookup and definitions.
   - **Left-to-Right & Top-to-Bottom Only**: Scans horizontal (`→`), vertical (`↓`), and forward diagonals (`↘`, `↗`) — reverse/right-to-left words are ignored.
   - **Single Largest Word Rule**: Each turn awards points for at most **one** largest valid new word formed on that move (1 point per letter).
   - **Duplicate & Plural/Stem Filtering**: Uses a Porter Stemmer so already-scored words and simple inflections/plurals (`-s`, `-es`, `-ed`, `-ing`, etc.) do not award duplicate points.
4. **Sidebar Word Log & Score Verification**:
   - Non-blocking toast notifications and a **Words** sidebar tab showing discovered words and definitions.
   - Expandable per-player word breakdown in **Standings** so players can verify every word and point earned.
5. **Session Recovery & Private Approvals**:
   - Refreshing the browser preserves session state, grid, scores, and turns.
   - Private rooms notify the host to approve/reject join requests in real time.

---

## Directory Structure

```
lexgrid/
├── backend/                  # NestJS TypeScript Backend Server
│   ├── src/
│   │   ├── auth/             # Guest registration & session recovery
│   │   ├── room/             # Room creation, public directory & join APIs
│   │   ├── game/             # Socket.IO gateway & turn/move service
│   │   │   └── game-engine/  # Trie, Stemmer, WordScanner, Scorer
│   │   ├── prisma/           # Prisma client provider
│   │   └── main.ts           # Server bootstrapper
│   ├── prisma/               # Prisma schema (SQLite)
│   └── Dockerfile
├── frontend/                 # Next.js React TypeScript Frontend
│   ├── src/
│   │   ├── app/              # App Router pages & global styles
│   │   ├── components/       # GameBoard, Scoreboard, LobbyView, RoomCreateCard, StatsView
│   │   └── hooks/            # useGameSocket Socket.IO client hook
│   └── Dockerfile
├── dictionary/               # Offline English dictionary JSON
│   └── dictionary.json
├── docker-compose.yml        # Containerized multi-service configuration
└── README.md
```

---

## Prerequisites

- [Node.js](https://nodejs.org/) v20+

---

## Local Setup

### 1. Backend Setup
Create `backend/.env`:
```env
PORT=5000
DATABASE_URL="file:./dev.db"
```

Install dependencies, push Prisma schema, and start the backend:
```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npm run start
```

### 2. Frontend Setup
Create `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_WS_URL=http://localhost:5000
```

Install dependencies and start the frontend:
```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Running Unit Tests

Run the Jest test suite for the Trie, Porter Stemmer, Scorer, and WordScanner rules:

```bash
cd backend
npm test
```
