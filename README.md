# AetherStream - Resilient Large File Upload System

A production-grade chunked file upload system supporting large files (1GB+) with real-time progress tracking, automatic retries, and resume capabilities.

## ✨ Features

### Upload Capabilities
- 📦 **Chunked Uploads** - 5MB chunks for reliable large file transfers
- ⏸️ **Pause & Resume** - Pause uploads and resume anytime
- 🔄 **Auto Resume** - Resume after page refresh by re-selecting the same file
- 🔁 **Automatic Retry** - Failed chunks retry with exponential backoff
- 🛡️ **Idempotent Operations** - Safe to retry, no duplicate data

### Real-time Feedback
- 📊 **Live Progress Bar** - Dynamic progress updates
- ⚡ **Speed Metrics** - Real-time upload speed (MB/s)
- ⏱️ **ETA Calculation** - Estimated time remaining
- 🧱 **Chunk Visualization** - See individual chunk status

### File Management
- 📁 **Uploaded Files Dashboard** - View all uploaded files
- 🔄 **Auto-refresh** - Dashboard updates every 10 seconds
- 🗑️ **Live Sync** - Files deleted from server disappear from UI

### Backend Features
- 🔐 **SHA-256 Hash** - File integrity verification
- 📂 **ZIP Content Peek** - Preview ZIP file contents
- 💾 **SQLite Database** - Zero configuration required

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** (v18+ recommended)

### 1. Start Backend

```bash
cd backend
npm install
npm run dev
```

Expected output:
```
✅ SQLite database initialized
✅ System recovery check complete.
🚀 Server running on http://localhost:4000
```

### 2. Start Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend available at: **http://localhost:3001**

---

## 🛠️ Tech Stack

| Component | Technology |
|-----------|------------|
| Frontend | React + Vite |
| Backend | Node.js + Express |
| Database | SQLite (file-based) |
| Styling | CSS with animations |

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/upload/init` | Initialize upload session |
| `POST` | `/upload/chunk` | Upload a file chunk |
| `GET` | `/upload/status/:id` | Get upload status |
| `POST` | `/upload/finalize` | Trigger finalization |
| `GET` | `/upload/files` | List all uploaded files |
| `GET` | `/health` | Health check |

---

## 📁 Project Structure

```
webdev/
├── backend/
│   ├── src/
│   │   ├── app.js              # Express server
│   │   ├── controllers/        # Route handlers
│   │   ├── db/                 # SQLite database
│   │   ├── repositories/       # Data access layer
│   │   ├── routes/             # API routes
│   │   └── services/           # Business logic
│   ├── uploads/                # Uploaded files
│   └── db/                     # Database file
├── frontend/
│   └── src/
│       ├── App.jsx             # Root component
│       ├── Uploader.jsx        # Main upload UI
│       ├── useUpload.js        # Upload logic hook
│       ├── api.js              # API client
│       └── index.css           # Styles
└── README.md
```

---

## ⚙️ Environment Variables

Create `.env` in `backend/` (optional):

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `4000` | Backend server port |
| `UPLOAD_DIR` | `uploads` | Upload directory |

---

## 🔧 How It Works

1. **Initialize** - Frontend requests upload session from backend
2. **Chunk** - File is split into 5MB chunks
3. **Upload** - Chunks uploaded in parallel (3 concurrent)
4. **Retry** - Failed chunks retry with exponential backoff
5. **Resume** - Progress saved to localStorage for resume
6. **Finalize** - SHA-256 hash computed, ZIP contents peeked

---

## 🐛 Troubleshooting

### Upload stuck at 0%
- Clear browser localStorage
- Restart both frontend and backend

### Resume not working
- Re-select the **exact same file** (name + size must match)
- Check localStorage is not blocked

### Backend errors
- Check terminal for error logs
- Verify port 4000 is available
- Delete `db/upload.db` to reset database

---

## 📝 License

MIT
