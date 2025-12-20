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
    
    // Check if credentials are configured
    if (!PAYWORLD_CONFIG.merchantId || !PAYWORLD_CONFIG.apiKey) {
        console.warn('[MOCK] Payworld credentials not configured. Running in mock mode.');
        await new Promise(resolve => setTimeout(resolve, 2000));
        const reference = `CARD-MOCK-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        return {
            success: true,
            reference: reference,
            amount: amount,
            method: 'payworld',
            message: 'Payment processed successfully (mock mode - no credentials)',
            cardType: 'VISA',
            last4: '1234'
        };
    }
    
    try {
        console.log(`Processing Payworld payment: $${amount}`);
        
        // Real API call to Payworld
        const response = await axios.post(
            `${PAYWORLD_CONFIG.apiUrl}/api/v1/payment/process`,
            {
                merchantId: PAYWORLD_CONFIG.merchantId,
                terminalId: PAYWORLD_CONFIG.terminalId,
                amount: parseFloat(amount).toFixed(2),
                currency: 'USD',
                transactionType: 'SALE',
                timestamp: new Date().toISOString()
            },
            {
                headers: {
                    'Authorization': `Bearer ${PAYWORLD_CONFIG.apiKey}`,
                    'Content-Type': 'application/json',
                    'X-Merchant-Id': PAYWORLD_CONFIG.merchantId
                },
                timeout: 30000 // 30 second timeout
            }
        );
        
        if (response.data && response.data.success) {
            return {
                success: true,
                reference: response.data.transactionId || response.data.reference || `CARD-${Date.now()}`,
                amount: amount,
                method: 'payworld',
                message: response.data.message || 'Payment processed successfully',
                cardType: response.data.cardType || 'UNKNOWN',
                last4: response.data.last4 || '****',
                authCode: response.data.authCode
            };
        } else {
            throw new Error(response.data?.error || response.data?.message || 'Payment failed');
        }
        
    } catch (error) {
        console.error('Payworld payment error:', error);
        
        // If it's an axios error, extract more details
        if (error.response) {
            const errorMsg = error.response.data?.message || error.response.data?.error || error.message;
            return {
                success: false,
                error: errorMsg,
                code: error.response.data?.code || 'PAYWORLD_ERROR',
                statusCode: error.response.status
            };
        }
        
        return {
            success: false,
            error: error.message || 'Payment processing failed',
            code: 'PAYWORLD_ERROR'
        };
    }
}

async function cancelPayworldTransaction(transactionId) {
    if (!PAYWORLD_CONFIG.merchantId || !PAYWORLD_CONFIG.apiKey) {
        console.log('[MOCK] Payworld transaction cancelled (mock mode)');
        return { success: true };
    }
    
    try {
        console.log(`Cancelling Payworld transaction: ${transactionId}`);
        
        const response = await axios.post(
            `${PAYWORLD_CONFIG.apiUrl}/api/v1/payment/cancel`,
            {
                merchantId: PAYWORLD_CONFIG.merchantId,
                terminalId: PAYWORLD_CONFIG.terminalId,
                transactionId: transactionId
            },
            {
                headers: {
                    'Authorization': `Bearer ${PAYWORLD_CONFIG.apiKey}`,
                    'Content-Type': 'application/json'
                },
                timeout: 10000
            }
        );
        
        return { 
            success: response.data?.success || true,
            message: response.data?.message || 'Transaction cancelled'
        };
    } catch (error) {
        console.error('Cancel transaction error:', error);
        return { 
            success: false, 
            error: error.response?.data?.message || error.message 
        };
    }
}

async function getPayworldStatus() {
    try {
        // If credentials not configured, return mock status
        if (!PAYWORLD_CONFIG.merchantId || !PAYWORLD_CONFIG.apiKey) {
            return {
                name: 'Payworld',
                connected: false,
                ready: false,
                status: 'not_configured',
                message: 'Payworld credentials not configured',
                details: {}
            };
        }
        
        // Try to check terminal status via API
        try {
            const response = await axios.get(
                `${PAYWORLD_CONFIG.apiUrl}/api/v1/terminal/status`,
                {
                    headers: {
                        'Authorization': `Bearer ${PAYWORLD_CONFIG.apiKey}`,
                        'X-Merchant-Id': PAYWORLD_CONFIG.merchantId
                    },
                    params: {
                        terminalId: PAYWORLD_CONFIG.terminalId
                    },
                    timeout: 5000
                }
            );
            
            const isReady = response.data?.ready || true;
            
            return {
                name: 'Payworld',
                connected: true,
                ready: isReady,
                status: isReady ? 'ready' : 'not_ready',
                message: isReady ? 'Terminal is ready' : 'Terminal not ready',
                details: {
                    terminalId: PAYWORLD_CONFIG.terminalId,
                    status: response.data?.status || 'online',
                    apiUrl: PAYWORLD_CONFIG.apiUrl
                }
            };
        } catch (apiError) {
            // If status check fails, assume device might be offline but configured
            return {
                name: 'Payworld',
                connected: false,
                ready: false,
                status: 'error',
                message: apiError.response?.data?.message || 'Unable to reach terminal',
                details: {
                    terminalId: PAYWORLD_CONFIG.terminalId,
                    apiUrl: PAYWORLD_CONFIG.apiUrl,
                    error: apiError.message
                }
            };
        }
    } catch (error) {
        return {
            name: 'Payworld',
            connected: false,
            ready: false,
            status: 'error',
            message: error.message || 'Unknown error',
            details: {
                error: error.message
            }
        };
    }
}

module.exports = {
    initPayworld,
    processPayworldPayment,
    cancelPayworldTransaction,
    getPayworldStatus
};

