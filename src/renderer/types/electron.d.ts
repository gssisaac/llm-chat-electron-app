export enum MessageRole {
  USER = 'user',
  ASSISTANT = 'assistant',
}

export interface ChatRoom {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages?: ChatMessage[];
}

export interface ChatMessage {
  id: number;
  chatRoomId: string;
  role: MessageRole;
  content: string;
  createdAt: string;
}

export interface ElectronAPI {
  chatRooms: {
    getAll: () => Promise<ChatRoom[]>;
    getById: (id: string) => Promise<ChatRoom | null>;
    create: (data: { title: string }) => Promise<ChatRoom>;
    update: (id: string, data: { title?: string }) => Promise<ChatRoom | null>;
    delete: (id: string) => Promise<boolean>;
  };
  chatMessages: {
    getByChatRoomId: (chatRoomId: string) => Promise<ChatMessage[]>;
    delete: (id: number) => Promise<boolean>;
  };
  anthropic: {
    setApiKey: (apiKey: string) => Promise<{ success: boolean }>;
  };
  chat: {
    streamMessage: (chatRoomId: string, userMessage: string) => void;
    onStreamChunk: (callback: (chunk: string) => void) => void;
    onStreamComplete: (callback: () => void) => void;
    onStreamError: (callback: (error: string) => void) => void;
    removeAllListeners: (channel: string) => void;
  };
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
