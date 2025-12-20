const axios = require('axios');
const https = require('https');

const PAYMENT_ENABLED = process.env.PAYMENT_ENABLED === 'true' || process.env.PAYMENT_ENABLED === '1';
const CASHMATIC_ENABLED = process.env.CASHMATIC_ENABLED === 'true' || process.env.CASHMATIC_ENABLED === '1';

const CASHMATIC_CONFIG = {
    apiUrl: process.env.CASHMATIC_API_URL || '', // e.g., "https://192.168.1.100:50301"
    username: process.env.CASHMATIC_USERNAME || 'cashmatic',
    password: process.env.CASHMATIC_PASSWORD || 'admin',
    rejectUnauthorized: process.env.CASHMATIC_REJECT_UNAUTHORIZED !== 'true'
};

let authToken = null;
let tokenExpiry = null;
let activeTransactionId = null;
let isInitialized = false;

// Create axios instance with SSL configuration
const cashmaticAxios = axios.create({
    httpsAgent: new https.Agent({
        rejectUnauthorized: CASHMATIC_CONFIG.rejectUnauthorized
    }),
    timeout: 10000
});

async function login() {
    try {
        const response = await cashmaticAxios.post(
            `${CASHMATIC_CONFIG.apiUrl}/api/user/Login`,
            {
                username: CASHMATIC_CONFIG.username,
                password: CASHMATIC_CONFIG.password
            }
        );
        
        if (response.data && response.data.token) {
            authToken = response.data.token;
            // Token expires in 15 minutes, set expiry to 14 minutes for safety
            tokenExpiry = Date.now() + (14 * 60 * 1000);
            console.log('Cashmatic login successful');
            return true;
        }
        return false;
    } catch (error) {
        console.error('Cashmatic login error:', error.message);
        if (error.response) {
            console.error('Response status:', error.response.status);
            console.error('Response data:', error.response.data);
        }
        return false;
    }
}

async function renewToken() {
    try {
        const response = await cashmaticAxios.post(
            `${CASHMATIC_CONFIG.apiUrl}/api/user/RenewToken`,
            {},
            {
                headers: {
                    'Authorization': `Bearer ${authToken}`
                }
            }
        );
        
        if (response.data && response.data.token) {
            authToken = response.data.token;
            tokenExpiry = Date.now() + (14 * 60 * 1000);
            console.log('Cashmatic token renewed');
            return true;
        }
        return false;
    } catch (error) {
        console.error('Token renewal error:', error.message);
        // Try to login again
        return await login();
    }
}

async function ensureAuthenticated() {
    if (!authToken || (tokenExpiry && Date.now() >= tokenExpiry)) {
        return await login();
    }
    return true;
}

async function initCashmatic() {
    if (!PAYMENT_ENABLED || !CASHMATIC_ENABLED) {
        console.log('Cashmatic disabled - running in mock mode');
        isInitialized = false;
        return false;
    }
    
    if (!CASHMATIC_CONFIG.apiUrl) {
        console.warn('Cashmatic API URL not configured. Running in mock mode.');
        isInitialized = false;
        return false;
    }
    
    console.log(`Initializing Cashmatic API at: ${CASHMATIC_CONFIG.apiUrl}`);
    const result = await login();
    isInitialized = result;
    return result;
}

