import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from 'react-query';
import { useTranslation } from 'react-i18next';
import { useProject } from '@/frontend/site/hooks/use-project';
import { useRouteContext } from '@/frontend/site/hooks/use-route-context';
import { useApi } from '@/frontend/shared/hooks/use-api';
import { apiHooks } from '@/frontend/shared/hooks/use-api-query';
import { LocaleString } from '@/frontend/shared/components/LocaleString';
import { Navbar } from '../../components/navbar/Navbar';
import './projectdetailpage.css';




export const ProjectDetailPage: React.FC = () => {
  const { t } = useTranslation('doedat');
  const { data: project } = useProject();
  const { projectId } = useRouteContext();
  const api = useApi();
  const navigate = useNavigate();

  const { data: freshProject } = apiHooks.getSiteProject(
    () => (projectId ? [projectId] : undefined),
    { forceFetchOnMount: true, enabled: !!projectId }
  );

  const { data: notStartedCollection } = apiHooks.getSiteCollection(
    () =>
      project
        ? [
            project.collection_id,
            {
              type: 'manifest',
              project_id: project.slug,
              hide_status: '1,2,3',
            },
          ]
        : undefined,
    { forceFetchOnMount: true, enabled: !!project }
  );

  const navigateToFirstCanvas = async (manifestId: number) => {
    const structure = await api.getSiteManifestStructure(manifestId);
    const firstCanvas = structure.items[0];
    if (firstCanvas) {
      navigate(`/collecties/${project!.slug}/manifests/${manifestId}/c/${firstCanvas.id}/annotate`);
    } else {
      navigate(`/collecties/${project!.slug}/manifests/${manifestId}`);
    }
  };

  const [startRandom, { isLoading: isStarting }] = useMutation(async () => {
    if (!project) return;
    try {
      const result = await api.randomlyAssignedManifest(project.slug, {});
      if (result?.manifest) {
        await navigateToFirstCanvas(result.manifest);
      }
    } catch {
      navigate(`/projects/${project.slug}/manifests`);
    }
  });

  if (!project) {
    return (
      <div className="doedat-bootstrap-wrapper">
        <Navbar />
        <div className="doedat-main-wrapper doedat-page-content">
          <div className="doedat-container pdp-loading">
            <p>{t('pdp_loading')}</p>
          </div>
        </div>
      </div>
    );
  }

  const stats = freshProject?.statistics ?? project.statistics;
  const completed = (stats?.[2] || 0) + (stats?.[3] || 0);
  const total = (stats?.[0] || 0) + (stats?.[1] || 0) + (stats?.[2] || 0) + (stats?.[3] || 0);
  const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);

  const imageUrl = project.placeholderImage || null;
  const manifests = notStartedCollection?.collection?.items || [];

  return (
    <div className="doedat-bootstrap-wrapper">
      <Navbar />

      <div className="doedat-main-wrapper">
        <div className="doedat-container pdp-top-section">

          {/* ── Split hero ───────────────────────────────────────── */}
          <div className="pdp-hero-layout">

            {/* Left: image + progress bar overlay */}
            <div
              className="pdp-image-col"
              style={imageUrl ? { backgroundImage: `url(${imageUrl})` } : undefined}
            >
              <div className="pdp-progress-overlay">
                <div className="pdp-progress-endpoints">
                  <span>{t('pdp_not_started')}</span>
                  <span className="pdp-progress-percent">{percentage}%</span>
                  <span>{t('pdp_completed')}</span>
                </div>
                <div className="pdp-progress-bar-bg">
                  <div
                    className="pdp-progress-bar-fill"
                    style={{ width: `${percentage}%` }}
                    role="progressbar"
                    aria-valuenow={percentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  />
                </div>
                <p className="pdp-progress-count">{(t('pdp_progress_count') as string || '').replace('{{done}}', String(completed)).replace('{{total}}', String(total))}</p>
              </div>
            </div>

            {/* Right: title, description, buttons */}
            <div className="pdp-content-col">
              <LocaleString as="h1" className="pdp-title">
                {project.label}
              </LocaleString>
              <LocaleString as="p" className="pdp-description">
                {project.summary}
              </LocaleString>
              <div className="pdp-actions">
                <button
                  className="pdp-btn-primary"
                  onClick={() => startRandom()}
                  disabled={isStarting}
                >
                  {isStarting ? t('pdp_starting') : t('pdp_btn_start')}
                </button>
                <a className="pdp-btn-secondary" href="/help">
                  {t('pdp_btn_guide')}
                </a>
              </div>
            </div>

          </div>

          {/* ── Not-started manifest grid ─────────────────────────── */}
          {manifests.length > 0 && (
            <section className="pdp-manifests-section">
              <h2 className="pdp-section-title">{t('pdp_manifests_title')}</h2>
              <div className="pdp-manifests-grid">
                {manifests.map((manifest: any) => (
                  <button
                    key={manifest.id}
                    onClick={() => navigateToFirstCanvas(manifest.id)}
                    className="pdp-manifest-card"
                  >
                    <div
                      className="pdp-manifest-thumb"
                      style={
                        manifest.thumbnail
                          ? { backgroundImage: `url(${manifest.thumbnail})` }
                          : undefined
                      }
                    />
                    <LocaleString className="pdp-manifest-label">
                      {manifest.label || 'Naamloos'}
                    </LocaleString>
                  </button>
                ))}
              </div>
            </section>
          )}

        </div>
      </div>
    </div>
  );
};
