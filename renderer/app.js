// Application State
let appState = {
    language: 'en',
    purpose: null,
    amount: null,
    paymentMethod: null,
    phoneNumber: null,
    transaction: null
};

// Translations
const translations = {
    en: {
        'select-purpose': 'Select Purpose',
        'sadaqah': 'Sadaqah',
        'zakat': 'Zakat',
        'general-donation': 'General Donation',
        'membership': 'Membership Fee',
        'select-amount': 'Select Amount',
        'custom-amount': 'Custom Amount',
        'use-amount': 'Use This Amount',
        'selected-amount': 'Selected Amount:',
        'proceed': 'Proceed to Payment',
        'back': 'Back',
        'select-payment-method': 'Select Payment Method',
        'purpose': 'Purpose:',
        'amount': 'Amount:',
        'cash-payment': 'Cash Payment',
        'card-payment': 'Card Payment',
        'cashmatic': 'Cashmatic',
        'payworld': 'Payworld',
        'processing-payment': 'Processing Payment...',
        'please-wait': 'Please wait while we process your payment',
        'receive-receipt': 'Receive Receipt via SMS/WhatsApp',
        'phone-optional': '(Optional) Enter your phone number to receive a receipt',
        'skip': 'Skip',
        'confirm': 'Confirm',
        'payment-successful': 'Payment Successful!',
        'reference': 'Reference:',
        'date': 'Date:',
        'receipt-printing': 'Your receipt is being printed...',
        'new-transaction': 'New Transaction',
        'payment-failed': 'Payment Failed',
        'retry': 'Retry',
        'start-over': 'Start Over'
    },
    ar: {
        'select-purpose': 'اختر الغرض',
        'sadaqah': 'صدقة',
        'zakat': 'زكاة',
        'general-donation': 'تبرع عام',
        'membership': 'رسوم العضوية',
        'select-amount': 'اختر المبلغ',
        'custom-amount': 'مبلغ مخصص',
        'use-amount': 'استخدم هذا المبلغ',
        'selected-amount': 'المبلغ المحدد:',
        'proceed': 'المتابعة إلى الدفع',
        'back': 'رجوع',
        'select-payment-method': 'اختر طريقة الدفع',
        'purpose': 'الغرض:',
        'amount': 'المبلغ:',
        'cash-payment': 'دفع نقدي',
        'card-payment': 'دفع بالبطاقة',
        'cashmatic': 'كاشماتيك',
        'payworld': 'باي وورلد',
        'processing-payment': 'جاري معالجة الدفع...',
        'please-wait': 'يرجى الانتظار أثناء معالجة الدفع',
        'receive-receipt': 'استلام الإيصال عبر الرسائل النصية / واتساب',
        'phone-optional': '(اختياري) أدخل رقم هاتفك لاستلام إيصال',
        'skip': 'تخطي',
        'confirm': 'تأكيد',
        'payment-successful': 'تم الدفع بنجاح!',
        'reference': 'المرجع:',
        'date': 'التاريخ:',
        'receipt-printing': 'جاري طباعة إيصالك...',
        'new-transaction': 'معاملة جديدة',
        'payment-failed': 'فشل الدفع',
        'retry': 'إعادة المحاولة',
        'start-over': 'ابدأ من جديد'
    }
};

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    updateUI();
});

// Language Selection
function selectLanguage(lang) {
    appState.language = lang;
    document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    document.documentElement.setAttribute('lang', lang);
    showScreen('purpose-screen');
    updateUI();
}

function goToLanguageSelector() {
    resetState();
    showScreen('language-selector');
}

// Purpose Selection
function selectPurpose(purpose) {
    appState.purpose = purpose;
    showScreen('amount-screen');
    updateUI();
}

function goToPurpose() {
    showScreen('purpose-screen');
}

// Amount Selection
function selectAmount(amount) {
    appState.amount = amount;
    updateAmountDisplay();
    updateProceedButton();
    
    // Visual feedback
    document.querySelectorAll('.btn-amount').forEach(btn => {
        btn.classList.remove('selected');
    });
    event.target.classList.add('selected');
}

function useCustomAmount() {
    const customAmount = parseFloat(document.getElementById('custom-amount').value);
    if (customAmount && customAmount > 0) {
        appState.amount = customAmount;
        updateAmountDisplay();
        updateProceedButton();
        
        // Clear preset selections
        document.querySelectorAll('.btn-amount').forEach(btn => {
            btn.classList.remove('selected');
        });
    } else {
        alert(translations[appState.language]['custom-amount'] + ' must be greater than 0');
    }
}

