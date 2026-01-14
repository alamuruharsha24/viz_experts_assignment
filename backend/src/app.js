require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const { initDatabase } = require('./db/database');
const uploadRoutes = require('./routes/upload');
const maintenanceService = require('./services/maintenanceService');

const app = express();
const PORT = process.env.PORT || 4000;
const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads';

// Ensure upload directory exists
const uploadPath = path.resolve(process.cwd(), UPLOAD_DIR);
if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
    console.log(`📁 Created upload directory: ${uploadPath}`);
}

// Middleware
app.use(cors({
    origin: ['http://localhost:3000', 'http://localhost:3001', 'http://127.0.0.1:3000', 'http://127.0.0.1:3001'],
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/upload', uploadRoutes);

// Root for quick verification
app.get('/', (req, res) => res.status(200).json({
    status: 'UP',
    message: 'AetherStream Backend is running.',
    database: 'SQLite'
}));

// Health check
app.get('/health', (req, res) => res.status(200).send('OK'));

// Static files for testing zip results
app.use('/data', express.static(uploadPath));

// Error handling
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something went wrong!' });
});

// Server start
const start = async () => {
    try {
        // Initialize database first
        await initDatabase();

        // Recovery on startup
        await maintenanceService.recoverSystemState();

        // Schedule cleanup job (every hour)
        setInterval(() => {
            maintenanceService.cleanupStaleUploads(24);
        }, 60 * 60 * 1000);

        app.listen(PORT, () => {
            console.log(`🚀 Server running on http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('❌ Unable to start server:', error.message);
        process.exit(1);
    }
};

start();
