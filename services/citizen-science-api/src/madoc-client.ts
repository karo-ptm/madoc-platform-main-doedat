import { readFileSync } from 'fs';

import { appConfig } from './config.js';

function getServiceJwt(): string {
  const jwtJsonString = readFileSync(appConfig.madocServiceJwtPath).toString('utf-8');
  return JSON.parse(jwtJsonString).token;
}

export async function getMadocProject(siteId: number, projectId: string): Promise<unknown> {
  const response = await fetch(`${appConfig.madocGatewayUrl}/api/madoc/projects/${projectId}`, {
    headers: {
      Authorization: `Bearer ${getServiceJwt()}`,
      'x-madoc-site-id': String(siteId),
    },
  });

  if (!response.ok) {
    throw new Error(`Madoc project request failed with status ${response.status}`);
  }

  return response.json();
}
