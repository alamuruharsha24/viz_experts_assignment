const fs = require('fs');
const unzipper = require('unzipper');
const { getFilePath } = require('./fileService');

/**
 * Peek into the ZIP file and list top-level entries.
 * Uses streaming to avoid loading the full ZIP directory if possible,
 * generally unzipper streams the central directory.
 * @param {string} uploadId 
 * @returns {Promise<Array<string>>} List of filenames
 */
const peekZipContents = async (uploadId) => {
    const filePath = getFilePath(uploadId);
    const entries = [];

    try {
        const directory = await unzipper.Open.file(filePath);

        // Iterate over files to get paths
        for (const file of directory.files) {
            // We only want top-level files or just listing all files?
            // "Peek ZIP contents (top-level files only)"
            const isTopLevel = !file.path.includes('/');
            if (isTopLevel) {
                entries.push(file.path);
            }
        }

        return entries;
    } catch (error) {
        console.error('Error peeking zip:', error);
        // If it's not a valid zip, we might just return empty or error out.
        // For this assignment, we'll try to return what we found or meaningful error.
        if (error.message.includes('signature')) {
            throw new Error('Invalid ZIP format');
        }
        throw error;
    }
};

module.exports = {
    peekZipContents
};
