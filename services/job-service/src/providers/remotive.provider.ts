import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';

import { NormalizedJob } from '../common/types';
import { JobProvider } from './job-provider.interface';
import { stripHtml } from './util';

interface RemotiveJob {
  id: number;
  title: string;
  company_name: string;
  candidate_required_location: string;
  url: string;
  description: string;
  tags?: string[];
  salary?: string;
  publication_date?: string;
}

@Injectable()
export class RemotiveProvider implements JobProvider {
  readonly source = 'remotive';
  private readonly logger = new Logger(RemotiveProvider.name);

  async fetch(query?: string): Promise<NormalizedJob[]> {
    try {
      const { data } = await axios.get('https://remotive.com/api/remote-jobs', {
        params: query ? { search: query } : undefined,
        timeout: 15000,
      });
      const jobs: RemotiveJob[] = data?.jobs ?? [];
      return jobs.map((j) => ({
        source: this.source,
        externalId: String(j.id),
        title: j.title,
        company: j.company_name,
        location: j.candidate_required_location || 'Remote',
        remote: true,
        url: j.url,
        description: stripHtml(j.description),
        tags: j.tags ?? [],
        salary: j.salary || null,
        postedAt: j.publication_date || null,
        attribution: 'Jobs by Remotive (https://remotive.com)',
      }));
    } catch (err) {
      this.logger.warn(`Remotive fetch failed: ${(err as Error).message}`);
      return [];
    }
  }
}
