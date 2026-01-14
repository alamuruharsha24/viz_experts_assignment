import React, { useState, useEffect } from 'react';
import { useUpload } from './useUpload';
import { listFiles } from './api';

// Icons
const UploadIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="17,8 12,3 7,8" />
        <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
);

const FileIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14,2 14,8 20,8" />
    </svg>
);

const PauseIcon = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="6" y="4" width="4" height="16" />
        <rect x="14" y="4" width="4" height="16" />
    </svg>
);

const PlayIcon = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <polygon points="5,3 19,12 5,21" />
    </svg>
);

const CheckIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2e7d32" strokeWidth="2">
        <polyline points="20,6 9,17 4,12" />
    </svg>
);

const Spinner = () => (
    <svg className="spinner" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" opacity="0.25" />
        <path d="M12 2a10 10 0 0 1 10 10" />
    </svg>
);

const RefreshIcon = () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <polyline points="23,4 23,10 17,10" />
        <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
    </svg>
);

// Format size
const formatSize = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
};

// Format date
const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
};

// Toast
const Toast = ({ message }) => message ? <div className="toast">{message}</div> : null;

// Chunk Grid
const ChunkGrid = ({ chunkStatus }) => {
    const indices = Object.keys(chunkStatus).sort((a, b) => a - b);
    if (!indices.length) return null;

    const getClass = (status) => {
        switch (status) {
            case 'SUCCESS': return 'success';
            case 'UPLOADING': return 'uploading';
            case 'RETRYING': return 'retrying';
            case 'FAILED': return 'failed';
            default: return '';
        }
    };

    return (
        <div className="chunks">
            <div className="chunk-legend">
                <span className="legend-item"><span className="legend-dot" style={{ background: '#000' }} /> Done</span>
                <span className="legend-item"><span className="legend-dot" style={{ background: '#888' }} /> Active</span>
                <span className="legend-item"><span className="legend-dot" style={{ background: '#e0e0e0' }} /> Waiting</span>
                <span className="legend-item"><span className="legend-dot" style={{ background: '#d00' }} /> Failed</span>
            </div>
            <div className="chunk-grid">
                {indices.map(i => (
                    <div key={i} className={`chunk ${getClass(chunkStatus[i].status)}`} />
                ))}
            </div>
        </div>
    );
};

