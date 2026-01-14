const fs = require('fs');
const path = require('path');
const { promisify } = require('util');

const open = promisify(fs.open);
const close = promisify(fs.close);
const write = promisify(fs.write);
const truncate = promisify(fs.truncate);
const stat = promisify(fs.stat);
const unlink = promisify(fs.unlink);

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads');

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const getFilePath = (uploadId) => path.join(UPLOAD_DIR, `${uploadId}.bin`);

/**
 * Initialize the file for upload.
 * Creates an empty file or potentially a sparse file of the target size.
 */
const initFile = async (uploadId) => {
    const filePath = getFilePath(uploadId);
    // 'w' flag creates the file (or truncates if exists)
    const fd = await open(filePath, 'w');
    await close(fd);
    return filePath;
};

/**
 * Write a chunk to the file at the specific offset using streams.
 * @param {string} uploadId 
 * @param {number} chunkIndex 
 * @param {Stream} chunkStream 
 * @returns {Promise<void>}
 */
const writeChunkStream = (uploadId, chunkIndex, chunkStream) => {
    const filePath = getFilePath(uploadId);
    const chunkSize = 5 * 1024 * 1024; // 5MB
    const offset = chunkIndex * chunkSize;

    return new Promise((resolve, reject) => {
        // 'r+' allows writing to specific offset in existing file
        const writeStream = fs.createWriteStream(filePath, {
            flags: 'r+',
            start: offset
        });

        chunkStream.pipe(writeStream);

        writeStream.on('finish', resolve);
        writeStream.on('error', reject);
        chunkStream.on('error', reject);
    });
};

/**
 * Delete a file (cleanup).
 */
const deleteFile = async (uploadId) => {
    const filePath = getFilePath(uploadId);
    try {
        await unlink(filePath);
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
    }
};

/**
 * Get file size (for verification).
 */
const getFileSize = async (uploadId) => {
    const filePath = getFilePath(uploadId);
    try {
        const s = await stat(filePath);
        return s.size;
    } catch (error) {
        if (error.code === 'ENOENT') return 0;
        throw error;
    }
};

const getStream = (uploadId) => {
    const filePath = getFilePath(uploadId);
    return fs.createReadStream(filePath);
}

module.exports = {
    initFile,
    writeChunkStream,
    deleteFile,
    getFileSize,
    getFilePath,
    getStream
};
