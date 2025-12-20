const express = require('express');
const path = require('path');

let getTransactions, getStatistics;
try {
    const dbModule = require('../database/transaction');
    getTransactions = dbModule.getTransactions;
    getStatistics = dbModule.getStatistics;
} catch (error) {
    console.warn('Database module not available:', error.message);
    getTransactions = async () => [];
    getStatistics = async () => ({
        total: 0,
        totalAmount: 0,
        today: 0,
        todayAmount: 0,
        byPurpose: [],
        byMethod: []
    });
}

let server = null;

function startControlPanel(port = 3000) {
    const app = express();
    
    // Get host from environment or default to 0.0.0.0 for network access
    const host = process.env.CONTROL_PANEL_HOST || '0.0.0.0';
    const actualPort = process.env.CONTROL_PANEL_PORT ? parseInt(process.env.CONTROL_PANEL_PORT) : port;
    
    app.use(express.json());
    app.use(express.static(path.join(__dirname, 'dashboard')));
    
    app.get('/', (req, res) => {
        res.sendFile(path.join(__dirname, 'dashboard', 'dashboard.html'));
    });
    
    app.get('/api/transactions', async (req, res) => {
        try {
            const filters = {
                startDate: req.query.startDate,
                endDate: req.query.endDate,
                purpose: req.query.purpose,
                method: req.query.method,
                status: req.query.status,
                limit: req.query.limit ? parseInt(req.query.limit) : null
            };
            
            const transactions = getTransactions(filters);
            // Ensure we always return an array, even if getTransactions returns undefined
            res.json({ success: true, data: Array.isArray(transactions) ? transactions : [] });
        } catch (error) {
            console.error('Error fetching transactions:', error);
            console.error('Error stack:', error.stack);
            res.status(500).json({ success: false, error: error.message });
        }
    });
    
    app.get('/api/statistics', async (req, res) => {
        try {
            const stats = getStatistics();
            // Ensure we always return valid statistics object
            const defaultStats = {
                total: 0,
                totalAmount: 0,
                today: 0,
                todayAmount: 0,
                byPurpose: [],
                byMethod: []
            };
            res.json({ success: true, data: stats || defaultStats });
        } catch (error) {
            console.error('Error fetching statistics:', error);
            console.error('Error stack:', error.stack);
            res.status(500).json({ success: false, error: error.message });
        }
    });
    
    app.get('/api/reports/daily', async (req, res) => {
        try {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);
            
            const transactions = await getTransactions({
                startDate: today.toISOString(),
                endDate: tomorrow.toISOString()
            });
            
            const stats = await getStatistics();
            
            res.json({
                success: true,
                data: {
                    date: today.toISOString().split('T')[0],
                    transactions: transactions,
                    summary: {
                        total: stats.today,
                        totalAmount: stats.todayAmount
                    }
                }
            });
        } catch (error) {
            console.error('Error generating daily report:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });
    
    app.get('/api/devices/status', async (req, res) => {
        try {
            const deviceStatuses = {};
            
            // Get Cashmatic status
            try {
                const { getCashmaticStatus } = require('../payment/cashmatic');
                deviceStatuses.cashmatic = await getCashmaticStatus();
            } catch (error) {
                console.error('Error getting Cashmatic status:', error);
                deviceStatuses.cashmatic = {
                    name: 'Cashmatic',
                    connected: false,
                    ready: false,
                    status: 'error',
                    message: error.message || 'Unable to get status',
                    details: {}
                };
            }
            
            // Get Payworld status
            try {
                const { getPayworldStatus } = require('../payment/payworld');
                deviceStatuses.payworld = await getPayworldStatus();
            } catch (error) {
                console.error('Error getting Payworld status:', error);
                deviceStatuses.payworld = {
                    name: 'Payworld',
                    connected: false,
                    ready: false,
                    status: 'error',
                    message: error.message || 'Unable to get status',
                    details: {}
                };
            }
            
            // Get Printer status
            try {
                const { getPrinterStatus } = require('../receipt/printer');
                deviceStatuses.printer = await getPrinterStatus();
            } catch (error) {
                console.error('Error getting Printer status:', error);
                deviceStatuses.printer = {
                    name: 'Thermal Printer',
                    connected: false,
                    ready: false,
                    status: 'error',
                    message: error.message || 'Unable to get status',
                    details: {}
                };
            }
            
            // Get Database status
            try {
                const { getDatabase } = require('../database/transaction');
                const db = getDatabase();
                deviceStatuses.database = {
                    name: 'Database',
                    connected: db !== null,
                    ready: db !== null,
                    status: db !== null ? 'ready' : 'not_connected',
                    message: db !== null ? 'Database is connected' : 'Database not connected',
                    details: {}
                };
            } catch (error) {
                console.error('Error getting Database status:', error);
                deviceStatuses.database = {
                    name: 'Database',
                    connected: false,
                    ready: false,
                    status: 'error',
                    message: error.message || 'Unable to get status',
                    details: {}
                };
            }
            
            res.json({ success: true, data: deviceStatuses });
        } catch (error) {
            console.error('Error fetching device statuses:', error);
            res.status(500).json({ success: false, error: error.message });
        }
    });
    
    app.use((err, req, res, next) => {
        console.error('Unhandled error:', err);
        res.status(500).json({ success: false, error: err.message });
    });
    
    server = app.listen(actualPort, host, () => {
        const os = require('os');
        const networkInterfaces = os.networkInterfaces();
        let localIP = 'localhost';
        
        // Find first non-internal IPv4 address
        for (const interfaceName in networkInterfaces) {
            const addresses = networkInterfaces[interfaceName];
            for (const addr of addresses) {
                // Handle both 'IPv4' (string) and 4 (number) family formats
                const isIPv4 = addr.family === 'IPv4' || addr.family === 4;
                if (isIPv4 && !addr.internal) {
                    localIP = addr.address;
                    break;
                }
            }
            if (localIP !== 'localhost') break;
        }
        
        console.log(`Control Panel running at http://${host}:${actualPort}`);
        console.log(`Local access: http://localhost:${actualPort}/`);
        if (host === '0.0.0.0' && localIP !== 'localhost') {
            console.log(`Remote access: http://${localIP}:${actualPort}/`);
        }
    }).on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.error(`Port ${actualPort} is already in use. Please close the application using that port.`);
        } else if (err.code === 'EACCES') {
            console.error(`Permission denied. Try using a different port or run as administrator.`);
        } else {
            console.error('Server error:', err);
        }
        throw err;
    });
    
    return server;
}

function stopControlPanel() {
    if (server) {
        server.close();
        server = null;
        console.log('Control Panel stopped');
    }
}

module.exports = {
    startControlPanel,
    stopControlPanel
};