function updateAmountDisplay() {
    const display = document.getElementById('selected-amount');
    if (display && appState.amount) {
        display.textContent = `$${appState.amount.toFixed(2)}`;
    }
    
    const purposeDisplay = document.getElementById('selected-purpose-display');
    if (purposeDisplay && appState.purpose) {
        const purposeNames = {
            'sadaqah': translations[appState.language]['sadaqah'],
            'zakat': translations[appState.language]['zakat'],
            'donation': translations[appState.language]['general-donation'],
            'membership': translations[appState.language]['membership']
        };
        purposeDisplay.textContent = purposeNames[appState.purpose];
    }
}

function updateProceedButton() {
    const proceedBtn = document.getElementById('proceed-btn');
    if (proceedBtn) {
        proceedBtn.disabled = !appState.amount || appState.amount <= 0;
    }
}

function proceedToPayment() {
    if (appState.amount && appState.amount > 0) {
        // Update summary
        const purposeNames = {
            'sadaqah': translations[appState.language]['sadaqah'],
            'zakat': translations[appState.language]['zakat'],
            'donation': translations[appState.language]['general-donation'],
            'membership': translations[appState.language]['membership']
        };
        
        document.getElementById('summary-purpose').textContent = purposeNames[appState.purpose];
        document.getElementById('summary-amount').textContent = `$${appState.amount.toFixed(2)}`;
        
        showScreen('payment-method-screen');
    }
}

function goToAmount() {
    showScreen('amount-screen');
}

// Payment Method Selection
function selectPaymentMethod(method) {
    appState.paymentMethod = method;
    processPayment();
}

async function processPayment() {
    showScreen('processing-screen');
    
    const paymentData = {
        method: appState.paymentMethod,
        amount: appState.amount,
        purpose: appState.purpose,
        customAmount: appState.amount,
        phoneNumber: appState.phoneNumber
    };
    
    try {
        const result = await window.electronAPI.processPayment(paymentData);
        
        if (result.success) {
            appState.transaction = result.transaction;
            showSuccessScreen(result.transaction);
        } else {
            showErrorScreen(result.error);
        }
    } catch (error) {
        console.error('Payment error:', error);
        showErrorScreen(error.message || 'An unexpected error occurred');
    }
}

// Phone Number Screen
function showPhoneScreen() {
    showScreen('phone-screen');
}

function skipPhoneNumber() {
    appState.phoneNumber = null;
    processPayment();
}

function confirmPhoneNumber() {
    const phoneInput = document.getElementById('phone-number');
    appState.phoneNumber = phoneInput.value.trim() || null;
    processPayment();
}

// Success Screen
function showSuccessScreen(transaction) {
    document.getElementById('success-reference').textContent = transaction.reference || 'N/A';
    document.getElementById('success-amount').textContent = `$${transaction.amount.toFixed(2)}`;
    document.getElementById('success-date').textContent = new Date(transaction.timestamp).toLocaleString();
    
    showScreen('success-screen');
    
    // Auto return to start after 30 seconds
    setTimeout(() => {
        startOver();
    }, 30000);
}

// Error Screen
function showErrorScreen(errorMessage) {
    document.getElementById('error-message').textContent = errorMessage;
    showScreen('error-screen');
}

function retryPayment() {
    showScreen('payment-method-screen');
}

// Screen Management
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    
    const targetScreen = document.getElementById(screenId);
    if (targetScreen) {
        targetScreen.classList.add('active');
    }
}

// Update UI with translations
function updateUI() {
    document.querySelectorAll('[data-i18n]').forEach(element => {
        const key = element.getAttribute('data-i18n');
        if (translations[appState.language] && translations[appState.language][key]) {
            element.textContent = translations[appState.language][key];
        }
    });
}

// Reset State
function resetState() {
    appState = {
        language: appState.language || 'en',
        purpose: null,
        amount: null,
        paymentMethod: null,
        phoneNumber: null,
        transaction: null
    };
    
    // Clear inputs
    document.getElementById('custom-amount').value = '';
    document.getElementById('phone-number').value = '';
    
    // Clear selections
    document.querySelectorAll('.btn-amount').forEach(btn => {
        btn.classList.remove('selected');
    });
}

function startOver() {
    resetState();
    showScreen('language-selector');
    updateUI();
}

// Initialize with language selector
showScreen('language-selector');

