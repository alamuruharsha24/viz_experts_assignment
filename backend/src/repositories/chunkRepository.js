const { run, get, all } = require('../db/database');

/**
 * Chunk Repository - SQLite data access layer for chunks
 */

const createMany = (uploadId, totalChunks) => {
    for (let i = 0; i < totalChunks; i++) {
        run(
            `INSERT INTO chunks (upload_id, chunk_index, status) VALUES (?, ?, 'PENDING')`,
            [uploadId, i]
        );
    }
};

const findByUploadIdAndIndex = (uploadId, chunkIndex) => {
    return get(
        `SELECT * FROM chunks WHERE upload_id = ? AND chunk_index = ?`,
        [uploadId, chunkIndex]
    );
};

const findReceivedByUploadId = (uploadId) => {
    return all(
        `SELECT chunk_index FROM chunks WHERE upload_id = ? AND status = 'RECEIVED'`,
        [uploadId]
    ).map(row => row.chunk_index);
};

const updateStatus = (uploadId, chunkIndex, status, receivedAt = null) => {
    if (receivedAt) {
        run(
            `UPDATE chunks SET status = ?, received_at = ? WHERE upload_id = ? AND chunk_index = ?`,
            [status, receivedAt.toISOString(), uploadId, chunkIndex]
        );
    } else {
        run(
            `UPDATE chunks SET status = ? WHERE upload_id = ? AND chunk_index = ?`,
            [status, uploadId, chunkIndex]
        );
    }
};

const countPending = (uploadId) => {
    const result = get(
        `SELECT COUNT(*) as count FROM chunks WHERE upload_id = ? AND status = 'PENDING'`,
        [uploadId]
    );
    return result ? result.count : 0;
};

const deleteByUploadId = (uploadId) => {
    run('DELETE FROM chunks WHERE upload_id = ?', [uploadId]);
};

module.exports = {
    createMany,
    findByUploadIdAndIndex,
    findReceivedByUploadId,
    updateStatus,
    countPending,
    deleteByUploadId
};
