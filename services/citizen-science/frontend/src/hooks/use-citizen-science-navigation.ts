import { useQuery } from 'react-query';
import { madocClient } from '../api/madoc-client';
import { useProject } from './use-project';
import { useRouteContext } from './use-route-context';
import { citizenScienceConfig } from '../citizen-science-config';

export function useCitizenScienceNavigation() {
  const { projectId, manifestId } = useRouteContext();
  const { data: project } = useProject();
  const slug = citizenScienceConfig.collectiesSlug;

  const { data: allManifests } = useQuery(
    ['cs-project-manifests', project?.collection_id],
    async () => {
      if (!project?.collection_id) return [];
      const r = await madocClient.getSiteCollection(project.collection_id, { type: 'manifest' });
      return (r as any).collection?.items || [];
    },
    { enabled: !!project?.collection_id, refetchOnMount: false, refetchOnWindowFocus: false }
  );

  const mIdx = allManifests && manifestId ? (allManifests as any[]).findIndex((m: any) => m.id === manifestId) : -1;

  const nextManifestId: number | null =
    mIdx >= 0 && allManifests && mIdx < (allManifests as any[]).length - 1
      ? (allManifests as any[])[mIdx + 1]?.id
      : null;
  const prevManifestId: number | null =
    mIdx > 0 && allManifests ? (allManifests as any[])[mIdx - 1]?.id : null;

  const nextUrl = nextManifestId ? `/${slug}/${projectId}/manifests/${nextManifestId}/annotate` : null;
  const prevUrl = prevManifestId ? `/${slug}/${projectId}/manifests/${prevManifestId}/annotate` : null;

  return {
    nextUrl,
    prevUrl,
    isAllDone: !nextUrl,
    isLoading: false,
  };
}
