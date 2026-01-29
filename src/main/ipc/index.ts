import { IpcMainEvent, IpcMainInvokeEvent, ipcMain } from 'electron';

import { AnthropicService } from '../services/AnthropicService';
import { ChatMessageService } from '../services/ChatMessageService';
import { ChatRoomService } from '../services/ChatRoomService';

const chatRoomService = new ChatRoomService();
const chatMessageService = new ChatMessageService();
const anthropicService = new AnthropicService();

export function setupIpcHandlers(): void {
  // Chat Room operations
  ipcMain.handle('chatRooms:getAll', async () => {
    try {
      return await chatRoomService.getAll();
    } catch (error) {
      console.error('Error getting all chat rooms:', error);
      throw error;
    }
  });

  ipcMain.handle('chatRooms:getById', async (_event: IpcMainInvokeEvent, id: string) => {
    try {
      return await chatRoomService.getById(id);
    } catch (error) {
      console.error('Error getting chat room by ID:', error);
      throw error;
    }
  });

  ipcMain.handle('chatRooms:create', async (_event: IpcMainInvokeEvent, data: { title: string }) => {
    try {
      return await chatRoomService.create(data);
    } catch (error) {
      console.error('Error creating chat room:', error);
      throw error;
    }
  });

  ipcMain.handle('chatRooms:update', async (_event: IpcMainInvokeEvent, id: string, data: { title?: string }) => {
    try {
      return await chatRoomService.update(id, data);
    } catch (error) {
      console.error('Error updating chat room:', error);
      throw error;
    }
  });

  ipcMain.handle('chatRooms:delete', async (_event: IpcMainInvokeEvent, id: string) => {
    try {
      return await chatRoomService.delete(id);
    } catch (error) {
      console.error('Error deleting chat room:', error);
      throw error;
    }
  });

  // Chat Message operations
  ipcMain.handle('chatMessages:getByChatRoomId', async (_event: IpcMainInvokeEvent, chatRoomId: string) => {
    try {
      return await chatMessageService.getByChatRoomId(chatRoomId);
    } catch (error) {
      console.error('Error getting messages by chat room ID:', error);
      throw error;
    }
  });

  ipcMain.handle('chatMessages:delete', async (_event: IpcMainInvokeEvent, id: number) => {
    try {
      return await chatMessageService.delete(id);
    } catch (error) {
      console.error('Error deleting message:', error);
      throw error;
    }
  });

  // Anthropic API operations
  ipcMain.handle('anthropic:setApiKey', async (_event: IpcMainInvokeEvent, apiKey: string) => {
    try {
      anthropicService.setApiKey(apiKey);
      return { success: true };
    } catch (error) {
      console.error('Error setting API key:', error);
      throw error;
    }
  });

  // Stream message with SSE-like support
  ipcMain.on('chat:streamMessage', async (event: IpcMainEvent, chatRoomId: string, userMessage: string) => {
    try {
      const stream = anthropicService.streamMessage(chatRoomId, userMessage);
      
      for await (const chunk of stream) {
        event.reply('chat:streamChunk', chunk);
      }
      
      event.reply('chat:streamComplete');
    } catch (error) {
      console.error('Error streaming message:', error);
      event.reply('chat:streamError', error instanceof Error ? error.message : 'Unknown error');
    }
  });
}
