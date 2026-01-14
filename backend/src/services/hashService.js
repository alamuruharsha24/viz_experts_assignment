const crypto = require('crypto');
const fs = require('fs');
const { getFilePath } = require('./fileService');

/**
 * Calculate SHA-256 hash of the file given the uploadId.
 * This streams the file from disk to avoid loading it into memory.
 * @param {string} uploadId 
 * @returns {Promise<string>} Hex string of the hash
 */
const calculateFileHash = async (uploadId) => {
    const filePath = getFilePath(uploadId);

    return new Promise((resolve, reject) => {
        const hash = crypto.createHash('sha256');
        const input = fs.createReadStream(filePath);

        input.on('error', reject);

        input.on('data', (chunk) => {
            hash.update(chunk);
        });

        input.on('end', () => {
            resolve(hash.digest('hex'));
        });
    });
};

module.exports = {
    calculateFileHash
};
