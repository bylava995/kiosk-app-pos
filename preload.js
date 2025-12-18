const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Payment processing
  processPayment: (paymentData) => ipcRenderer.invoke('process-payment', paymentData),
  
  // Transaction queries
  getTransactions: (filters) => ipcRenderer.invoke('get-transactions', filters),
  getStats: () => ipcRenderer.invoke('get-stats'),
  
  // App info
  platform: process.platform,
  version: process.versions.electron
});

