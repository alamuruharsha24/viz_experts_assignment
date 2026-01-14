const { run, get, all, saveDatabase } = require('../db/database');
const { v4: uuidv4 } = require('uuid');

/**
 * Upload Repository - SQLite data access layer for uploads
 */

const findUploadingByFilenameAndSize = (filename, filesize) => {
    return get(
        `SELECT * FROM uploads WHERE filename = ? AND filesize = ? AND status = 'UPLOADING' LIMIT 1`,
        [filename, filesize]
    );
};

const findById = (id) => {
    return get('SELECT * FROM uploads WHERE id = ?', [id]);
};

const create = (filename, filesize, totalChunks) => {
    const id = uuidv4();
    run(
        `INSERT INTO uploads (id, filename, filesize, total_chunks, status) VALUES (?, ?, ?, ?, 'UPLOADING')`,
        [id, filename, filesize, totalChunks]
    );
    return { id, filename, filesize, total_chunks: totalChunks, status: 'UPLOADING' };
};

const updateStatus = (id, status) => {
    run(
        `UPDATE uploads SET status = ?, updated_at = datetime('now') WHERE id = ?`,
        [status, id]
    );
};

const updateFinalization = (id, status, finalHash, zipContents) => {
    run(
        `UPDATE uploads SET status = ?, final_hash = ?, zip_contents = ?, updated_at = datetime('now') WHERE id = ?`,
        [status, finalHash, JSON.stringify(zipContents), id]
    );
};

const findStaleUploads = (thresholdDate) => {
    return all(
        `SELECT * FROM uploads WHERE status = 'UPLOADING' AND updated_at < ?`,
        [thresholdDate.toISOString()]
    );
};

const findAllByStatus = (status) => {
    return all('SELECT * FROM uploads WHERE status = ?', [status]);
};

const deleteById = (id) => {
    run('DELETE FROM uploads WHERE id = ?', [id]);
};

module.exports = {
    findUploadingByFilenameAndSize,
    findById,
    create,
    updateStatus,
    updateFinalization,
    findStaleUploads,
    findAllByStatus,
    deleteById
};
