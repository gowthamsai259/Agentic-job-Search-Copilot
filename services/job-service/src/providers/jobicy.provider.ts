import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';

import { NormalizedJob } from '../common/types';
import { JobProvider } from './job-provider.interface';
import { stripHtml } from './util';

interface JobicyJob {
  id: number;
  url: string;
  jobTitle: string;
  companyName: string;
  jobGeo?: string;
  jobLevel?: string;
  jobExcerpt?: string;
  jobDescription?: string;
  jobIndustry?: string[];
  jobType?: string[];
  annualSalaryMin?: number;
  annualSalaryMax?: number;
  salaryCurrency?: string;
  pubDate?: string;
}

@Injectable()
export class JobicyProvider implements JobProvider {
  readonly source = 'jobicy';
  private readonly logger = new Logger(JobicyProvider.name);

  async fetch(query?: string): Promise<NormalizedJob[]> {
    try {
      const { data } = await axios.get('https://jobicy.com/api/v2/remote-jobs', {
        params: { count: 50, ...(query ? { tag: query } : {}) },
        timeout: 15000,
      });
      const jobs: JobicyJob[] = data?.jobs ?? [];
      return jobs.map((j) => ({
        source: this.source,
        externalId: String(j.id),
        title: j.jobTitle,
        company: j.companyName,
        location: j.jobGeo || 'Remote',
        remote: true,
        url: j.url,
        description: stripHtml(j.jobDescription || j.jobExcerpt || ''),
        tags: [...(j.jobIndustry ?? []), ...(j.jobType ?? [])],
        salary:
          j.annualSalaryMin && j.annualSalaryMax
            ? `${j.salaryCurrency || ''} ${j.annualSalaryMin}-${j.annualSalaryMax}`.trim()
            : null,
        postedAt: j.pubDate || null,
        attribution: 'Jobs by Jobicy (https://jobicy.com)',
      }));
    } catch (err) {
      this.logger.warn(`Jobicy fetch failed: ${(err as Error).message}`);
      return [];
    }
  }
}
