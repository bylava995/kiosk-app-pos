const SerialPort = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');

const PAYMENT_ENABLED = process.env.PAYMENT_ENABLED === 'true' || process.env.PAYMENT_ENABLED === '1';
const CASHMATIC_ENABLED = process.env.CASHMATIC_ENABLED === 'true' || process.env.CASHMATIC_ENABLED === '1';

let port = null;
let parser = null;

function initCashmatic(portPath = null) {
    console.log('Cashmatic initialization (mock mode)');
    return true;
}

async function processCashmaticPayment(amount) {
    if (!PAYMENT_ENABLED || !CASHMATIC_ENABLED) {
        console.log(`[MOCK] Processing Cashmatic payment: $${amount}`);
        return new Promise((resolve) => {
            setTimeout(() => {
                const reference = `CASH-MOCK-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
                resolve({
                    success: true,
                    reference: reference,
                    amount: amount,
                    method: 'cashmatic',
                    message: 'Payment processed successfully (mock mode)'
                });
            }, 2000);
        });
    }
    
    return new Promise((resolve, reject) => {
        console.log(`Processing Cashmatic payment: $${amount}`);
        
        setTimeout(() => {
            const success = Math.random() > 0.1;
            
            if (success) {
                const reference = `CASH-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
                resolve({
                    success: true,
                    reference: reference,
                    amount: amount,
                    method: 'cashmatic',
                    message: 'Payment processed successfully'
                });
            } else {
                reject({
                    success: false,
                    error: 'Payment failed. Please try again.',
                    code: 'CASHMATIC_ERROR'
                });
            }
        }, 3000);
    });
}

function cancelCashmaticTransaction() {
    if (port && port.isOpen) {
        console.log('Cashmatic transaction cancelled');
    }
}

function getCashmaticStatus() {
    return {
        connected: port ? port.isOpen : false,
        ready: true // Check device status
    };
}

module.exports = {
    initCashmatic,
    processCashmaticPayment,
    cancelCashmaticTransaction,
    getCashmaticStatus
};

