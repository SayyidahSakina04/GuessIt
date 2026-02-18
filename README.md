# GuessIt

A real-time multiplayer drawing and guessing game — like Skribbl.io, but self-hosted.

Players take turns drawing a word while others race to guess it. Points are awarded based on how quickly you guess and how many people guess your drawing.

## Features

- Real-time drawing canvas with pen, eraser, fill tool, and undo
- Live chat with automatic guess validation (correct, close, wrong)
- Room system with join codes and shareable links
- Quick Play to auto-join an available room
- Host controls: kick players, change settings, start game
- Auto host migration on disconnect
- Reconnection support with 15s grace period
- Responsive layout (desktop and mobile)

## Tech Stack

| Layer    | Technology                          |
|----------|-------------------------------------|
| Backend  | Python, FastAPI, WebSockets         |
| Frontend | React 19, TypeScript, Vite, Zustand |
| Styling  | Tailwind CSS v4                     |
| State    | In-memory (no database)             |

## Getting Started

### Prerequisites

- Python 3.11+
- Node.js 18+

### Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API runs on `http://localhost:8000`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The dev server runs on `http://localhost:5173` and proxies API/WebSocket requests to the backend.

### Play

1. Open `http://localhost:5173`
2. Enter a username
3. Create a room or Quick Play
4. Share the room code with friends
5. Start drawing!

## Game Flow

1. **Lobby** — Players join, host configures settings (rounds, draw time, max players)
2. **Word Picking** — Drawer chooses from 3 random words
3. **Drawing** — Drawer sketches while others type guesses in chat
4. **Turn Results** — Word revealed, points awarded
5. **Game Results** — Final rankings after all rounds

## Project Structure

```
GuessIt/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI app + REST routes
│   │   ├── ws_handler.py    # WebSocket lifecycle
│   │   ├── ws_events.py     # Event handlers (draw, guess, etc.)
│   │   ├── game_logic.py    # State machine + scoring
│   │   ├── timer.py         # Async turn/pick/result timers
│   │   ├── word_bank.py     # Word selection from bank
│   │   ├── store.py         # In-memory game store
│   │   ├── models.py        # Pydantic request/response models
│   │   └── utils.py         # Helpers (IDs, sanitization, etc.)
│   └── data/
│       └── words.json       # Word bank by category + difficulty
├── frontend/
│   ├── src/
│   │   ├── pages/           # Home, Lobby, Game
│   │   ├── components/      # Canvas, Chat, Toolbar, Timer, etc.
│   │   ├── hooks/           # useWebSocket
│   │   ├── store/           # Zustand game store
│   │   ├── utils/           # API helpers, canvas utils
│   │   └── types/           # TypeScript interfaces
│   └── vite.config.ts       # Dev proxy config
└── idea.md                  # Original spec
```
