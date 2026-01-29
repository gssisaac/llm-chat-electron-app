import { ChatRoom } from '../entities/ChatRoom';
import { Repository } from 'typeorm';
import { getDataSource } from '../database';
import { randomUUID } from 'crypto';

export class ChatRoomService {
  private getRepository(): Repository<ChatRoom> {
    return getDataSource().getRepository(ChatRoom);
  }

  async getAll(): Promise<ChatRoom[]> {
    return await this.getRepository().find({
      order: { updatedAt: 'DESC' },
    });
  }

  async getById(id: string): Promise<ChatRoom | null> {
    return await this.getRepository().findOne({ 
      where: { id },
      relations: ['messages'],
    });
  }

  async create(data: { title: string }): Promise<ChatRoom> {
    const room = this.getRepository().create({
      id: randomUUID(),
      title: data.title,
    });
    return await this.getRepository().save(room);
  }

  async update(id: string, data: { title?: string }): Promise<ChatRoom | null> {
    const room = await this.getById(id);
    if (!room) {
      return null;
    }

    if (data.title !== undefined) {
      room.title = data.title;
    }

    return await this.getRepository().save(room);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.getRepository().delete(id);
    return (result.affected ?? 0) > 0;
  }
}
