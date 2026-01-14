import { useState, useRef, useEffect, useCallback } from 'react';
import { initUpload, uploadChunk, getUploadStatus } from './api';

const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB
const CONCURRENCY_LIMIT = 3;
const MAX_RETRIES = 5;
const SPEED_WINDOW_MS = 3000; // 3 second rolling window
const SPEED_UPDATE_INTERVAL = 300; // Update frequently

/**
 * Custom hook for managing chunked uploads with rolling speed calculation.
 */
export const useUpload = () => {
    const [file, setFile] = useState(null);
    const [uploadId, setUploadId] = useState(null);
    const [status, setStatus] = useState('IDLE');
    // States: IDLE, INITIALIZING, UPLOADING, PAUSED, RESUMING, PARTIALLY_FAILED, COMPLETED, FAILED
    const [progress, setProgress] = useState(0);
    const [chunkStatus, setChunkStatus] = useState({});
    const [metrics, setMetrics] = useState({ speed: 0, eta: 0, speedText: '0.00 MB/s', etaText: '--' });
    const [recoveryInfo, setRecoveryInfo] = useState(null);
    const [toast, setToast] = useState(null);

    const activeUploads = useRef(0);
    const uploadedChunksRef = useRef(new Set());
    const queueRef = useRef([]);
    const isProcessingRef = useRef(false);
    const fileRef = useRef(null);
    const uploadIdRef = useRef(null);

    // Rolling speed tracking
    const bytesHistoryRef = useRef([]); // Array of { timestamp, bytes }
    const speedIntervalRef = useRef(null);
    const totalBytesRef = useRef(0);
    const uploadStartTimeRef = useRef(null);

    // Show toast
    const showToast = (message, duration = 3000) => {
        setToast(message);
        setTimeout(() => setToast(null), duration);
    };

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (speedIntervalRef.current) {
                clearInterval(speedIntervalRef.current);
            }
        };
    }, []);

    // Speed calculation effect
    useEffect(() => {
        if (status === 'UPLOADING') {
            startSpeedTracking();
        } else {
            stopSpeedTracking();
            updateMetricsForStatus(status);
        }
    }, [status]);

    // Reactive trigger for queue processing
    useEffect(() => {
        if (status === 'UPLOADING' && !isProcessingRef.current) {
            processQueue();
        }
    }, [status]);

    const startSpeedTracking = () => {
        if (speedIntervalRef.current) return;

        const now = Date.now();
        if (!uploadStartTimeRef.current) {
            uploadStartTimeRef.current = now;
        }

        const initialBytes = uploadedChunksRef.current.size * CHUNK_SIZE;
        bytesHistoryRef.current = [{ timestamp: now, bytes: initialBytes }];

        speedIntervalRef.current = setInterval(() => {
            const currentTime = Date.now();
            const currentBytes = uploadedChunksRef.current.size * CHUNK_SIZE;
            const totalBytes = totalBytesRef.current;

            // Add current point
            bytesHistoryRef.current.push({ timestamp: currentTime, bytes: currentBytes });

            // Keep only points within window
            const cutoff = currentTime - SPEED_WINDOW_MS;
            bytesHistoryRef.current = bytesHistoryRef.current.filter(p => p.timestamp >= cutoff);

            let speedMBps = 0;
            let eta = 0;

            // Calculate speed from rolling window
            if (bytesHistoryRef.current.length >= 2) {
                const oldest = bytesHistoryRef.current[0];
                const deltaBytes = currentBytes - oldest.bytes;
                const deltaTime = (currentTime - oldest.timestamp) / 1000;

                if (deltaTime > 0.3 && deltaBytes > 0) {
                    const speed = deltaBytes / deltaTime;
                    speedMBps = speed / (1024 * 1024);
                    const remainingBytes = totalBytes - currentBytes;
                    eta = speed > 0 ? remainingBytes / speed : 0;
                }
            }

            // Fallback to overall average if window calculation fails
            if (speedMBps === 0 && uploadStartTimeRef.current) {
                const totalElapsed = (currentTime - uploadStartTimeRef.current) / 1000;
                if (totalElapsed > 1 && currentBytes > 0) {
                    const avgSpeed = currentBytes / totalElapsed;
                    speedMBps = avgSpeed / (1024 * 1024);
                    const remainingBytes = totalBytes - currentBytes;
                    eta = avgSpeed > 0 ? remainingBytes / avgSpeed : 0;
                }
            }

            setMetrics({
                speed: speedMBps,
                eta: eta,
                speedText: `${speedMBps.toFixed(2)} MB/s`,
                etaText: eta > 0 && isFinite(eta) ? formatEta(eta) : '--'
            });
        }, SPEED_UPDATE_INTERVAL);
    };

    const stopSpeedTracking = () => {
        if (speedIntervalRef.current) {
            clearInterval(speedIntervalRef.current);
            speedIntervalRef.current = null;
        }
    };

    const formatEta = (seconds) => {
        if (seconds <= 0 || !isFinite(seconds)) return 'Estimating...';
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        if (h > 0) return `${h}h ${m}m`;
        if (m > 0) return `${m}m ${s}s`;
        return `${s}s`;
    };

    const updateMetricsForStatus = (currentStatus) => {
        switch (currentStatus) {
            case 'PAUSED':
                setMetrics(prev => ({ ...prev, speedText: 'Paused', etaText: 'Paused' }));
                break;
            case 'RESUMING':
                setMetrics(prev => ({ ...prev, speedText: 'Reconnecting...', etaText: 'Reconnecting...' }));
                break;
            case 'COMPLETED':
                setMetrics({ speed: 0, eta: 0, speedText: '', etaText: '' });
                break;
            case 'FAILED':
            case 'PARTIALLY_FAILED':
                setMetrics(prev => ({ ...prev, speedText: 'Failed', etaText: '--' }));
                break;
            default:
                break;
        }
    };

    const resetMetrics = () => {
        bytesHistoryRef.current = [];
        uploadStartTimeRef.current = null;
        setMetrics({ speed: 0, eta: 0, speedText: '0.00 MB/s', etaText: '--' });
    };

    // SESSION RECOVERY
    useEffect(() => {
        const savedSession = localStorage.getItem('upload_session');
        if (savedSession) {
            try {
                const session = JSON.parse(savedSession);
                setStatus('INITIALIZING');
                checkExistingBackendSession(session);
            } catch (e) {
                localStorage.removeItem('upload_session');
            }
        }
    }, []);

    const checkExistingBackendSession = async (session) => {
        try {
            const backendStatus = await getUploadStatus(session.uploadId);
            if (backendStatus.status === 'UPLOADING' || backendStatus.status === 'PARTIALLY_FAILED') {
                setUploadId(session.uploadId);
                uploadIdRef.current = session.uploadId;
                setRecoveryInfo({
                    ...session,
                    uploadedChunks: backendStatus.uploadedChunks,
                    totalChunks: backendStatus.totalChunks
                });
                setStatus('RECOVERY_PENDING');
                updateOverallProgress(backendStatus.uploadedChunks.length, backendStatus.totalChunks);
            } else {
                localStorage.removeItem('upload_session');
                setStatus('IDLE');
            }
        } catch (error) {
            console.error('Session recovery failed:', error);
            localStorage.removeItem('upload_session');
            setStatus('IDLE');
        }
    };

    const updateOverallProgress = (done, total) => {
        setProgress(Math.round((done / total) * 100));
    };

    const processQueue = useCallback(async () => {
        const currentFile = fileRef.current;
        const currentUploadId = uploadIdRef.current;

        if (status !== 'UPLOADING' || !currentFile || !currentUploadId) {
            isProcessingRef.current = false;
            return;
        }

        isProcessingRef.current = true;

        while (activeUploads.current < CONCURRENCY_LIMIT && queueRef.current.length > 0) {
            const chunkIndex = queueRef.current.shift();
            uploadSingleChunk(currentUploadId, chunkIndex, currentFile);
        }

        if (activeUploads.current === 0 && queueRef.current.length === 0) {
            isProcessingRef.current = false;
            checkCompletion();
        }
    }, [status]);

    const checkCompletion = () => {
        setChunkStatus(prev => {
            const chunks = Object.values(prev);
            if (chunks.length === 0) return prev;

            const successCount = chunks.filter(c => c.status === 'SUCCESS').length;

            if (successCount === chunks.length) {
                setStatus('COMPLETED');
                localStorage.removeItem('upload_session');
                showToast('✅ Upload completed successfully!');
            } else if (successCount < chunks.length && !chunks.some(c => c.status === 'UPLOADING' || c.status === 'PENDING')) {
                setStatus('PARTIALLY_FAILED');
            }
            return prev;
        });
    };

    const uploadSingleChunk = async (id, chunkIndex, currentFile) => {
        // Skip if already completed
        if (status === 'COMPLETED') {
            return;
        }

        activeUploads.current++;
        setChunkStatus(prev => ({
            ...prev,
            [chunkIndex]: { ...prev[chunkIndex], status: 'UPLOADING' }
        }));

        const start = chunkIndex * CHUNK_SIZE;
        const end = Math.min(start + CHUNK_SIZE, currentFile.size);
        const chunk = currentFile.slice(start, end);

        try {
            await uploadChunk(id, chunkIndex, chunk);
            uploadedChunksRef.current.add(chunkIndex);
            activeUploads.current--;

            setChunkStatus(prev => ({
                ...prev,
                [chunkIndex]: { status: 'SUCCESS', retries: prev[chunkIndex]?.retries || 0 }
            }));

            const totalChunks = Math.ceil(currentFile.size / CHUNK_SIZE);
            updateOverallProgress(uploadedChunksRef.current.size, totalChunks);
            processQueue();
        } catch (error) {
            activeUploads.current--;

            // If it's a 400 error (chunk already received or upload finalized), treat as success
            if (error.response && error.response.status === 400) {
                uploadedChunksRef.current.add(chunkIndex);
                setChunkStatus(prev => ({
                    ...prev,
                    [chunkIndex]: { status: 'SUCCESS', retries: prev[chunkIndex]?.retries || 0 }
                }));
                const totalChunks = Math.ceil(currentFile.size / CHUNK_SIZE);
                updateOverallProgress(uploadedChunksRef.current.size, totalChunks);
                processQueue();
                return;
            }

            setChunkStatus(prev => {
                const currentData = prev[chunkIndex] || { retries: 0 };
                const nextRetryCount = currentData.retries + 1;

                if (nextRetryCount <= MAX_RETRIES) {
                    const delay = 1000 * Math.pow(2, nextRetryCount - 1) + Math.random() * 500;
                    setTimeout(() => {
                        // Only retry if not completed
                        if (status !== 'COMPLETED') {
                            queueRef.current.push(chunkIndex);
                            processQueue();
                        }
                    }, delay);
                    return { ...prev, [chunkIndex]: { status: 'RETRYING', retries: nextRetryCount } };
                } else {
                    setTimeout(() => processQueue(), 0);
                    return { ...prev, [chunkIndex]: { status: 'FAILED', retries: currentData.retries } };
                }
            });
        }
    };

    const startUpload = async (selectedFile) => {
        resetMetrics();
        uploadedChunksRef.current = new Set();
        queueRef.current = [];
        setChunkStatus({});
        setProgress(0);

        setFile(selectedFile);
        fileRef.current = selectedFile;
        totalBytesRef.current = selectedFile.size;
        setStatus('INITIALIZING');

        showToast('📤 Upload started. You can safely pause anytime.');

        try {
            const { uploadId: id, uploadedChunks } = await initUpload(selectedFile.name, selectedFile.size);
            setUploadId(id);
            uploadIdRef.current = id;
            const total = Math.ceil(selectedFile.size / CHUNK_SIZE);

            localStorage.setItem('upload_session', JSON.stringify({
                uploadId: id,
                filename: selectedFile.name,
                filesize: selectedFile.size,
                totalChunks: total
            }));

            uploadedChunksRef.current = new Set(uploadedChunks);

            const initialChunkStatus = {};
            queueRef.current = [];
            for (let i = 0; i < total; i++) {
                if (uploadedChunksRef.current.has(i)) {
                    initialChunkStatus[i] = { status: 'SUCCESS', retries: 0 };
                } else {
                    initialChunkStatus[i] = { status: 'PENDING', retries: 0 };
                    queueRef.current.push(i);
                }
            }
            setChunkStatus(initialChunkStatus);
            updateOverallProgress(uploadedChunks.length, total);

            if (queueRef.current.length === 0) {
                setStatus('COMPLETED');
                localStorage.removeItem('upload_session');
                showToast('✅ Upload completed successfully!');
                return;
            }

            setStatus('UPLOADING');
        } catch (error) {
            console.error('Upload init failed:', error);
            setStatus('FAILED');
        }
    };

    const restoreFile = async (selectedFile) => {
        if (!recoveryInfo) return;
        if (selectedFile.name !== recoveryInfo.filename || selectedFile.size !== recoveryInfo.filesize) {
            throw new Error(`File mismatch. Please select: ${recoveryInfo.filename}`);
        }

        resetMetrics();
        setFile(selectedFile);
        fileRef.current = selectedFile;
        totalBytesRef.current = selectedFile.size;

        const cachedUploadedChunks = recoveryInfo.uploadedChunks || [];
        const cachedTotalChunks = recoveryInfo.totalChunks || Math.ceil(selectedFile.size / CHUNK_SIZE);

        uploadedChunksRef.current = new Set(cachedUploadedChunks);

        const initialChunkStatus = {};
        queueRef.current = [];
        for (let i = 0; i < cachedTotalChunks; i++) {
            if (uploadedChunksRef.current.has(i)) {
                initialChunkStatus[i] = { status: 'SUCCESS', retries: 0 };
            } else {
                initialChunkStatus[i] = { status: 'PENDING', retries: 0 };
                queueRef.current.push(i);
            }
        }
        setChunkStatus(initialChunkStatus);
        updateOverallProgress(cachedUploadedChunks.length, cachedTotalChunks);

        setStatus('UPLOADING');
        setRecoveryInfo(null);
        showToast('🔄 Resuming upload from saved progress.');

        // Background reconciliation
        getUploadStatus(uploadIdRef.current).then(backendStatus => {
            const freshChunks = new Set(backendStatus.uploadedChunks);
            if (freshChunks.size > uploadedChunksRef.current.size) {
                uploadedChunksRef.current = freshChunks;
                updateOverallProgress(freshChunks.size, backendStatus.totalChunks);
            }
        }).catch(() => { });
    };

    const pauseUpload = () => {
        stopSpeedTracking();
        setStatus('PAUSED');
        showToast('⏸️ Upload paused. You can resume anytime.');
    };

    const resumeUpload = async () => {
        resetMetrics();
        setStatus('RESUMING');
        showToast('🔄 Resuming upload...');

        try {
            const backendStatus = await getUploadStatus(uploadIdRef.current);
            uploadedChunksRef.current = new Set(backendStatus.uploadedChunks);
            queueRef.current = [];
            setChunkStatus(prev => {
                const next = {};
                for (let i = 0; i < backendStatus.totalChunks; i++) {
                    if (uploadedChunksRef.current.has(i)) {
                        next[i] = { status: 'SUCCESS', retries: 0 };
                    } else {
                        next[i] = { status: 'PENDING', retries: 0 };
                        queueRef.current.push(i);
                    }
                }
                return next;
            });
            updateOverallProgress(uploadedChunksRef.current.size, backendStatus.totalChunks);
            setStatus('UPLOADING');
        } catch (error) {
            console.error('Resume failed:', error);
            setStatus('FAILED');
        }
    };

    const clearSession = () => {
        stopSpeedTracking();
        localStorage.removeItem('upload_session');
        setRecoveryInfo(null);
        setUploadId(null);
        uploadIdRef.current = null;
        setStatus('IDLE');
        setFile(null);
        fileRef.current = null;
        uploadedChunksRef.current = new Set();
        queueRef.current = [];
        setChunkStatus({});
        setProgress(0);
        resetMetrics();
    };

    return {
        file,
        status,
        progress,
        chunkStatus,
        metrics,
        recoveryInfo,
        toast,
        startUpload,
        pauseUpload,
        resumeUpload,
        restoreFile,
        clearSession
    };
};
