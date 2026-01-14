import axios from 'axios';

// Use backend directly for large file uploads to avoid proxy issues
const API_BASE = 'http://localhost:4000/upload';

const api = axios.create({
    baseURL: API_BASE,
    timeout: 600000, // 10 minutes timeout for large uploads
});

export const initUpload = async (filename, size) => {
    const response = await api.post('/init', { filename, size });
    return response.data;
};

export const uploadChunk = async (uploadId, chunkIndex, chunk) => {
    const formData = new FormData();
    formData.append('uploadId', uploadId);
    formData.append('chunkIndex', chunkIndex);
    formData.append('chunk', chunk);

    const response = await api.post('/chunk', formData, {
        headers: {
            'Content-Type': 'multipart/form-data',
        },
        timeout: 300000, // 5 minutes per chunk
    });
    return response.data;
};

export const getUploadStatus = async (uploadId) => {
    const response = await api.get(`/status/${uploadId}`);
    return response.data;
};

export const finalizeUpload = async (uploadId) => {
    const response = await api.post('/finalize', { uploadId });
    return response.data;
};

export const listFiles = async () => {
    const response = await api.get('/files');
    return response.data;
};
