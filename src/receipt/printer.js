const { ThermalPrinter, PrinterTypes, CharacterSet, BreakLine } = require('node-thermal-printer');
const path = require('path');

const PRINTER_ENABLED = process.env.PRINTER_ENABLED === 'true' || process.env.PRINTER_ENABLED === '1';

let printer = null;

function initPrinter() {
    try {
        printer = new ThermalPrinter({
            type: PrinterTypes.EPSON,
            interface: process.env.PRINTER_INTERFACE || 'tcp://192.168.1.100',
            characterSet: CharacterSet.PC852_LATIN2,
            removeSpecialCharacters: false,
            lineCharacter: "=",
            breakLine: BreakLine.WORD,
            options: {
                timeout: 5000
            }
        });
        
        console.log('Printer initialized');
        return true;
    } catch (error) {
        console.error('Printer initialization error:', error);
        return false;
    }
}

async function printReceipt(transaction) {
    if (!PRINTER_ENABLED) {
        console.log(`[MOCK] Receipt printing skipped (PRINTER_ENABLED=false)`);
        console.log(`[MOCK] Receipt details: Reference ${transaction.reference}, Amount $${transaction.amount}`);
        return { success: true, mock: true, message: 'Receipt printing disabled (test mode)' };
    }
    
    try {
        if (!printer) {
            if (!initPrinter()) {
                console.warn('Printer not available. Receipt not printed.');
                return { success: false, error: 'Printer not available' };
            }
        }
        
        printer.clear();
        
        printer.alignCenter();
        printer.setTextSize(1, 1);
        printer.println('MOSQUE DONATION KIOSK');
        printer.drawLine();
        printer.newLine();
        
        printer.alignLeft();
        printer.setTextNormal();
        printer.println('Transaction Receipt');
        printer.drawLine();
        printer.newLine();
        
        printer.tableCustom([
            { text: 'Reference:', align: 'LEFT', width: 0.5 },
            { text: transaction.reference, align: 'LEFT', width: 0.5 }
        ]);
        
        printer.tableCustom([
            { text: 'Date:', align: 'LEFT', width: 0.5 },
            { text: new Date(transaction.timestamp).toLocaleString(), align: 'LEFT', width: 0.5 }
        ]);
        
        printer.newLine();
        printer.drawLine();
        
        const purposeNames = {
            'sadaqah': 'Sadaqah',
            'zakat': 'Zakat',
            'donation': 'General Donation',
            'membership': 'Membership Fee'
        };
        
        printer.tableCustom([
            { text: 'Purpose:', align: 'LEFT', width: 0.5 },
            { text: purposeNames[transaction.purpose] || transaction.purpose, align: 'LEFT', width: 0.5 }
        ]);
        
        const methodNames = {
            'cashmatic': 'Cash (Cashmatic)',
            'payworld': 'Card (Payworld)'
        };
        
        printer.tableCustom([
            { text: 'Method:', align: 'LEFT', width: 0.5 },
            { text: methodNames[transaction.method] || transaction.method, align: 'LEFT', width: 0.5 }
        ]);
        
        printer.newLine();
        printer.drawLine();
        
        printer.alignCenter();
        printer.setTextSize(2, 2);
        printer.println(`Amount: $${parseFloat(transaction.amount).toFixed(2)}`);
        printer.newLine();
        
        printer.setTextNormal();
        printer.alignCenter();
        printer.drawLine();
        printer.println('Thank you for your donation!');
        printer.println('May Allah accept your contribution.');
        printer.newLine();
        printer.newLine();
        printer.newLine();
        
        printer.cut();
        
        await printer.execute();
        
        console.log('Receipt printed successfully');
        return { success: true };
        
    } catch (error) {
        console.error('Print error:', error);
        return { success: false, error: error.message };
    }
}

async function printTestReceipt() {
    const testTransaction = {
        reference: 'TEST-001',
        amount: 100.00,
        purpose: 'donation',
        method: 'cashmatic',
        timestamp: new Date().toISOString()
    };
    
    return await printReceipt(testTransaction);
}

async function getPrinterStatus() {
    if (!PRINTER_ENABLED) {
        return {
            name: 'Thermal Printer',
            connected: false,
            ready: false,
            status: 'disabled',
            message: 'Printer is disabled',
            details: {}
        };
    }
    
    const printerInterface = process.env.PRINTER_INTERFACE || 'tcp://192.168.1.100';
    
    if (!printer) {
        return {
            name: 'Thermal Printer',
            connected: false,
            ready: false,
            status: 'not_initialized',
            message: 'Printer not initialized',
            details: {
                interface: printerInterface
            }
        };
    }
    
    try {
        // Try to get printer status (this is a simple check)
        // For network printers, we could ping the IP
        // For USB printers, we check if the printer object exists
        
        return {
            name: 'Thermal Printer',
            connected: true,
            ready: true,
            status: 'ready',
            message: 'Printer is ready',
            details: {
                interface: printerInterface,
                type: 'EPSON Thermal'
            }
        };
    } catch (error) {
        return {
            name: 'Thermal Printer',
            connected: false,
            ready: false,
            status: 'error',
            message: error.message || 'Printer error',
            details: {
                interface: printerInterface,
                error: error.message
            }
        };
    }
}

module.exports = {
    initPrinter,
    printReceipt,
    printTestReceipt,
    getPrinterStatus
};

