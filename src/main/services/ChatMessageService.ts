import { ChatMessage, MessageRole } from '../entities/ChatMessage';

import { Repository } from 'typeorm';
import { getDataSource } from '../database';

export class ChatMessageService {
  private getRepository(): Repository<ChatMessage> {
    return getDataSource().getRepository(ChatMessage);
  }

  async getByChatRoomId(chatRoomId: string): Promise<ChatMessage[]> {
    return await this.getRepository().find({
      where: { chatRoomId },
      order: { createdAt: 'ASC' },
    });
  }

  async create(data: { chatRoomId: string; role: MessageRole; content: string }): Promise<ChatMessage> {
    const message = this.getRepository().create({
      chatRoomId: data.chatRoomId,
      role: data.role,
      content: data.content,
    });
    return await this.getRepository().save(message);
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.getRepository().delete(id);
    return (result.affected ?? 0) > 0;
  }

  async deleteByChatRoomId(chatRoomId: string): Promise<boolean> {
    const result = await this.getRepository().delete({ chatRoomId });
    return (result.affected ?? 0) > 0;
  }
}
