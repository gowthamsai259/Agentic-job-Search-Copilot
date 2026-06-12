export interface NormalizedJob {
  source: string;
  externalId: string;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  url: string;
  description: string;
  tags: string[];
  salary?: string | null;
  postedAt?: string | null;
  attribution: string;
}

export interface JobSearchParams {
  query?: string;
  location?: string;
  tags?: string[];
  remote?: boolean;
  limit?: number;
  offset?: number;
}

export type UserJobStatus = 'saved' | 'applied';
