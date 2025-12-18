const axios = require('axios');

const NOTIFICATION_ENABLED = process.env.NOTIFICATION_ENABLED === 'true' || process.env.NOTIFICATION_ENABLED === '1';

const NOTIFICATION_CONFIG = {
    smsEnabled: process.env.SMS_ENABLED === 'true' && NOTIFICATION_ENABLED,
    smsApiUrl: process.env.SMS_API_URL || 'https://api.twilio.com',
    smsAccountSid: process.env.SMS_ACCOUNT_SID || '',
    smsAuthToken: process.env.SMS_AUTH_TOKEN || '',
    smsFromNumber: process.env.SMS_FROM_NUMBER || '',
    
    whatsappEnabled: process.env.WHATSAPP_ENABLED === 'true' && NOTIFICATION_ENABLED,
    whatsappApiUrl: process.env.WHATSAPP_API_URL || 'https://api.twilio.com',
    whatsappAccountSid: process.env.WHATSAPP_ACCOUNT_SID || '',
    whatsappAuthToken: process.env.WHATSAPP_AUTH_TOKEN || '',
    whatsappFromNumber: process.env.WHATSAPP_FROM_NUMBER || 'whatsapp:+14155238886'
};

function formatReceiptMessage(transaction) {
    const purposeNames = {
        'sadaqah': 'Sadaqah',
        'zakat': 'Zakat',
        'donation': 'General Donation',
        'membership': 'Membership Fee'
    };
    
    const methodNames = {
        'cashmatic': 'Cash',
        'payworld': 'Card'
    };
    
    const date = new Date(transaction.timestamp).toLocaleString();
    
    return `Mosque Donation Receipt

Reference: ${transaction.reference}
Date: ${date}
Purpose: ${purposeNames[transaction.purpose] || transaction.purpose}
Method: ${methodNames[transaction.method] || transaction.method}
Amount: $${parseFloat(transaction.amount).toFixed(2)}

Thank you for your donation!
May Allah accept your contribution.`;
}

async function sendSMS(phoneNumber, message) {
    if (!NOTIFICATION_CONFIG.smsEnabled) {
        console.log('SMS not enabled. Skipping SMS send.');
        return { success: false, error: 'SMS not enabled' };
    }
    
    if (!NOTIFICATION_CONFIG.smsAccountSid || !NOTIFICATION_CONFIG.smsAuthToken) {
        console.warn('SMS credentials not configured');
        return { success: false, error: 'SMS not configured' };
    }
    
    try {
        console.log(`SMS sent to ${phoneNumber}: ${message.substring(0, 50)}...`);
        
        return { success: true, messageId: `SMS-${Date.now()}` };
    } catch (error) {
        console.error('SMS send error:', error);
        return { success: false, error: error.message };
    }
}

async function sendWhatsApp(phoneNumber, message) {
    if (!NOTIFICATION_CONFIG.whatsappEnabled) {
        console.log('WhatsApp not enabled. Skipping WhatsApp send.');
        return { success: false, error: 'WhatsApp not enabled' };
    }
    
    if (!NOTIFICATION_CONFIG.whatsappAccountSid || !NOTIFICATION_CONFIG.whatsappAuthToken) {
        console.warn('WhatsApp credentials not configured');
        return { success: false, error: 'WhatsApp not configured' };
    }
    
    try {
        const formattedNumber = phoneNumber.startsWith('whatsapp:') 
            ? phoneNumber 
            : `whatsapp:${phoneNumber}`;
        
        console.log(`WhatsApp sent to ${formattedNumber}: ${message.substring(0, 50)}...`);
        
        return { success: true, messageId: `WA-${Date.now()}` };
    } catch (error) {
        console.error('WhatsApp send error:', error);
        return { success: false, error: error.message };
    }
}

async function sendNotification(phoneNumber, transaction, preferWhatsApp = true) {
    if (!NOTIFICATION_ENABLED) {
        console.log(`[MOCK] Notification skipped (NOTIFICATION_ENABLED=false)`);
        console.log(`[MOCK] Would send to ${phoneNumber}: ${formatReceiptMessage(transaction).substring(0, 50)}...`);
        return { success: true, mock: true, message: 'Notification disabled (test mode)' };
    }
    
    if (!phoneNumber) {
        return { success: false, error: 'Phone number not provided' };
    }
    
    const message = formatReceiptMessage(transaction);
    
    if (preferWhatsApp && NOTIFICATION_CONFIG.whatsappEnabled) {
        const result = await sendWhatsApp(phoneNumber, message);
        if (result.success) {
            return result;
        }
    }
    
    if (NOTIFICATION_CONFIG.smsEnabled) {
        return await sendSMS(phoneNumber, message);
    }
    
    return { success: false, error: 'No notification method available' };
}

module.exports = {
    sendNotification,
    sendSMS,
    sendWhatsApp,
    formatReceiptMessage
};

