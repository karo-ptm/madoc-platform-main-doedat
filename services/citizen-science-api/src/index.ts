import { serve } from '@hono/node-server';

import { appConfig } from './config.js';
import { CitizenScienceRepository } from './db.js';
import { createCitizenScienceApp } from './app.js';

export async function bootstrap(): Promise<void> {
  const repository = new CitizenScienceRepository();
  const app = createCitizenScienceApp(repository);

  try {
    await repository.waitUntilReady(appConfig.startupRetryCount, appConfig.startupRetryMs);

    if (appConfig.migrate) {
      await repository.migrate();
    }

    serve(
      {
        fetch: app.fetch,
        hostname: appConfig.host,
        port: appConfig.port,
      },
      info => {
        console.log(`Citizen science API listening on http://${info.address}:${info.port}`);
      }
    );

    const shutdown = async () => {
      await repository.close();
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    console.error('Citizen science API failed to start', error);
    await repository.close();
    process.exit(1);
  }
}

void bootstrap();
