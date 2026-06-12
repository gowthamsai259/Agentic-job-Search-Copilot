import { Module } from '@nestjs/common';

import { ArbeitnowProvider } from './arbeitnow.provider';
import { HimalayasProvider } from './himalayas.provider';
import { JobicyProvider } from './jobicy.provider';
import { JOB_PROVIDERS } from './job-provider.interface';
import { RemoteOkProvider } from './remoteok.provider';
import { RemotiveProvider } from './remotive.provider';

@Module({
  providers: [
    RemotiveProvider,
    ArbeitnowProvider,
    JobicyProvider,
    RemoteOkProvider,
    HimalayasProvider,
    {
      provide: JOB_PROVIDERS,
      useFactory: (
        remotive: RemotiveProvider,
        arbeitnow: ArbeitnowProvider,
        jobicy: JobicyProvider,
        remoteok: RemoteOkProvider,
        himalayas: HimalayasProvider,
      ) => [remotive, arbeitnow, jobicy, remoteok, himalayas],
      inject: [
        RemotiveProvider,
        ArbeitnowProvider,
        JobicyProvider,
        RemoteOkProvider,
        HimalayasProvider,
      ],
    },
  ],
  exports: [JOB_PROVIDERS],
})
export class ProvidersModule {}
