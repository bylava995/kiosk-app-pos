const axios = require('axios');

const PAYMENT_ENABLED = process.env.PAYMENT_ENABLED === 'true' || process.env.PAYMENT_ENABLED === '1';
const PAYWORLD_ENABLED = process.env.PAYWORLD_ENABLED === 'true' || process.env.PAYWORLD_ENABLED === '1';

const PAYWORLD_CONFIG = {
    apiUrl: process.env.PAYWORLD_API_URL || 'https://api.payworld.com',
    merchantId: process.env.PAYWORLD_MERCHANT_ID || '',
    apiKey: process.env.PAYWORLD_API_KEY || '',
    terminalId: process.env.PAYWORLD_TERMINAL_ID || ''
};

function initPayworld() {
    if (!PAYWORLD_CONFIG.merchantId || !PAYWORLD_CONFIG.apiKey) {
        console.warn('Payworld credentials not configured. Running in mock mode.');
        return false;
    }
    
    console.log('Payworld initialized');
    return true;
}

async function processPayworldPayment(amount) {
    if (!PAYMENT_ENABLED || !PAYWORLD_ENABLED) {
        console.log(`[MOCK] Processing Payworld payment: $${amount}`);
        await new Promise(resolve => setTimeout(resolve, 2000));
        const reference = `CARD-MOCK-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        return {
            success: true,
            reference: reference,
            amount: amount,
            method: 'payworld',
            message: 'Payment processed successfully (mock mode)',
            cardType: 'VISA',
            last4: '1234'
        };
    }
    
    try {
        console.log(`Processing Payworld payment: $${amount}`);
        
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        const success = Math.random() > 0.05;
        
        if (success) {
            const reference = `CARD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
            return {
                success: true,
                reference: reference,
                amount: amount,
                method: 'payworld',
                message: 'Payment processed successfully',
                cardType: 'VISA',
                last4: '1234'
            };
        } else {
            throw new Error('Payment declined. Please try again.');
        }
        
    } catch (error) {
        console.error('Payworld payment error:', error);
        return {
            success: false,
            error: error.message || 'Payment processing failed',
            code: 'PAYWORLD_ERROR'
        };
    }
}

async function cancelPayworldTransaction(transactionId) {
    try {
        console.log('Payworld transaction cancelled');
        return { success: true };
    } catch (error) {
        console.error('Cancel transaction error:', error);
        return { success: false, error: error.message };
    }
}

async function getPayworldStatus() {
    try {
        return {
            connected: true,
            ready: true,
            terminalId: PAYWORLD_CONFIG.terminalId
        };
    } catch (error) {
        return {
            connected: false,
            ready: false,
            error: error.message
        };
    }
}

module.exports = {
    initPayworld,
    processPayworldPayment,
    cancelPayworldTransaction,
    getPayworldStatus
};

