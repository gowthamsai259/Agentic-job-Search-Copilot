import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqp from 'amqplib';

export const INGESTION_QUEUE = 'job_copilot.tasks';

@Injectable()
export class RabbitService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitService.name);
  private connection?: Awaited<ReturnType<typeof amqp.connect>>;
  private channel?: amqp.Channel;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const url = this.config.get<string>('RABBITMQ_URL') as string;
    try {
      const connection = await amqp.connect(url);
      const channel = await connection.createChannel();
      // Must match the ingestion worker's queue declaration (dead-letter args).
      await channel.assertExchange('dlx', 'direct', { durable: true });
      await channel.assertQueue(INGESTION_QUEUE, {
        durable: true,
        arguments: {
          'x-dead-letter-exchange': 'dlx',
          'x-dead-letter-routing-key': 'job_copilot.tasks.dead',
        },
      });
      this.connection = connection;
      this.channel = channel;
    } catch (err) {
      this.logger.warn(`RabbitMQ unavailable at startup: ${(err as Error).message}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.channel?.close().catch(() => undefined);
    await this.connection?.close().catch(() => undefined);
  }

  publish(queue: string, message: unknown): boolean {
    if (!this.channel) {
      this.logger.warn('Cannot publish: channel not ready');
      return false;
    }
    return this.channel.sendToQueue(
      queue,
      Buffer.from(JSON.stringify(message)),
      { persistent: true },
    );
  }

  requestIngestion(payload: Record<string, unknown> = {}): boolean {
    return this.publish(INGESTION_QUEUE, { type: 'ingest', ...payload });
  }
}