// Live Files Dashboard
const FilesDashboard = ({ files, onRefresh, loading }) => {
    if (!files.length && !loading) return null;

    return (
        <div className="dashboard fade-in">
            <div className="dashboard-header">
                <h3>Uploaded Files</h3>
                <button className="icon-btn" onClick={onRefresh} disabled={loading}>
                    <RefreshIcon />
                </button>
            </div>
            {loading && !files.length ? (
                <div className="dashboard-loading">
                    <Spinner /> Loading...
                </div>
            ) : (
                <div className="files-list">
                    {files.map((f, i) => (
                        <div key={f.id} className="file-item slide-up" style={{ animationDelay: `${i * 0.05}s` }}>
                            <div className="file-item-icon"><FileIcon /></div>
                            <div className="file-item-info">
                                <span className="file-item-name">{f.filename}</span>
                                <span className="file-item-meta">{formatSize(f.size)} • {formatDate(f.createdAt)}</span>
                            </div>
                            <span className="file-item-status">✓</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

// Recovery Prompt
const RecoveryPrompt = ({ info, onRestore, onClear }) => {
    const [error, setError] = useState('');

    const handleFile = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            setError('');
            await onRestore(file);
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <div className="recovery-overlay">
            <div className="recovery-box fade-in">
                <h2>Resume Upload</h2>
                <p>Found incomplete upload for <strong>{info.filename}</strong></p>
                <label>
                    <span className="button" style={{ display: 'inline-flex', cursor: 'pointer' }}>
                        <button type="button"><UploadIcon /> Select File</button>
                    </span>
                    <input type="file" onChange={handleFile} hidden />
                </label>
                <br /><br />
                <button className="link-btn" onClick={onClear}>Start fresh</button>
                {error && <p className="error">{error}</p>}
            </div>
        </div>
    );
};

// Main Uploader
const Uploader = () => {
    const {
        file, status, progress, chunkStatus, metrics, recoveryInfo, toast,
        startUpload, pauseUpload, resumeUpload, restoreFile, clearSession
    } = useUpload();

    // Live file list from server
    const [serverFiles, setServerFiles] = useState([]);
    const [filesLoading, setFilesLoading] = useState(false);

    // Fetch files on mount and after upload completes
    const fetchFiles = async () => {
        setFilesLoading(true);
        try {
            const data = await listFiles();
            setServerFiles(data.files || []);
        } catch (err) {
            console.error('Failed to fetch files:', err);
        }
        setFilesLoading(false);
    };

    useEffect(() => {
        fetchFiles();
    }, []);

    // Refresh when upload completes
    useEffect(() => {
        if (status === 'COMPLETED') {
            fetchFiles();
        }
    }, [status]);

    // Auto-refresh every 10 seconds
    useEffect(() => {
        const interval = setInterval(fetchFiles, 10000);
        return () => clearInterval(interval);
    }, []);

    const handleFile = (e) => {
        const f = e.target.files[0];
        if (f) startUpload(f);
    };

    const handleUploadNext = () => {
        clearSession();
    };

    // Loading state
    if (status === 'INITIALIZING' && !file) {
        return (
            <div className="card loading fade-in">
                <Spinner />
                <p>Checking...</p>
            </div>
        );
    }

    // Recovery state
    if (status === 'RECOVERY_PENDING' && recoveryInfo) {
        return (
            <>
                <RecoveryPrompt info={recoveryInfo} onRestore={restoreFile} onClear={clearSession} />
                <Toast message={toast} />
            </>
        );
    }

    // Completed state
    if (status === 'COMPLETED' && file) {
        return (
            <div className="card fade-in">
                <div className="completed">
                    <div className="completed-icon bounce"><CheckIcon /></div>
                    <h2>Upload Complete</h2>
                    <p>{file.name} • {formatSize(file.size)}</p>
                    <button onClick={handleUploadNext} style={{ marginTop: '1.5rem' }}>
                        <UploadIcon /> Upload Next
                    </button>
                </div>
                <FilesDashboard files={serverFiles} onRefresh={fetchFiles} loading={filesLoading} />
                <Toast message={toast} />
            </div>
        );
    }

    const isUploading = status === 'UPLOADING';
    const isPaused = status === 'PAUSED';
    const isResuming = status === 'RESUMING';
    const isFailed = status === 'PARTIALLY_FAILED' || status === 'FAILED';

    return (
        <div className="card fade-in">
            <Toast message={toast} />

            {!file ? (
                <>
                    <label className="upload-zone pulse-border">
                        <input type="file" onChange={handleFile} hidden />
                        <UploadIcon />
                        <div><strong>Select a file</strong></div>
                        <div style={{ fontSize: '0.85rem', color: '#888' }}>or drag and drop</div>
                    </label>
                    <FilesDashboard files={serverFiles} onRefresh={fetchFiles} loading={filesLoading} />
                </>
            ) : (
                <>
                    {/* File Header */}
                    <div className="file-header">
                        <div className="file-icon"><FileIcon /></div>
                        <div className="file-info">
                            <p className="file-name">{file.name}</p>
                            <p className="file-size">{formatSize(file.size)}</p>
                        </div>
                        {isUploading && (
                            <button className="secondary" onClick={pauseUpload}><PauseIcon /> Pause</button>
                        )}
                        {(isPaused || isFailed) && (
                            <button onClick={resumeUpload}><PlayIcon /> Resume</button>
                        )}
                        {isResuming && (
                            <button disabled><Spinner /> Resuming</button>
                        )}
                    </div>

                    {/* Progress */}
                    <div className="progress-section">
                        <div className="progress-row">
                            <span className="progress-label">
                                {isPaused ? 'Paused' : isFailed ? 'Failed' : isResuming ? 'Resuming...' : 'Uploading'}
                            </span>
                            <span className="progress-value">{progress}%</span>
                        </div>
                        <div className="progress-bar">
                            <div
                                className={`progress-fill ${isFailed ? 'failed' : ''}`}
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                    </div>

                    {/* Metrics */}
                    {(isUploading || isResuming) && (
                        <div className="metrics">
                            <div className="metric">
                                <div className="metric-label">Speed</div>
                                <div className="metric-value">{metrics.speedText}</div>
                            </div>
                            <div className="metric">
                                <div className="metric-label">ETA</div>
                                <div className="metric-value">{metrics.etaText}</div>
                            </div>
                        </div>
                    )}

                    {/* Paused helper */}
                    {isPaused && (
                        <div className="helper">Progress saved. Resume anytime.</div>
                    )}

                    {/* Chunks */}
                    <ChunkGrid chunkStatus={chunkStatus} />
                </>
            )}
        </div>
    );
};

export default Uploader;
