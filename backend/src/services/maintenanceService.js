const uploadRepository = require('../repositories/uploadRepository');
const fileService = require('./fileService');

/**
 * Cleanup job to identify and remove stale uploads.
 * Stale = status is 'UPLOADING' and updated_at is older than X hours.
 */
const cleanupStaleUploads = async (hours = 24) => {
    const threshold = new Date(Date.now() - hours * 60 * 60 * 1000);

    try {
        const staleUploads = uploadRepository.findStaleUploads(threshold);
        console.log(`Found ${staleUploads.length} stale uploads for cleanup.`);

        for (const upload of staleUploads) {
            console.log(`Cleaning up upload ${upload.id}...`);
            await fileService.deleteFile(upload.id);
            uploadRepository.deleteById(upload.id);
        }
    } catch (error) {
        console.error('Cleanup job failed:', error);
    }
};

/**
 * System recovery logic on startup.
 */
const recoverSystemState = async () => {
    try {
        const activeUploads = uploadRepository.findAllByStatus('UPLOADING');
        for (const upload of activeUploads) {
            const exists = await fileService.getFileSize(upload.id).then(s => s > 0).catch(() => false);
            if (!exists) {
                console.warn(`Upload ${upload.id} in DB but file missing. Initializing file.`);
                await fileService.initFile(upload.id);
            }
        }
        console.log('✅ System recovery check complete.');
    } catch (error) {
        console.error('Recovery failed:', error);
    }
};

module.exports = {
    cleanupStaleUploads,
    recoverSystemState
};
