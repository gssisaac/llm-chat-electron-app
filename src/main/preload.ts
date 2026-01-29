import { IpcRendererEvent, contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Chat Room operations
  chatRooms: {
    getAll: () => ipcRenderer.invoke('chatRooms:getAll'),
    getById: (id: string) => ipcRenderer.invoke('chatRooms:getById', id),
    create: (data: { title: string }) => ipcRenderer.invoke('chatRooms:create', data),
    update: (id: string, data: { title?: string }) => ipcRenderer.invoke('chatRooms:update', id, data),
    delete: (id: string) => ipcRenderer.invoke('chatRooms:delete', id),
  },
  // Chat Message operations
  chatMessages: {
    getByChatRoomId: (chatRoomId: string) => ipcRenderer.invoke('chatMessages:getByChatRoomId', chatRoomId),
    delete: (id: number) => ipcRenderer.invoke('chatMessages:delete', id),
  },
  // Anthropic API operations
  anthropic: {
    setApiKey: (apiKey: string) => ipcRenderer.invoke('anthropic:setApiKey', apiKey),
  },
  // Streaming operations
  chat: {
    streamMessage: (chatRoomId: string, userMessage: string) => {
      ipcRenderer.send('chat:streamMessage', chatRoomId, userMessage);
    },
    onStreamChunk: (callback: (chunk: string) => void) => {
      ipcRenderer.on('chat:streamChunk', (_event: IpcRendererEvent, chunk: string) => callback(chunk));
    },
    onStreamComplete: (callback: () => void) => {
      ipcRenderer.on('chat:streamComplete', (_event: IpcRendererEvent) => callback());
    },
    onStreamError: (callback: (error: string) => void) => {
      ipcRenderer.on('chat:streamError', (_event: IpcRendererEvent, error: string) => callback(error));
    },
    removeAllListeners: (channel: string) => {
      ipcRenderer.removeAllListeners(channel);
    },
  },
});
