import { Injectable, NotFoundException } from '@nestjs/common';

import { UserJobStatus } from '../common/types';
import { MongoService } from '../infra/mongo.service';
import { JobsService } from './jobs.service';

const USER_JOBS = 'user_jobs';

@Injectable()
export class UserJobsService {
  constructor(
    private readonly mongo: MongoService,
    private readonly jobs: JobsService,
  ) {}

  async setStatus(
    userId: string,
    jobId: string,
    status: UserJobStatus,
  ): Promise<{ jobId: string; status: UserJobStatus }> {
    const job = await this.jobs.getById(jobId);
    if (!job) {
      throw new NotFoundException('Job not found');
    }
    await this.mongo.collection(USER_JOBS).updateOne(
      { userId, jobId },
      {
        $set: {
          userId,
          jobId,
          status,
          jobSnapshot: job,
          updatedAt: new Date(),
        },
        $setOnInsert: { createdAt: new Date() },
      },
      { upsert: true },
    );
    return { jobId, status };
  }

  async remove(userId: string, jobId: string): Promise<void> {
    await this.mongo.collection(USER_JOBS).deleteOne({ userId, jobId });
  }

  async list(userId: string, status?: UserJobStatus): Promise<any[]> {
    const filter: Record<string, unknown> = { userId };
    if (status) filter.status = status;
    return this.mongo
      .collection(USER_JOBS)
      .find(filter, { projection: { _id: 0 } })
      .sort({ updatedAt: -1 })
      .toArray();
  }

  async stats(
    userId: string,
  ): Promise<{ saved: number; applied: number; total: number }> {
    const col = this.mongo.collection(USER_JOBS);
    const [saved, applied] = await Promise.all([
      col.countDocuments({ userId, status: 'saved' }),
      col.countDocuments({ userId, status: 'applied' }),
    ]);
    return { saved, applied, total: saved + applied };
  }
}
