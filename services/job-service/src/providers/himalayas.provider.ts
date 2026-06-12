import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';

import { NormalizedJob } from '../common/types';
import { JobProvider } from './job-provider.interface';
import { stripHtml } from './util';

interface HimalayasJob {
  guid?: string;
  title: string;
  companyName?: string;
  locationRestrictions?: string[];
  applicationLink?: string;
  description?: string;
  categories?: string[];
  pubDate?: number;
}

@Injectable()
export class HimalayasProvider implements JobProvider {
  readonly source = 'himalayas';
  private readonly logger = new Logger(HimalayasProvider.name);

  async fetch(): Promise<NormalizedJob[]> {
    try {
      const { data } = await axios.get('https://himalayas.app/jobs/api', {
        params: { limit: 50 },
        timeout: 15000,
      });
      const jobs: HimalayasJob[] = data?.jobs ?? [];
      return jobs.map((j, idx) => ({
        source: this.source,
        externalId: j.guid || `${idx}-${j.title}`,
        title: j.title,
        company: j.companyName || 'Unknown',
        location:
          j.locationRestrictions && j.locationRestrictions.length
            ? j.locationRestrictions.join(', ')
            : 'Remote',
        remote: true,
        url: j.applicationLink || 'https://himalayas.app/jobs',
        description: stripHtml(j.description || ''),
        tags: j.categories ?? [],
        salary: null,
        postedAt: j.pubDate ? new Date(j.pubDate * 1000).toISOString() : null,
        attribution: 'Jobs by Himalayas (https://himalayas.app)',
      }));
    } catch (err) {
      this.logger.warn(`Himalayas fetch failed: ${(err as Error).message}`);
      return [];
    }
  }
}
