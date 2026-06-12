import React, { useState, useEffect } from 'react';
import './homepage.css';
import { useProjectList } from '@/frontend/site/hooks/use-project-list';
import { useTranslation } from 'react-i18next';
import { Navbar } from '../../components/navbar/Navbar';
import { ProjectCard } from '../../components/projectcard/ProjectCard';
import { citizenScienceConfig } from '../../citizen-science-config';

export const Homepage: React.FC = () => {
  const [isClient, setIsClient] = useState(false);
  const { resolvedData: projectsResponse, status } = useProjectList();
  const { t } = useTranslation('citizen-science');

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) {
    return <div style={{ backgroundColor: 'var(--cs-primary, #1a5b66)', minHeight: '100vh' }} />;
  }

  const projects = projectsResponse?.projects || [];
  const isLoadingList = status === 'loading';

  const latestFiveProjects = projects.slice(-5).reverse();

  return (
    <div className="cs-bootstrap-wrapper">

      <Navbar />

      <div className="cs-main-wrapper">

        <header
          className="cs-intro-section"
          style={{ '--hero-bg': `url(${citizenScienceConfig.heroBgUrl})` } as React.CSSProperties}
        >
          <div className="cs-container">
            <h1 dangerouslySetInnerHTML={{ __html: t('hero_title') }} />
            <p className="cs-lead" dangerouslySetInnerHTML={{ __html: t('hero_lead') }} />
            <div className="cs-buttons-container">
              <button className="btn-cs-primary">{t('btn_active')}</button>
              <button className="btn-cs-secondary">{t('btn_read_more')}</button>
            </div>
          </div>
          <span className="cs-hero-credit">{t('hero_bg_credit', citizenScienceConfig.heroBgCredit)}</span>
        </header>

        <main className="cs-main-content">
          <div className="cs-container">
            {isLoadingList && <p style={{ textAlign: 'center', padding: '20px' }}>{t('loading_projects')}</p>}
            {isClient && !isLoadingList && projects.length === 0 && (
              <p style={{ textAlign: 'center', padding: '20px' }}>{t('no_projects')}</p>
            )}
            <div className="cs-projects-grid">
              {latestFiveProjects.map((project: any) => (
                <ProjectCard key={project.id} projectSummaryData={project} />
              ))}
            </div>
          </div>
        </main>

        <footer className="cs-footer">
          <div className="cs-container">
            <p>{t('footer_text')}</p>
          </div>
        </footer>

      </div>
    </div>
  );
};
