import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';

import { NormalizedJob } from '../common/types';
import { JobProvider } from './job-provider.interface';
import { stripHtml } from './util';

interface RemoteOkJob {
  id?: string;
  slug?: string;
  position?: string;
  company?: string;
  location?: string;
  url?: string;
  description?: string;
  tags?: string[];
  date?: string;
  salary_min?: number;
  salary_max?: number;
}

@Injectable()
export class RemoteOkProvider implements JobProvider {
  readonly source = 'remoteok';
  private readonly logger = new Logger(RemoteOkProvider.name);

  async fetch(): Promise<NormalizedJob[]> {
    try {
      const { data } = await axios.get('https://remoteok.com/api', {
        timeout: 15000,
        headers: { 'User-Agent': 'job-copilot/1.0' },
      });
      // The first element is a legal/attribution notice object; skip entries without a position.
      const jobs: RemoteOkJob[] = Array.isArray(data) ? data : [];
      return jobs
        .filter((j) => j.position && (j.id || j.slug))
        .map((j) => ({
          source: this.source,
          externalId: String(j.id ?? j.slug),
          title: j.position as string,
          company: j.company || 'Unknown',
          location: j.location || 'Remote',
          remote: true,
          url: j.url || `https://remoteok.com/remote-jobs/${j.slug ?? j.id}`,
          description: stripHtml(j.description || ''),
          tags: j.tags ?? [],
          salary:
            j.salary_min && j.salary_max
              ? `$${j.salary_min}-${j.salary_max}`
              : null,
          postedAt: j.date || null,
          attribution: 'Jobs by RemoteOK (https://remoteok.com)',
        }));
    } catch (err) {
      this.logger.warn(`RemoteOK fetch failed: ${(err as Error).message}`);
      return [];
    }
  }
}
