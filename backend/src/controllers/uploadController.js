const uploadRepository = require('../repositories/uploadRepository');
const chunkRepository = require('../repositories/chunkRepository');
const fileService = require('../services/fileService');
const hashService = require('../services/hashService');
const zipPeekService = require('../services/zipPeekService');
const Busboy = require('busboy');
const db = require('../db/database');

const CHUNK_SIZE = 5 * 1024 * 1024;

/**
 * Initialize a new upload or resume an existing one.
 */
exports.initUpload = async (req, res) => {
    const { filename, size } = req.body;
    if (!filename || !size) {
        return res.status(400).json({ error: 'filename and size are required' });
    }

    const totalChunks = Math.ceil(size / CHUNK_SIZE);

    try {
        // Check if an upload with same name and size exists
        let upload = uploadRepository.findUploadingByFilenameAndSize(filename, size);
        let uploadedChunks = [];

        if (!upload) {
            upload = uploadRepository.create(filename, size, totalChunks);
            chunkRepository.createMany(upload.id, totalChunks);
            await fileService.initFile(upload.id);
        } else {
            uploadedChunks = chunkRepository.findReceivedByUploadId(upload.id);
        }

        return res.status(200).json({
            uploadId: upload.id,
            uploadedChunks
        });
    } catch (error) {
        console.error('Init error:', error);
        res.status(500).json({ error: 'Failed to initialize upload' });
    }
};

/**
 * Handle chunk upload.
 */
exports.uploadChunk = (req, res) => {
    const busboy = Busboy({ headers: req.headers });
    let uploadId, chunkIndex;
    let fileProcessed = false;

    busboy.on('field', (name, val) => {
        if (name === 'uploadId') uploadId = val;
        if (name === 'chunkIndex') chunkIndex = parseInt(val);
    });

    busboy.on('file', async (name, file, info) => {
        if (!uploadId || isNaN(chunkIndex)) {
            file.resume();
            return;
        }

        try {
            // Check idempotency
            const chunk = chunkRepository.findByUploadIdAndIndex(uploadId, chunkIndex);

            if (!chunk) {
                file.resume();
                return res.status(404).json({ error: 'Upload or chunk not found' });
            }

            // PRODUCTION IDEMPOTENCY: Duplicate uploads treated as success
            if (chunk.status === 'RECEIVED') {
                file.resume();
                fileProcessed = true;
                return res.status(200).json({ status: 'success', message: 'Chunk already received', chunkIndex });
            }

            // SIMULATED FAILURE: Disabled for production use
            // if (Math.random() < 0.3) {
            //     file.resume();
            //     fileProcessed = true;
            //     console.warn(`[SIMULATION] Random failure for upload ${uploadId} chunk ${chunkIndex}`);
            //     return res.status(500).json({ error: 'Simulated network failure' });
            // }

            // Write chunk to disk
            await fileService.writeChunkStream(uploadId, chunkIndex, file);

            // Update DB
            chunkRepository.updateStatus(uploadId, chunkIndex, 'RECEIVED', new Date());

            fileProcessed = true;

            // Check if all chunks received
            const remainingChunks = chunkRepository.countPending(uploadId);

            if (remainingChunks === 0) {
                await finalizeInternal(uploadId);
            }

            if (!res.headersSent) {
                res.status(200).json({ status: 'success', chunkIndex });
            }
        } catch (error) {
            console.error('Chunk upload error:', error);
            if (!res.headersSent) {
                res.status(500).json({ error: 'Failed to upload chunk' });
            }
        }
    });

    busboy.on('finish', () => {
        if (!fileProcessed && !res.headersSent) {
            res.status(400).json({ error: 'No file found in request' });
        }
    });

    req.pipe(busboy);
};

/**
 * Get status of an upload.
 */
exports.getUploadStatus = async (req, res) => {
    const { uploadId } = req.params;

    try {
        const upload = uploadRepository.findById(uploadId);

        if (!upload) {
            return res.status(404).json({ error: 'Upload not found' });
        }

        const uploadedChunks = chunkRepository.findReceivedByUploadId(uploadId);

        res.status(200).json({
            status: upload.status,
            filename: upload.filename,
            totalChunks: upload.total_chunks,
            uploadedChunks
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get status' });
    }
};
/**
 * Internal finalization logic.
 */
async function finalizeInternal(uploadId) {
    try {
        const upload = uploadRepository.findById(uploadId);

        if (!upload || upload.status !== 'UPLOADING') {
            return; // already processing or completed
        }

        const pendingCount = chunkRepository.countPending(uploadId);
        if (pendingCount > 0) {
            return;
        }

        uploadRepository.updateStatus(uploadId, 'PROCESSING');

        console.log(`Finalizing upload ${uploadId}...`);

        const hash = await hashService.calculateFileHash(uploadId);
        let zipContents = null;
        try {
            zipContents = await zipPeekService.peekZipContents(uploadId);
        } catch (e) {
            console.warn('ZIP peek failed:', e.message);
        }

        uploadRepository.updateFinalization(uploadId, 'COMPLETED', hash, zipContents);
        console.log(`Upload ${uploadId} finalized successfully.`);
    } catch (error) {
        console.error('Finalization error:', error);
        uploadRepository.updateStatus(uploadId, 'FAILED');
    }
}

exports.finalizeUpload = async (req, res) => {
    const { uploadId } = req.body;
    await finalizeInternal(uploadId);
    res.status(200).json({ message: 'Finalization processing triggered' });
};

/**
 * List all uploaded files
 */
exports.listFiles = async (req, res) => {
    const fs = require('fs');
    const path = require('path');
    const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads';
    const uploadPath = path.resolve(process.cwd(), UPLOAD_DIR);

    try {
        const files = fs.readdirSync(uploadPath);
        const fileList = files
            .filter(f => f.endsWith('.bin'))
            .map(f => {
                const filePath = path.join(uploadPath, f);
                const stats = fs.statSync(filePath);
                const uploadId = f.replace('.bin', '');
                const upload = uploadRepository.findById(uploadId);
                return {
                    id: uploadId,
                    filename: upload?.filename || f,
                    size: stats.size,
                    createdAt: stats.mtime.toISOString(),
                    status: upload?.status || 'COMPLETED'
                };
            })
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        res.status(200).json({ files: fileList });
    } catch (error) {
        console.error('List files error:', error);
        res.status(500).json({ error: 'Failed to list files' });
    }
};