async function processCashmaticPayment(amount) {
    if (!PAYMENT_ENABLED || !CASHMATIC_ENABLED) {
        console.log(`[MOCK] Processing Cashmatic payment: $${amount}`);
        await new Promise(resolve => setTimeout(resolve, 2000));
        const reference = `CASH-MOCK-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        return {
            success: true,
            reference: reference,
            amount: amount,
            method: 'cashmatic',
            message: 'Payment processed successfully (mock mode)'
        };
    }
    
    if (!CASHMATIC_CONFIG.apiUrl) {
        console.warn('[MOCK] Cashmatic API URL not configured');
        await new Promise(resolve => setTimeout(resolve, 2000));
        const reference = `CASH-MOCK-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        return {
            success: true,
            reference: reference,
            amount: amount,
            method: 'cashmatic',
            message: 'Payment processed successfully (mock mode - no API URL)'
        };
    }
    
    try {
        // Ensure we're authenticated
        if (!await ensureAuthenticated()) {
            throw new Error('Failed to authenticate with Cashmatic device');
        }
        
        // Convert amount to cents
        const amountInCents = Math.round(parseFloat(amount) * 100);
        const reference = `CASH-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        
        console.log(`Starting Cashmatic payment: $${amount} (${amountInCents} cents)`);
        
        // Start payment transaction
        const startResponse = await cashmaticAxios.post(
            `${CASHMATIC_CONFIG.apiUrl}/api/transaction/StartPayment`,
            {
                reason: 'donation',
                reference: reference,
                amount: amountInCents,
                queueAllowed: true
            },
            {
                headers: {
                    'Authorization': `Bearer ${authToken}`,
                    'Content-Type': 'application/json'
                }
            }
        );
        
        if (startResponse.data && startResponse.data.errorCode !== undefined) {
            if (startResponse.data.errorCode !== 0) {
                throw new Error(`Cashmatic error: ${startResponse.data.errorCode} - ${startResponse.data.errorMessage || 'Unknown error'}`);
            }
        }
        
        activeTransactionId = startResponse.data?.id || null;
        
        // Poll for transaction completion
        // The device will accept cash and update the transaction status
        let completed = false;
        let attempts = 0;
        const maxAttempts = 60; // 60 seconds max wait
        
        while (!completed && attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second
            
            try {
                const statusResponse = await cashmaticAxios.post(
                    `${CASHMATIC_CONFIG.apiUrl}/api/device/ActiveTransaction`,
                    {},
                    {
                        headers: {
                            'Authorization': `Bearer ${authToken}`
                        }
                    }
                );
                
                const transaction = statusResponse.data;
                
                if (transaction && transaction.status) {
                    // Check if payment is complete
                    if (transaction.status === 'idle' || (transaction.inserted >= amountInCents && transaction.status === 'payment')) {
                        // Commit the payment
                        const commitResponse = await cashmaticAxios.post(
                            `${CASHMATIC_CONFIG.apiUrl}/api/transaction/CommitPayment`,
                            {},
                            {
                                headers: {
                                    'Authorization': `Bearer ${authToken}`
                                }
                            }
                        );
                        
                        if (commitResponse.data && commitResponse.data.errorCode === 0) {
                            completed = true;
                            activeTransactionId = null;
                            
                            return {
                                success: true,
                                reference: reference,
                                amount: amount,
                                method: 'cashmatic',
                                message: 'Payment processed successfully',
                                inserted: transaction.inserted ? transaction.inserted / 100 : amount, // Convert back to dollars
                                change: transaction.inserted && transaction.inserted > amountInCents ? (transaction.inserted - amountInCents) / 100 : 0
                            };
                        }
                    } else if (transaction.status === 'cancelling') {
                        throw new Error('Payment was cancelled');
                    }
                }
                
                attempts++;
            } catch (statusError) {
                // If status check fails, continue polling
                attempts++;
            }
        }
        
        if (!completed) {
            // Cancel the transaction if timeout
            await cancelCashmaticTransaction();
            throw new Error('Payment timeout - transaction cancelled');
        }
        
    } catch (error) {
        console.error('Cashmatic payment error:', error);
        
        // Try to cancel if there's an active transaction
        if (activeTransactionId) {
            await cancelCashmaticTransaction();
        }
        
        return {
            success: false,
            error: error.response?.data?.errorMessage || error.message || 'Payment processing failed',
            code: error.response?.data?.errorCode || 'CASHMATIC_ERROR'
        };
    }
}

async function cancelCashmaticTransaction() {
    if (!authToken) {
        return { success: false, error: 'Not authenticated' };
    }
    
    try {
        const response = await cashmaticAxios.post(
            `${CASHMATIC_CONFIG.apiUrl}/api/transaction/CancelPayment`,
            {},
            {
                headers: {
                    'Authorization': `Bearer ${authToken}`
                }
            }
        );
        
        activeTransactionId = null;
        return { success: true };
    } catch (error) {
        console.error('Cancel transaction error:', error);
        return { 
            success: false, 
            error: error.response?.data?.errorMessage || error.message 
        };
    }
}

async function getCashmaticStatus() {
    if (!CASHMATIC_ENABLED) {
        return {
            name: 'Cashmatic',
            connected: false,
            ready: false,
            status: 'disabled',
            message: 'Cashmatic is disabled',
            details: {}
        };
    }
    
    if (!CASHMATIC_CONFIG.apiUrl) {
        return {
            name: 'Cashmatic',
            connected: false,
            ready: false,
            status: 'not_configured',
            message: 'Cashmatic API URL not configured',
            details: {}
        };
    }
    
    if (!authToken || !isInitialized) {
        return {
            name: 'Cashmatic',
            connected: false,
            ready: false,
            status: 'not_authenticated',
            message: 'Not authenticated with device',
            details: {
                apiUrl: CASHMATIC_CONFIG.apiUrl
            }
        };
    }
    
    try {
        // Check if token needs renewal
        if (tokenExpiry && Date.now() >= tokenExpiry - 60000) { // Renew 1 minute before expiry
            await renewToken();
        }
        
        // Check device info to verify connection
        const response = await cashmaticAxios.post(
            `${CASHMATIC_CONFIG.apiUrl}/api/device/GetDeviceInfo`,
            {},
            {
                headers: {
                    'Authorization': `Bearer ${authToken}`
                }
            }
        );
        
        const deviceInfo = response.data;
        const isReady = deviceInfo?.functionalityCode === 1; // 1 = activated
        
        return {
            name: 'Cashmatic',
            connected: true,
            ready: isReady,
            status: isReady ? 'ready' : 'not_ready',
            message: isReady ? 'Device is ready' : deviceInfo?.functionalityMessage || 'Device not ready',
            details: {
                deviceName: deviceInfo?.deviceName,
                model: deviceInfo?.model,
                serialNumber: deviceInfo?.serialNumber,
                statusCode: deviceInfo?.statusCode,
                statusMessage: deviceInfo?.statusMessage,
                errorCode: deviceInfo?.errorCode,
                errorMessage: deviceInfo?.errorMessage,
                apiUrl: CASHMATIC_CONFIG.apiUrl
            }
        };
    } catch (error) {
        // Try to re-authenticate if token expired
        if (error.response?.status === 401) {
            const reauth = await login();
            if (reauth) {
                // Retry once
                try {
                    const retryResponse = await cashmaticAxios.post(
                        `${CASHMATIC_CONFIG.apiUrl}/api/device/GetDeviceInfo`,
                        {},
                        {
                            headers: {
                                'Authorization': `Bearer ${authToken}`
                            }
                        }
                    );
                    const deviceInfo = retryResponse.data;
                    return {
                        name: 'Cashmatic',
                        connected: true,
                        ready: deviceInfo?.functionalityCode === 1,
                        status: deviceInfo?.functionalityCode === 1 ? 'ready' : 'not_ready',
                        message: deviceInfo?.functionalityMessage || 'Device status unknown',
                        details: {
                            deviceName: deviceInfo?.deviceName,
                            model: deviceInfo?.model,
                            serialNumber: deviceInfo?.serialNumber
                        }
                    };
                } catch (retryError) {
                    // Fall through to error return
                }
            }
        }
        
        return {
            name: 'Cashmatic',
            connected: false,
            ready: false,
            status: 'error',
            message: error.response?.data?.errorMessage || error.message || 'Unable to connect to device',
            details: {
                apiUrl: CASHMATIC_CONFIG.apiUrl,
                error: error.message
            }
        };
    }
}

module.exports = {
    initCashmatic,
    processCashmaticPayment,
    cancelCashmaticTransaction,
    getCashmaticStatus
};
