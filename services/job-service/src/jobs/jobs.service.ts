import { Inject, Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

import { JobSearchParams, NormalizedJob } from '../common/types';
import { MongoService } from '../infra/mongo.service';
import { RabbitService } from '../infra/rabbit.service';
import { RedisService } from '../infra/redis.service';
import { JOB_PROVIDERS, JobProvider } from '../providers/job-provider.interface';

const SEARCH_CACHE_TTL = 120; // seconds
const JOBS_COLLECTION = 'jobs_cache';

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly mongo: MongoService,
    private readonly redis: RedisService,
    private readonly rabbit: RabbitService,
    @Inject(JOB_PROVIDERS) private readonly providers: JobProvider[],
  ) {}

  private cacheKey(params: JobSearchParams): string {
    const norm = JSON.stringify({
      q: (params.query || '').toLowerCase().trim(),
      loc: (params.location || '').toLowerCase().trim(),
      tags: (params.tags || []).map((t) => t.toLowerCase()).sort(),
      remote: params.remote ?? null,
      limit: params.limit ?? 20,
      offset: params.offset ?? 0,
    });
    return `jobsearch:${crypto.createHash('sha1').update(norm).digest('hex')}`;
  }

  async search(params: JobSearchParams): Promise<NormalizedJob[]> {
    const key = this.cacheKey(params);
    const cached = await this.redis.getJson<NormalizedJob[]>(key);
    if (cached) {
      return cached;
    }

    let results = await this.queryCache(params);

    // MVP fallback: if our cache has nothing yet, pull live and seed the store.
    if (results.length === 0) {
      this.logger.log('jobs_cache empty for query; pulling live from providers');
      await this.ingestAll(params.query);
      this.rabbit.requestIngestion({ query: params.query ?? null });
      results = await this.queryCache(params);
    }

    await this.redis.setJson(key, results, SEARCH_CACHE_TTL);
    return results;
  }

  private async queryCache(params: JobSearchParams): Promise<NormalizedJob[]> {
    const filter: Record<string, unknown> = {};
    if (params.query) {
      filter.$text = { $search: params.query };
    }
    if (params.remote !== undefined) {
      filter.remote = params.remote;
    }
    if (params.location) {
      filter.location = { $regex: params.location, $options: 'i' };
    }
    if (params.tags && params.tags.length) {
      filter.tags = { $in: params.tags.map((t) => new RegExp(t, 'i')) };
    }

    const docs = await this.mongo
      .collection(JOBS_COLLECTION)
      .find(filter, { projection: { _id: 0, embedding: 0 } })
      .sort(params.query ? {} : { postedAt: -1 })
      .skip(params.offset ?? 0)
      .limit(params.limit ?? 20)
      .toArray();

    return docs.map((d: any) => ({ ...d, id: `${d.source}:${d.externalId}` }));
  }

  /** Pull from all providers and upsert into the cache. Used by MVP fallback. */
  async ingestAll(query?: string): Promise<number> {
    const collection = this.mongo.collection(JOBS_COLLECTION);
    let upserts = 0;
    const batches = await Promise.all(
      this.providers.map((p) => p.fetch(query).catch(() => [])),
    );
    for (const batch of batches) {
      for (const job of batch) {
        await collection.updateOne(
          { source: job.source, externalId: job.externalId },
          { $set: { ...job, ingestedAt: new Date() } },
          { upsert: true },
        );
        upserts += 1;
      }
    }
    this.logger.log(`Ingested/updated ${upserts} jobs`);
    return upserts;
  }

  async getById(jobId: string): Promise<NormalizedJob | null> {
    const [source, ...rest] = jobId.split(':');
    const externalId = rest.join(':');
    return this.mongo
      .collection(JOBS_COLLECTION)
      .findOne(
        { source, externalId },
        { projection: { _id: 0, embedding: 0 } },
      ) as unknown as Promise<NormalizedJob | null>;
  }
}
