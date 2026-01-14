# AetherStream - Large File Upload System
## Project Documentation

---

## Table of Contents
1. [Project Overview](#project-overview)
2. [Key Features](#key-features)
3. [How to Use](#how-to-use)
4. [Technical Architecture](#technical-architecture)
5. [Chunked Upload Process](#chunked-upload-process)
6. [Screenshots](#screenshots)

---

## Project Overview

**AetherStream** is a production-grade file upload system designed to handle large files (1GB+) reliably using chunked uploads. The system provides real-time progress tracking, automatic retry mechanisms, and resume capabilities.

### Technology Stack
- **Frontend**: React + Vite
- **Backend**: Node.js + Express
- **Database**: SQLite (file-based, zero configuration)
- **Upload Method**: Chunked multipart upload (5MB chunks)

---

## Key Features

### 🚀 Upload Capabilities
- **Chunked Upload**: Files split into 5MB chunks for reliable transfer
- **Large File Support**: Successfully tested with 3GB+ files
- **Pause & Resume**: Pause uploads and resume at any time
- **Auto-Resume After Refresh**: Continue uploads after page refresh
- **Concurrent Upload**: 3 chunks uploaded in parallel for optimal speed

### 📊 Real-time Monitoring
- **Live Progress Bar**: Dynamic progress updates as chunks complete
- **Upload Speed**: Real-time speed calculation (MB/s)
- **ETA Display**: Accurate time remaining estimates
- **Chunk Visualization**: Visual grid showing status of each chunk

### 🔄 Reliability Features
- **Automatic Retry**: Failed chunks retry with exponential backoff
- **Idempotent Operations**: Safe to retry without duplicating data
- **Partial Failure Recovery**: Upload continues even if some chunks fail initially
- **Session Persistence**: Upload state saved to localStorage

### 📁 File Management
- **Live Files Dashboard**: See all uploaded files from the server
- **Auto-refresh**: Dashboard updates every 10 seconds
- **File Metadata**: Shows filename, size, and upload timestamp
- **Upload Next**: Quick button to start another upload

---

## How to Use

### Initial Setup

1. **Start the Backend Server**
   ```bash
   cd backend
   npm install
   npm run dev
   ```
   Backend runs on: `http://localhost:4000`

2. **Start the Frontend**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Frontend runs on: `http://localhost:3001`

### Uploading a File

1. **Select File**
   - Click the upload zone or drag and drop a file
   - Any file type supported (tested up to 3GB)

2. **Monitor Progress**
   - Watch the progress bar update in real-time
   - See upload speed and estimated time remaining
   - View individual chunk status in the grid

3. **Control Upload**
   - **Pause**: Click the Pause button to pause upload
   - **Resume**: Click Resume to continue
   - **Refresh**: Close browser and return - re-select file to resume

4. **After Upload Completes**
   - Success message appears
   - File appears in "Uploaded Files" dashboard
   - Click "Upload Next" to upload another file

### Resuming an Upload

If you refresh the page during upload:
1. You'll see a "Resume Upload" prompt
2. Click "Select File" and choose the **same file**
3. Upload continues from where it left off

---

## Technical Architecture

### System Flow

```
┌─────────────┐         ┌─────────────┐         ┌──────────────┐
│   Browser   │────────▶│   Frontend  │────────▶│   Backend    │
│             │         │  (React)    │         │  (Express)   │
└─────────────┘         └─────────────┘         └──────────────┘
                              │                        │
                              ▼                        ▼
                        ┌─────────────┐         ┌──────────────┐
                        │ localStorage│         │   SQLite     │
                        │  (Session)  │         │  (Metadata)  │
                        └─────────────┘         └──────────────┘
                                                      │
                                                      ▼
                                                ┌──────────────┐
                                                │  File System │
                                                │  (uploads/)  │
                                                └──────────────┘
```

### Component Architecture

**Frontend (`frontend/src/`)**
- `App.jsx` - Root component
- `Uploader.jsx` - Main upload UI with dashboard
- `useUpload.js` - Upload logic and state management
- `api.js` - API client for backend communication
- `index.css` - Styles with animations

**Backend (`backend/src/`)**
- `app.js` - Express server setup
- `controllers/uploadController.js` - Upload handlers
- `routes/upload.js` - API routes
- `repositories/` - Database access layer
- `services/` - File operations, hashing, ZIP peek

---

## Chunked Upload Process

### Overview
Files are split into 5MB chunks and uploaded individually. This enables:
- Reliable transfer of large files
- Ability to resume from any point
- Retry only failed chunks (not entire file)
- Parallel upload for better performance

### Upload Lifecycle

#### 1. Initialization Phase
```
User selects file
    ↓
Frontend splits file into 5MB chunks
    ↓
POST /upload/init
    ↓
Backend creates database record
    ↓
Returns uploadId and already uploaded chunks (if resuming)
```

#### 2. Upload Phase
```
For each chunk (3 in parallel):
    ↓
Create FormData with:
  - uploadId
  - chunkIndex
  - chunk blob
    ↓
POST /upload/chunk
    ↓
Backend writes chunk to disk
    ↓
Updates database: chunk status = RECEIVED
    ↓
Frontend updates progress bar
```

#### 3. Retry Mechanism
```
Chunk upload fails
    ↓
Wait (exponential backoff: 1s, 2s, 4s, 8s, 16s)
    ↓
Retry chunk upload
    ↓
Max 5 retries per chunk
    ↓
If still fails: Mark as FAILED
```

#### 4. Finalization Phase
```
All chunks received
    ↓
Backend automatically starts finalization
    ↓
Compute SHA-256 hash
    ↓
Peek ZIP contents (if ZIP file)
    ↓
Update database: status = COMPLETED
    ↓
Frontend shows success message
```

### Chunk States

| State | Color | Description |
|-------|-------|-------------|
| **PENDING** | Light Gray | Chunk not yet uploaded |
| **UPLOADING** | Dark Gray (pulsing) | Currently uploading |
| **SUCCESS** | Black | Successfully uploaded |
| **RETRYING** | Medium Gray (pulsing) | Retrying after failure |
| **FAILED** | Red | Failed after max retries |

### Key Algorithms

**Speed Calculation**
```javascript
// Rolling 3-second window
const speed = (currentBytes - oldBytes) / deltaTime;
const speedMBps = speed / (1024 * 1024);

// Fallback to overall average if window too small
if (speedMBps === 0) {
    const totalElapsed = now - uploadStartTime;
    speedMBps = totalBytesUploaded / totalElapsed / (1024 * 1024);
}
```

**ETA Calculation**
```javascript
const remainingBytes = totalSize - uploadedBytes;
const eta = remainingBytes / currentSpeed; // in seconds
```

**Progress Calculation**
```javascript
const totalChunks = Math.ceil(fileSize / CHUNK_SIZE);
const uploadedChunks = chunksMarkedSuccess.length;
const progress = (uploadedChunks / totalChunks) * 100;
```

---

## Screenshots

### 1. Initial Upload Screen
The main interface showing the upload zone and dashboard with previously uploaded files.

![Upload Screen](docs_screenshot_1.png)

**Features Visible:**
- Clean upload zone with drag-and-drop support
- "Uploaded Files" dashboard showing file list
- File metadata (name, size, timestamp)
- Refresh button for manual update
- Multiple files successfully uploaded (up to 3GB)

---

### 2. Upload Complete Screen
Success screen after a file upload completes.

![Upload Complete](docs_screenshot_2.png)

**Features Visible:**
- Success checkmark animation
- Upload complete message
- File details (name and size)
- "Upload Next" button
- Updated files dashboard below
- Success toast notification

---

### 3. Upload in Progress
Real-time upload progress with detailed metrics and chunk visualization.

![Upload Progress](docs_screenshot_3.png)

**Features Visible:**
- File header with Pause button
- Progress bar at 35%
- Real-time Speed: **203.33 MB/s**
- Estimated Time: **9 seconds**
- Chunk grid showing:
  - Black chunks: Completed (~35%)
  - Dark gray chunks: Currently uploading
  - Light gray chunks: Waiting
- Legend explaining chunk states

---

## Performance Metrics

### Tested Scenarios

| File Size | Upload Time | Average Speed | Result |
|-----------|-------------|---------------|--------|
| 1.16 MB | ~1 second | ~200 MB/s | ✅ Success |
| 1.0 GB | ~5 seconds | ~200 MB/s | ✅ Success |
| 3.0 GB | ~15 seconds | ~200 MB/s | ✅ Success |

### Concurrency
- **3 chunks** uploaded in parallel
- Optimal balance between speed and browser resource usage
- Configurable in `useUpload.js`: `CONCURRENCY_LIMIT`

### Chunk Size
- **5 MB per chunk**
- Results in 200 chunks for a 1GB file
- 600 chunks for a 3GB file

---

## Database Schema

### Uploads Table
```sql
CREATE TABLE uploads (
    id TEXT PRIMARY KEY,              -- UUID
    filename TEXT NOT NULL,
    filesize INTEGER NOT NULL,
    total_chunks INTEGER NOT NULL,
    status TEXT DEFAULT 'UPLOADING',  -- UPLOADING, COMPLETED, FAILED
    final_hash TEXT,                  -- SHA-256
    zip_contents TEXT,                -- JSON of ZIP file contents
    created_at DATETIME,
    updated_at DATETIME
)
```

### Chunks Table
```sql
CREATE TABLE chunks (
    upload_id TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    status TEXT DEFAULT 'PENDING',    -- PENDING, RECEIVED
    received_at DATETIME,
    created_at DATETIME,
    PRIMARY KEY (upload_id, chunk_index)
)
```

---

## API Reference

### POST /upload/init
Initialize a new upload session.

**Request:**
```json
{
    "filename": "bigfile.bin",
    "size": 3221225472
}
```

**Response:**
```json
{
    "uploadId": "uuid-here",
    "uploadedChunks": [0, 1, 2]  // If resuming
}
```

### POST /upload/chunk
Upload a single chunk.

**Request:** multipart/form-data
- `uploadId`: string
- `chunkIndex`: integer
- `chunk`: file blob

**Response:**
```json
{
    "status": "success",
    "chunkIndex": 42
}
```

### GET /upload/status/:uploadId
Get upload progress.

**Response:**
```json
{
    "status": "UPLOADING",
    "filename": "bigfile.bin",
    "totalChunks": 600,
    "uploadedChunks": [0, 1, 2, ..., 210]
}
```

### GET /upload/files
List all uploaded files.

**Response:**
```json
{
    "files": [
        {
            "id": "uuid",
            "filename": "bigfile_3gb.bin",
            "size": 3221225472,
            "createdAt": "2026-01-14T19:57:00.000Z",
            "status": "COMPLETED"
        }
    ]
}
```

---

## Troubleshooting

### Progress bar stuck at 0%
**Solution:**
1. Clear browser localStorage
2. Refresh the page
3. Restart frontend server

### Upload fails immediately
**Check:**
1. Backend is running on port 4000
2. Browser console for errors
3. Backend terminal for logs
4. CORS settings allow localhost:3001

### Resume not working
**Ensure:**
1. localStorage is enabled in browser
2. Same file selected (exact name and size)
3. uploadId still exists in backend database

### Chunks failing repeatedly
**Possible causes:**
1. Network instability
2. Backend server crashed
3. Disk space full on backend
4. File permissions issue in uploads/ folder

**Solution:**
- Check backend logs
- Verify uploads/ directory is writable
- Ensure sufficient disk space
- Restart backend server

---

## Future Enhancements

### Potential Features
- [ ] Admin dashboard to manage uploads
- [ ] Delete uploaded files from UI
- [ ] Download uploaded files
- [ ] Share links with expiry
- [ ] Upload history with stats
- [ ] Multiple file selection
- [ ] Folder upload support
- [ ] Cloud storage integration (S3, Azure)
- [ ] User authentication
- [ ] Upload quotas per user

### Performance Optimizations
- [ ] WebAssembly for client-side hashing
- [ ] WebWorker for chunking to avoid blocking UI
- [ ] HTTP/2 for improved parallel uploads
- [ ] Compression before upload
- [ ] Delta uploads (only changed chunks)

---

## Conclusion

AetherStream demonstrates a production-ready implementation of chunked file uploads with:
- ✅ Reliable large file transfers
- ✅ Comprehensive error handling
- ✅ Real-time progress feedback
- ✅ Resume capabilities
- ✅ Clean, intuitive UI
- ✅ Professional architecture

The system has been successfully tested with files up to **3GB** with upload speeds reaching **200+ MB/s** on local network.

---

## Contact & Support

For questions or issues:
- Check troubleshooting section
- Review backend logs
- Inspect browser console
- Refer to README.md in project root

---

**Document Version:** 1.0  
**Last Updated:** January 14, 2026  
**Project:** AetherStream Large File Upload System
