# Mosque Kiosk - Donations & Membership Payments

A self-service kiosk application built with Electron for processing donations and membership payments in a mosque. The application supports cash payments via Cashmatic and card payments via Payworld, with receipt printing and optional SMS/WhatsApp notifications.

## Features

- Purpose Selection: Sadaqah, Zakat, General Donation, Membership Fee
- Payment Processing: Support for Cashmatic (cash) and Payworld (card) payments
- Receipt Printing: Automatic thermal receipt printing after successful payment
- Notifications: Optional SMS/WhatsApp receipt delivery
- Control Panel: Local web-based dashboard for transaction management and reporting
- Multilingual: Support for English and Arabic
- Touch Optimized: Designed for vertical touchscreen (1080×1920)
- Kiosk Mode: Fullscreen kiosk mode with security features

## Requirements

- Node.js 16+ and npm
- Windows/Linux/macOS
- Cashmatic device (for cash payments)
- Payworld payment terminal (for card payments)
- Thermal printer (for receipts)
- Optional: SMS/WhatsApp API credentials (Twilio recommended)

## Installation

1. **Clone or download the project**
   ```bash
   cd kiosk-electron
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables** (create `.env` file)

   **For Test Mode (No Hardware):**
   ```env
   # Test Mode - All hardware disabled
   DB_ENABLED=false
   PAYMENT_ENABLED=false
   PRINTER_ENABLED=false
   NOTIFICATION_ENABLED=false
   ```

   **For Production (With Hardware):**
   ```env
   # Database
   DB_ENABLED=true

   # Payment Hardware
   PAYMENT_ENABLED=true
   CASHMATIC_ENABLED=true
   PAYWORLD_ENABLED=true

   # Payworld Configuration
   PAYWORLD_API_URL=https://api.payworld.com
   PAYWORLD_MERCHANT_ID=your_merchant_id
   PAYWORLD_API_KEY=your_api_key
   PAYWORLD_TERMINAL_ID=your_terminal_id

   # Printer Configuration
   PRINTER_ENABLED=true
   PRINTER_INTERFACE=tcp://192.168.1.100
   # or for Windows: printer:PrinterName

   # SMS Configuration (Twilio)
   NOTIFICATION_ENABLED=true
   SMS_ENABLED=true
   SMS_API_URL=https://api.twilio.com
   SMS_ACCOUNT_SID=your_account_sid
   SMS_AUTH_TOKEN=your_auth_token
   SMS_FROM_NUMBER=+1234567890

   # WhatsApp Configuration (Twilio)
   WHATSAPP_ENABLED=true
   WHATSAPP_ACCOUNT_SID=your_account_sid
   WHATSAPP_AUTH_TOKEN=your_auth_token
   WHATSAPP_FROM_NUMBER=whatsapp:+14155238886
   ```


4. **Configure payment integrations**
   - Update `src/payment/cashmatic.js` with actual Cashmatic SDK integration
   - Update `src/payment/payworld.js` with actual Payworld API integration
   - Update `src/receipt/printer.js` with your printer configuration

## Running the Application

### Test Mode (No Hardware Required)

For testing the UI without hardware connections:

**Windows PowerShell:**
```powershell
# Option 1: Use test script
.\test-mode.ps1

# Option 2: Set environment variables
$env:DB_ENABLED="false"
$env:PAYMENT_ENABLED="false"
$env:PRINTER_ENABLED="false"
$env:NOTIFICATION_ENABLED="false"
npm run dev
```

**Git Bash / Linux / Mac:**
```bash
DB_ENABLED=false PAYMENT_ENABLED=false PRINTER_ENABLED=false NOTIFICATION_ENABLED=false npm run dev
```

In test mode:
- Payments always succeed (mock mode)
- Receipt printing skipped (logged to console)
- Notifications skipped (logged to console)
- UI flow works completely
- Dashboard accessible at `http://localhost:3000/`

### Development Mode
```bash
npm run dev
```
This will start the app with DevTools open for debugging.

### Production Mode
```bash
npm start
```

### Control Panel
The control panel automatically starts on `http://localhost:3000` when the app runs. Access the dashboard at:
```
http://localhost:3000/
```

## Building for Distribution

### Windows
```bash
npm run build:win
```

### Linux
```bash
npm run build:linux
```

The built application will be in the `dist/` directory.

## Project Structure

```
kiosk-electron/
├── main.js                 # Electron main process
├── preload.js              # Secure IPC bridge
├── package.json            # Dependencies and scripts
├── renderer/               # Frontend files
│   ├── index.html          # Main UI
│   ├── styles.css          # Styles for vertical screen
│   └── app.js              # Frontend logic
├── src/
│   ├── database/           # Database module
│   │   └── transaction.js  # Transaction storage
│   ├── payment/            # Payment integrations
│   │   ├── cashmatic.js    # Cashmatic integration
│   │   └── payworld.js     # Payworld integration
│   ├── receipt/            # Receipt printing
│   │   └── printer.js      # Thermal printer module
│   ├── notification/       # Notifications
│   │   └── sms-whatsapp.js # SMS/WhatsApp module
│   └── control-panel/      # Admin dashboard
│       ├── server.js       # Express server
│       └── dashboard/      # Dashboard HTML/CSS/JS
│           └── dashboard.html
└── data/                   # Database files (created at runtime)
```

## Payment Flow

1. **Language Selection**: User selects English or Arabic
2. **Purpose Selection**: Choose donation type (Sadaqah, Zakat, etc.)
3. **Amount Selection**: Select preset amount or enter custom amount
4. **Payment Method**: Choose Cashmatic (cash) or Payworld (card)
5. **Payment Processing**: Wait for payment confirmation
6. **Phone Number** (Optional): Enter phone for SMS/WhatsApp receipt
7. **Success**: Receipt is printed and notification sent (if phone provided)

## Control Panel Features

- View all transactions with filtering
- Daily/weekly/monthly statistics
- Transaction reports
- Real-time updates
- Export capabilities (can be added)

## Hardware Integration

### Cashmatic
- Update `src/payment/cashmatic.js` with actual SDK
- Configure serial port or network connection
- Implement cash validation and change handling

### Payworld
- Configure API credentials in `.env`
- Update `src/payment/payworld.js` with actual API endpoints
- Test payment terminal connection

### Thermal Printer
- Configure printer type (EPSON, STAR, TANCA)
- Set printer interface (TCP/IP, USB, Serial)
- Test receipt printing

## Security Considerations

- All payment data is stored locally in SQLite database
- No sensitive data is exposed to renderer process
- Kiosk mode prevents user from accessing system
- Consider encryption for database in production
- Implement proper API key management

## Troubleshooting

### Payment not processing
- Check hardware connections
- Verify API credentials
- Check console logs for errors

### Printer not working
- Verify printer connection
- Check printer type configuration
- Test with `printTestReceipt()` function

### Control panel not accessible
- Check if port 3000 is available
- Verify server started successfully
- Check firewall settings

## Development Notes

- Payment integrations are currently in mock mode for development
- Replace mock implementations with actual SDK/API calls
- Test thoroughly with actual hardware before deployment
- Consider adding error recovery mechanisms
- Implement transaction retry logic

## License

MIT

## Support

For issues or questions, please contact the development team.

