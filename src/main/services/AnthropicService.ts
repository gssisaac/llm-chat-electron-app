import Anthropic from '@anthropic-ai/sdk';
import { ChatMessageService } from './ChatMessageService';
import { MessageRole } from '../entities/ChatMessage';

export class AnthropicService {
  private anthropic: Anthropic | null = null;
  private chatMessageService: ChatMessageService;
  private apiKey: string | undefined;

  constructor(apiKey?: string) {
    this.apiKey = apiKey;
    this.chatMessageService = new ChatMessageService();
    this.initializeAnthropic();
  }

  private initializeAnthropic() {
    const key = this.apiKey || process.env.ANTHROPIC_API_KEY;
    if (!key) {
      console.warn('AnthropicService: No API key provided. Set it via UI or ANTHROPIC_API_KEY env var.');
      return;
    }
    this.anthropic = new Anthropic({ apiKey: key });
  }

  setApiKey(apiKey: string) {
    this.apiKey = apiKey;
    this.anthropic = new Anthropic({ apiKey });
  }

  private ensureInitialized() {
    if (!this.anthropic) {
      // Try to re-initialize with env var if not set
      const key = this.apiKey || process.env.ANTHROPIC_API_KEY;
      if (!key) {
        throw new Error('Anthropic API key not set. Please set it via the settings dialog or ANTHROPIC_API_KEY environment variable.');
      }
      this.anthropic = new Anthropic({ apiKey: key });
    }
  }

  async *streamMessage(
    chatRoomId: string,
    userMessage: string,
    onChunk?: (chunk: string) => void
  ): AsyncGenerator<string, void, unknown> {
    // Ensure Anthropic client is initialized
    this.ensureInitialized();
    if (!this.anthropic) {
      throw new Error('Anthropic client not initialized');
    }

    // Save user message
    await this.chatMessageService.create({
      chatRoomId,
      role: MessageRole.USER,
      content: userMessage,
    });

    // Get conversation history
    const messages = await this.chatMessageService.getByChatRoomId(chatRoomId);
    
    // Convert to Anthropic format (exclude the just-added user message for the API call)
    const conversationMessages = messages
      .filter(m => m.role === MessageRole.USER || m.role === MessageRole.ASSISTANT)
      .map(m => ({
        role: m.role === MessageRole.USER ? 'user' : 'assistant',
        content: m.content,
      }));

    // Stream the response
    const stream = await this.anthropic.messages.stream({
      model: 'claude-3-5-haiku-20241022',
      max_tokens: 1024,
      messages: conversationMessages as Anthropic.MessageParam[],
    });

    let fullContent = '';

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        const chunk = event.delta.text;
        fullContent += chunk;
        if (onChunk) {
          onChunk(chunk);
        }
        yield chunk;
      }
    }

    // Save assistant message after streaming completes
    if (fullContent) {
      await this.chatMessageService.create({
        chatRoomId,
        role: MessageRole.ASSISTANT,
        content: fullContent,
      });
    }
  }
}
