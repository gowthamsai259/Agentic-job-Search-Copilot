import {
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Collection, Db, Document, MongoClient } from 'mongodb';

@Injectable()
export class MongoService implements OnModuleInit, OnModuleDestroy {
  private client!: MongoClient;
  private db!: Db;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const uri = this.config.get<string>('MONGO_URI') as string;
    this.client = new MongoClient(uri);
    await this.client.connect();
    this.db = this.client.db(this.config.get<string>('MONGO_DB') || 'job_copilot');
    await this.ensureIndexes();
  }

  async onModuleDestroy(): Promise<void> {
    await this.client?.close();
  }

  collection<T extends Document = Document>(name: string): Collection<T> {
    return this.db.collection<T>(name);
  }

  private async ensureIndexes(): Promise<void> {
    const jobs = this.db.collection('jobs_cache');
    await jobs.createIndex(
      { source: 1, externalId: 1 },
      { unique: true, name: 'source_externalId' },
    );
    await jobs.createIndex(
      { title: 'text', description: 'text', company: 'text', tags: 'text' },
      { name: 'job_text' },
    );
    await jobs.createIndex({ postedAt: -1 }, { name: 'postedAt' });

    const userJobs = this.db.collection('user_jobs');
    await userJobs.createIndex(
      { userId: 1, jobId: 1 },
      { unique: true, name: 'userId_jobId' },
    );
    await userJobs.createIndex({ userId: 1, status: 1 }, { name: 'userId_status' });
  }
}
