const path = require('path');
const fs = require('fs');

let Database;
try {
    Database = require('better-sqlite3');
} catch (error) {
    console.warn('better-sqlite3 not available:', error.message);
    Database = null;
}

let db = null;

function initDatabase(required = false) {
    if (!Database) {
        if (required) {
            throw new Error('better-sqlite3 module not available. Database is required but module is missing. Please install: npm install better-sqlite3');
        } else {
            console.warn('better-sqlite3 not available - database features will be limited');
            return;
        }
    }
    
    try {
        const dbPath = path.join(__dirname, '../../data/transactions.db');
        const dbDir = path.dirname(dbPath);
        
        if (!fs.existsSync(dbDir)) {
            fs.mkdirSync(dbDir, { recursive: true });
        }
        
        db = new Database(dbPath);
    } catch (error) {
        console.error('Failed to initialize database:', error);
        if (required) {
            console.error('Database is required but initialization failed');
            throw error;
        } else {
            console.error('Make sure better-sqlite3 is properly installed');
            console.warn('App will continue without database');
            db = null;
        }
    }
    
    db.exec(`
        CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            reference TEXT UNIQUE NOT NULL,
            amount REAL NOT NULL,
            purpose TEXT NOT NULL,
            method TEXT NOT NULL,
            status TEXT NOT NULL,
            phone_number TEXT,
            receipt_sent INTEGER DEFAULT 0,
            timestamp TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
        
        CREATE INDEX IF NOT EXISTS idx_timestamp ON transactions(timestamp);
        CREATE INDEX IF NOT EXISTS idx_status ON transactions(status);
        CREATE INDEX IF NOT EXISTS idx_purpose ON transactions(purpose);
    `);
    
    console.log('Database initialized successfully');
    return db;
}

function generateReference() {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `REF-${timestamp}-${random}`;
}

function saveTransaction(transaction) {
    if (!db) {
        console.error('Database not initialized - transaction not saved');
        return {
            id: Date.now(),
            reference: transaction.reference || generateReference(),
            amount: transaction.amount,
            purpose: transaction.purpose,
            method: transaction.method,
            status: transaction.status || 'completed',
            phoneNumber: transaction.phoneNumber || null,
            timestamp: transaction.timestamp || new Date().toISOString()
        };
    }
    
    const reference = transaction.reference || generateReference();
    
    const stmt = db.prepare(`
        INSERT INTO transactions (
            reference, amount, purpose, method, status, 
            phone_number, receipt_sent, timestamp
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(
        reference,
        transaction.amount,
        transaction.purpose,
        transaction.method,
        transaction.status || 'completed',
        transaction.phoneNumber || null,
        0,
        transaction.timestamp || new Date().toISOString()
    );
    
    return {
        id: result.lastInsertRowid,
        reference: reference,
        amount: transaction.amount,
        purpose: transaction.purpose,
        method: transaction.method,
        status: transaction.status || 'completed',
        phoneNumber: transaction.phoneNumber || null,
        timestamp: transaction.timestamp || new Date().toISOString()
    };
}

function getTransactions(filters = {}) {
    if (!db) {
        console.warn('Database not initialized - returning empty array');
        return [];
    }
    
    let query = 'SELECT * FROM transactions WHERE 1=1';
    const params = [];
    
    if (filters.startDate) {
        query += ' AND timestamp >= ?';
        params.push(filters.startDate);
    }
    
    if (filters.endDate) {
        query += ' AND timestamp <= ?';
        params.push(filters.endDate);
    }
    
    if (filters.purpose) {
        query += ' AND purpose = ?';
        params.push(filters.purpose);
    }
    
    if (filters.method) {
        query += ' AND method = ?';
        params.push(filters.method);
    }
    
    if (filters.status) {
        query += ' AND status = ?';
        params.push(filters.status);
    }
    
    query += ' ORDER BY timestamp DESC';
    
    if (filters.limit) {
        query += ' LIMIT ?';
        params.push(filters.limit);
    }
    
    const stmt = db.prepare(query);
    return stmt.all(...params);
}

function getStatistics() {
    if (!db) {
        console.warn('Database not initialized - returning empty statistics');
        return {
            total: 0,
            totalAmount: 0,
            today: 0,
            todayAmount: 0,
            byPurpose: [],
            byMethod: []
        };
    }
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString();
    
    const stats = {
        total: db.prepare('SELECT COUNT(*) as count FROM transactions').get(),
        totalAmount: db.prepare('SELECT SUM(amount) as total FROM transactions WHERE status = ?').get('completed'),
        today: db.prepare('SELECT COUNT(*) as count FROM transactions WHERE timestamp >= ?').get(todayStr),
        todayAmount: db.prepare('SELECT SUM(amount) as total FROM transactions WHERE timestamp >= ? AND status = ?').get(todayStr, 'completed'),
        byPurpose: db.prepare(`
            SELECT purpose, COUNT(*) as count, SUM(amount) as total 
            FROM transactions 
            WHERE status = ?
            GROUP BY purpose
        `).all('completed'),
        byMethod: db.prepare(`
            SELECT method, COUNT(*) as count, SUM(amount) as total 
            FROM transactions 
            WHERE status = ?
            GROUP BY method
        `).all('completed')
    };
    
    return {
        total: stats.total.count || 0,
        totalAmount: stats.totalAmount.total || 0,
        today: stats.today.count || 0,
        todayAmount: stats.todayAmount.total || 0,
        byPurpose: stats.byPurpose,
        byMethod: stats.byMethod
    };
}

function updateTransaction(reference, updates) {
    if (!db) {
        throw new Error('Database not initialized');
    }
    
    const fields = [];
    const values = [];
    
    if (updates.status) {
        fields.push('status = ?');
        values.push(updates.status);
    }
    
    if (updates.receiptSent !== undefined) {
        fields.push('receipt_sent = ?');
        values.push(updates.receiptSent ? 1 : 0);
    }
    
    if (fields.length === 0) {
        return null;
    }
    
    values.push(reference);
    
    const stmt = db.prepare(`UPDATE transactions SET ${fields.join(', ')} WHERE reference = ?`);
    stmt.run(...values);
    
    return getTransactionByReference(reference);
}

function getTransactionByReference(reference) {
    if (!db) {
        throw new Error('Database not initialized');
    }
    
    return db.prepare('SELECT * FROM transactions WHERE reference = ?').get(reference);
}

function getDatabase() {
    return db;
}

module.exports = {
    initDatabase,
    saveTransaction,
    getTransactions,
    getStatistics,
    updateTransaction,
    getTransactionByReference,
    generateReference,
    getDatabase
};

