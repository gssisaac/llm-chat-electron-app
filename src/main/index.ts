import 'reflect-metadata';

import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

import { BrowserWindow, app } from 'electron';

import { initializeDatabase } from './database';
import { setupIpcHandlers } from './ipc';

// Load .env file from project root
// Try multiple possible paths
console.log('Current __dirname:', __dirname);
console.log('Current process.cwd():', process.cwd());

const possibleEnvPaths = [
  path.join(__dirname, '../../.env'), // Development: dist/main -> root
  path.join(process.cwd(), '.env'), // Current working directory
  path.join(__dirname, '../../../.env'), // Alternative dev path
];

let envLoaded = false;
let loadedPath = '';
for (const envPath of possibleEnvPaths) {
  console.log('Checking for .env at:', envPath, 'exists:', fs.existsSync(envPath));
  if (fs.existsSync(envPath)) {
    const envResult = dotenv.config({ path: envPath });
    if (!envResult.error) {
      console.log('✓ Loaded .env file from:', envPath);
      envLoaded = true;
      loadedPath = envPath;
      break;
    } else {
      console.error('Error loading .env from', envPath, ':', envResult.error);
    }
  }
}

if (!envLoaded) {
  console.warn('⚠ Warning: Could not find .env file in any of these locations:', possibleEnvPaths);
}

// Log API key status
console.log('Environment variables after loading:', {
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY ? process.env.ANTHROPIC_API_KEY.substring(0, 20) + '...' : 'NOT FOUND',
  allKeys: Object.keys(process.env).filter(k => k.includes('ANTHROPIC') || k.includes('API'))
});

let mainWindow: BrowserWindow | null = null;

async function createWindow() {
  const isDev = !app.isPackaged;
  
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    show: false, // Don't show until ready
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: isDev ? false : true, // Disable web security in dev for CORS, enable in production
    },
  });

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    console.log('Window shown');
  });

  // Handle navigation errors
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    console.error('Failed to load:', errorCode, errorDescription, validatedURL);
  });

  // Log when page loads
  mainWindow.webContents.on('did-finish-load', () => {
    console.log('Page finished loading');
  });

  // Log console messages from renderer
  mainWindow.webContents.on('console-message', (event, level, message) => {
    console.log(`[Renderer ${level}]:`, message);
  });

  // Load the app
  console.log('Environment:', { isDev, NODE_ENV: process.env.NODE_ENV, isPackaged: app.isPackaged });
  
  if (isDev) {
    const devUrl = 'http://localhost:5173';
    console.log('Loading dev URL:', devUrl);
    
    try {
      await mainWindow.loadURL(devUrl);
      console.log('URL loaded successfully');
    } catch (err) {
      console.error('Error loading URL:', err);
      // Retry after a short delay
      setTimeout(async () => {
        try {
          await mainWindow?.loadURL(devUrl);
          console.log('Retry successful');
        } catch (retryErr) {
          console.error('Retry failed:', retryErr);
        }
      }, 2000);
    }
    
    mainWindow.webContents.openDevTools();
  } else {
    const filePath = path.join(__dirname, '../renderer/index.html');
    console.log('Loading file:', filePath);
    try {
      await mainWindow.loadFile(filePath);
    } catch (err) {
      console.error('Error loading file:', err);
    }
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  // Initialize database
  await initializeDatabase();
  
  // Setup IPC handlers
  setupIpcHandlers();
  
  // Create window
  await createWindow();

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
