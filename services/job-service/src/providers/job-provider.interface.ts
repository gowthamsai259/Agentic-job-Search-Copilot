import { NormalizedJob } from '../common/types';

export interface JobProvider {
  readonly source: string;
  /** Fetch a batch of jobs from the upstream API, normalized to NormalizedJob. */
  fetch(query?: string): Promise<NormalizedJob[]>;
}

export const JOB_PROVIDERS = Symbol('JOB_PROVIDERS');
