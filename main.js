require('dotenv').config();
const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const express = require('express');
const { initDatabase } = require('./src/database/transaction');
const { startControlPanel } = require('./src/control-panel/server');

console.log('\n=== Hardware Configuration ===');
console.log(`Database: ${process.env.DB_ENABLED === 'true' ? 'ENABLED' : 'DISABLED'}`);
console.log(`Payment: ${process.env.PAYMENT_ENABLED === 'true' ? 'ENABLED' : 'DISABLED'}`);
console.log(`Printer: ${process.env.PRINTER_ENABLED === 'true' ? 'ENABLED' : 'DISABLED'}`);
console.log(`Notifications: ${process.env.NOTIFICATION_ENABLED === 'true' ? 'ENABLED' : 'DISABLED'}`);
console.log('=============================\n');

// Keep a global reference of the window object
let mainWindow;
let controlPanelServer;

// Initialize database on startup
const DB_ENABLED = process.env.DB_ENABLED === 'true' || process.env.DB_ENABLED === '1' || process.env.USE_DATABASE === 'true' || process.env.USE_DATABASE === '1';

try {
    initDatabase(DB_ENABLED, app);  // Pass app instance for path resolution
    // Check if database was actually initialized
    const { getDatabase } = require('./src/database/transaction');
    if (getDatabase()) {
        console.log('Database initialized successfully');
    } else {
        if (DB_ENABLED) {
            console.error('FATAL: Database is required but failed to initialize');
            console.error('Please install better-sqlite3: npm install better-sqlite3');
            console.error('Or set DB_ENABLED=false to run without database');
            process.exit(1);
        } else {
            console.log('Running without database - transactions will not be persisted');
        }
    }
} catch (error) {
    if (DB_ENABLED) {
        console.error('FATAL: Database initialization failed:', error.message);
        console.error('Database is required but could not be initialized');
        process.exit(1);
    } else {
        console.error('Database initialization error:', error.message);
        console.log('App will continue but database features may not work');
    }
}

try {
    controlPanelServer = startControlPanel();
    console.log('Control Panel server started successfully');
} catch (error) {
    console.error('Control panel server failed to start:', error);
    console.error('Error details:', error.stack);
}

// Initialize payment devices
try {
    const { initCashmatic } = require('./src/payment/cashmatic');
    const { initPayworld } = require('./src/payment/payworld');
    const { initPrinter } = require('./src/receipt/printer');
    
    if (process.env.CASHMATIC_ENABLED === 'true' || process.env.CASHMATIC_ENABLED === '1') {
        initCashmatic();
    }
    
    if (process.env.PAYWORLD_ENABLED === 'true' || process.env.PAYWORLD_ENABLED === '1') {
        initPayworld();
    }
    
    if (process.env.PRINTER_ENABLED === 'true' || process.env.PRINTER_ENABLED === '1') {
        initPrinter();
    }
} catch (error) {
    console.error('Device initialization error:', error);
    console.log('App will continue but some devices may not work');
}

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  mainWindow = new BrowserWindow({
    width: 1080,
    height: 1920,
    fullscreen: true,
    kiosk: true,
    frame: false,
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false
    },
    icon: path.join(__dirname, 'assets', 'icon.png')
  });

  mainWindow.loadFile('renderer/index.html');

  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url !== mainWindow.webContents.getURL()) {
      event.preventDefault();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(() => {
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const { processCashmaticPayment } = require('./src/payment/cashmatic');
const { processPayworldPayment } = require('./src/payment/payworld');
const { printReceipt } = require('./src/receipt/printer');
const { sendNotification } = require('./src/notification/sms-whatsapp');
const { saveTransaction } = require('./src/database/transaction');

ipcMain.handle('process-payment', async (event, paymentData) => {
  try {
    const { method, amount, purpose, customAmount } = paymentData;
    const finalAmount = customAmount || amount;
    
    let paymentResult;
    
    if (method === 'cashmatic') {
      paymentResult = await processCashmaticPayment(finalAmount);
    } else if (method === 'payworld') {
      paymentResult = await processPayworldPayment(finalAmount);
    } else {
      throw new Error('Invalid payment method');
    }

    if (paymentResult.success) {
      const transaction = {
        amount: finalAmount,
        purpose: purpose,
        method: method,
        reference: paymentResult.reference,
        timestamp: new Date().toISOString(),
        status: 'completed'
      };
      
      const savedTransaction = await saveTransaction(transaction);
      
      const printResult = await printReceipt(savedTransaction);
      if (printResult.mock) {
        console.log('[TEST MODE] Receipt printing skipped');
      }
      
      if (paymentData.phoneNumber) {
        const notifyResult = await sendNotification(paymentData.phoneNumber, savedTransaction);
        if (notifyResult.mock) {
          console.log('[TEST MODE] Notification sending skipped');
        }
      }
      
      return {
        success: true,
        transaction: savedTransaction
      };
    } else {
      return {
        success: false,
        error: paymentResult.error
      };
    }
  } catch (error) {
    console.error('Payment processing error:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

ipcMain.handle('get-transactions', async (event, filters) => {
  const { getTransactions } = require('./src/database/transaction');
  return await getTransactions(filters);
});

ipcMain.handle('get-stats', async () => {
  const { getStatistics } = require('./src/database/transaction');
  return await getStatistics();
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (controlPanelServer) {
    controlPanelServer.close();
  }
});

const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

