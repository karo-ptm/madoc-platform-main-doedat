import React, { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LocaleString } from '@/frontend/shared/components/LocaleString';
import { useData } from '@/frontend/shared/hooks/use-data';
import { useApi } from '@/frontend/shared/hooks/use-api';
import { ManifestLoader } from '@/frontend/site/pages/loaders/manifest-loader';
import { useProject } from '@/frontend/site/hooks/use-project';
import { useRouteContext } from '@/frontend/site/hooks/use-route-context';
import { Navbar } from '../../components/navbar/Navbar';
import { useDoeDatNavigation } from '../../hooks/use-doedat-navigation';
import { DoeDatFloatingEditor } from './DoeDatFloatingEditor';
import './taskpage.css';

export const DoeDatTaskPage: React.FC = () => {
  const { t } = useTranslation('doedat');
  const { data: project } = useProject();
  const { data: manifestData } = useData(ManifestLoader);
  const navigate = useNavigate();
  const api = useApi();
  const { nextUrl, prevUrl } = useDoeDatNavigation();

  const [isNavigatingNext, setIsNavigatingNext] = useState(false);
  const [allWorkDone, setAllWorkDone] = useState(false);

  const manifest = manifestData?.manifest;
  const projectSlug = project?.slug;

  const handleNext = useCallback(async () => {
    if (nextUrl) {
      navigate(nextUrl);
      return;
    }
    if (!projectSlug) return;
    setIsNavigatingNext(true);
    try {
      const result = await api.randomlyAssignedManifest(projectSlug, {});
      if (result?.manifest) {
        navigate(`/collecties/${projectSlug}/manifests/${result.manifest}/annotate`);
        return;
      }
      setAllWorkDone(true);
    } catch {
      setAllWorkDone(true);
    } finally {
      setIsNavigatingNext(false);
    }
  }, [nextUrl, navigate, projectSlug, api]);

  const headerSlot = (
    <>
      <nav className="ddt-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">{t('nav_projects', 'Projecten')}</Link>
        <span className="ddt-breadcrumb-sep"> › </span>
        {projectSlug && (
          <>
            <Link to={`/projects/${projectSlug}`}>
              <LocaleString>{project?.label || { en: ['...'] }}</LocaleString>
            </Link>
            <span className="ddt-breadcrumb-sep"> › </span>
          </>
        )}
        <span>
          <LocaleString>{manifest ? manifest.label : { en: ['...'] }}</LocaleString>
        </span>
      </nav>

      <header className="ddt-task-header">
        <h1 className="ddt-task-title">
          <LocaleString>{manifest ? manifest.label : { en: ['...'] }}</LocaleString>
        </h1>
      </header>

      {allWorkDone && (
        <div className="ddt-task-alldone">
          {t('task_all_done')}
        </div>
      )}
    </>
  );

  const footerSlot = (
    <footer className="ddt-task-nav">
      <button
        className="ddt-nav-btn ddt-nav-btn--prev"
        onClick={() => prevUrl && navigate(prevUrl)}
        disabled={!prevUrl}
      >
        ← {t('task_previous')}
      </button>
      <button
        className="ddt-nav-btn ddt-nav-btn--next"
        onClick={handleNext}
        disabled={isNavigatingNext}
      >
        {isNavigatingNext
          ? '…'
          : `${t('task_next')} →`}
      </button>
    </footer>
  );

  return (
    <div className="doedat-bootstrap-wrapper">
      <Navbar />
      <DoeDatFloatingEditor
        headerSlot={headerSlot}
        footerSlot={footerSlot}
        iiifManifestUrl={manifest?.id}
      />
    </div>
  );
};
