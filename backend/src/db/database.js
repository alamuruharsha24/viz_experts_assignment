const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

// Ensure db directory exists
const DB_DIR = path.join(process.cwd(), 'db');
if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
}

const DB_PATH = path.join(DB_DIR, 'upload.db');

let db = null;

// Initialize database (async)
const initDatabase = async () => {
    const SQL = await initSqlJs();

    // Load existing database or create new one
    if (fs.existsSync(DB_PATH)) {
        const buffer = fs.readFileSync(DB_PATH);
        db = new SQL.Database(buffer);
    } else {
        db = new SQL.Database();
    }

    // Initialize tables
    db.run(`
        CREATE TABLE IF NOT EXISTS uploads (
            id TEXT PRIMARY KEY,
            filename TEXT NOT NULL,
            filesize INTEGER NOT NULL,
            total_chunks INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'UPLOADING',
            final_hash TEXT,
            zip_contents TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    db.run(`
        CREATE TABLE IF NOT EXISTS chunks (
            upload_id TEXT NOT NULL,
            chunk_index INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'PENDING',
            received_at DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (upload_id, chunk_index)
        )
    `);

    db.run('CREATE INDEX IF NOT EXISTS idx_uploads_status ON uploads(status)');
    db.run('CREATE INDEX IF NOT EXISTS idx_uploads_filename_size ON uploads(filename, filesize)');
    db.run('CREATE INDEX IF NOT EXISTS idx_chunks_status ON chunks(status)');

    console.log('✅ SQLite database initialized');
    saveDatabase();
};

// Save database to disk
const saveDatabase = () => {
    if (db) {
        const data = db.export();
        const buffer = Buffer.from(data);
        fs.writeFileSync(DB_PATH, buffer);
    }
};

// Get database instance
const getDb = () => {
    if (!db) {
        throw new Error('Database not initialized. Call initDatabase() first.');
    }
    return db;
};

// Run a query and save
const run = (sql, params = []) => {
    const result = getDb().run(sql, params);
    saveDatabase();
    return result;
};

// Get one row
const get = (sql, params = []) => {
    const stmt = getDb().prepare(sql);
    stmt.bind(params);
    if (stmt.step()) {
        const row = stmt.getAsObject();
        stmt.free();
        return row;
    }
    stmt.free();
    return null;
};

// Get all rows
const all = (sql, params = []) => {
    const stmt = getDb().prepare(sql);
    stmt.bind(params);
    const results = [];
    while (stmt.step()) {
        results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
};

module.exports = {
    initDatabase,
    getDb,
    run,
    get,
    all,
    saveDatabase
};
