import React, { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LocaleString } from '@/frontend/shared/components/LocaleString';
import { useData } from '@/frontend/shared/hooks/use-data';
import { useApi } from '@/frontend/shared/hooks/use-api';
import { ManifestLoader } from '@/frontend/site/pages/loaders/manifest-loader';
import { useProject } from '@/frontend/site/hooks/use-project';
import { Navbar } from '../../components/navbar/Navbar';
import { useCitizenScienceNavigation } from '../../hooks/use-citizen-science-navigation';
import { FloatingEditor } from './FloatingEditor';
import { citizenScienceConfig } from '../../citizen-science-config';

const navBtnBase = 'bg-white text-[var(--cs-primary)] border-2 border-[var(--cs-primary)] px-[22px] py-[9px] rounded text-[0.9rem] font-semibold cursor-pointer transition-[background,color] duration-[0.15s] hover:bg-[var(--cs-primary)] hover:text-white disabled:border-gray-300 disabled:text-gray-400 disabled:cursor-not-allowed';

export const Task: React.FC = () => {
  const { t } = useTranslation('citizen-science');
  const { data: project } = useProject();
  const { data: manifestData } = useData(ManifestLoader);
  const navigate = useNavigate();
  const api = useApi();
  const { nextUrl, prevUrl } = useCitizenScienceNavigation();
  const slug = citizenScienceConfig.collectiesSlug;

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
        navigate(`/${slug}/${projectSlug}/manifests/${result.manifest}/annotate`);
        return;
      }
      setAllWorkDone(true);
    } catch {
      setAllWorkDone(true);
    } finally {
      setIsNavigatingNext(false);
    }
  }, [nextUrl, navigate, projectSlug, api, slug]);

  const headerSlot = (
    <>
      <nav className="text-[0.875rem] text-gray-500 mb-3" aria-label="Breadcrumb">
        <Link to={`/${slug}`} className="text-[var(--cs-primary)] no-underline hover:underline">{t('nav_projects', 'Projecten')}</Link>
        <span className="mx-1 text-[#adb5bd]"> › </span>
        {projectSlug && (
          <>
            <Link to={`/${slug}/${projectSlug}`} className="text-[var(--cs-primary)] no-underline hover:underline">
              <LocaleString>{project?.label || { en: ['...'] }}</LocaleString>
            </Link>
            <span className="mx-1 text-[#adb5bd]"> › </span>
          </>
        )}
        <span>
          <LocaleString>{manifest ? manifest.label : { en: ['...'] }}</LocaleString>
        </span>
      </nav>

      <header className="mb-3">
        <h1 className="text-[1.4rem] font-bold text-gray-900 m-0 mb-[2px] max-[768px]:text-[1.2rem]">
          <LocaleString>{manifest ? manifest.label : { en: ['...'] }}</LocaleString>
        </h1>
      </header>

      {allWorkDone && (
        <div className="bg-[#d4edda] text-[#155724] border border-[#c3e6cb] rounded px-4 py-3 mb-[14px] text-[0.95rem]">
          {t('task_all_done')}
        </div>
      )}
    </>
  );

  const footerSlot = (
    <footer className="flex justify-between items-center py-[14px] border-t border-gray-300 max-[768px]:flex-col max-[768px]:gap-[10px]">
      <button
        className={navBtnBase}
        onClick={() => prevUrl && navigate(prevUrl)}
        disabled={!prevUrl}
      >
        ← {t('task_previous')}
      </button>
      <button
        className={`${navBtnBase} ml-auto max-[768px]:ml-0 max-[768px]:w-full max-[768px]:text-center`}
        onClick={handleNext}
        disabled={isNavigatingNext}
      >
        {isNavigatingNext ? '…' : `${t('task_next')} →`}
      </button>
    </footer>
  );

  return (
    <div className="cs-bootstrap-wrapper">
      <Navbar />
      <FloatingEditor
        headerSlot={headerSlot}
        footerSlot={footerSlot}
        iiifManifestUrl={manifest?.id}
      />
    </div>
  );
};
