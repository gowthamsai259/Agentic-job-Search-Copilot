import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';

import { NormalizedJob } from '../common/types';
import { JobProvider } from './job-provider.interface';
import { stripHtml } from './util';

interface ArbeitnowJob {
  slug: string;
  company_name: string;
  title: string;
  description: string;
  remote: boolean;
  url: string;
  tags?: string[];
  job_types?: string[];
  location?: string;
  created_at?: number;
}

@Injectable()
export class ArbeitnowProvider implements JobProvider {
  readonly source = 'arbeitnow';
  private readonly logger = new Logger(ArbeitnowProvider.name);

  async fetch(): Promise<NormalizedJob[]> {
    try {
      const { data } = await axios.get(
        'https://www.arbeitnow.com/api/job-board-api',
        { timeout: 15000 },
      );
      const jobs: ArbeitnowJob[] = data?.data ?? [];
      return jobs.map((j) => ({
        source: this.source,
        externalId: j.slug,
        title: j.title,
        company: j.company_name,
        location: j.location || (j.remote ? 'Remote' : 'Unknown'),
        remote: !!j.remote,
        url: j.url,
        description: stripHtml(j.description),
        tags: [...(j.tags ?? []), ...(j.job_types ?? [])],
        salary: null,
        postedAt: j.created_at
          ? new Date(j.created_at * 1000).toISOString()
          : null,
        attribution: 'Jobs by Arbeitnow (https://www.arbeitnow.com)',
      }));
    } catch (err) {
      this.logger.warn(`Arbeitnow fetch failed: ${(err as Error).message}`);
      return [];
    }
  }
}
