import React from 'react';
import { useTranslation } from 'react-i18next';
import { useProjectList } from '@/frontend/site/hooks/use-project-list';
import { Navbar } from '../../components/navbar/Navbar';
import { ProjectCard } from '../../components/projectcard/ProjectCard';
import './projects.css';

export const Projects: React.FC = () => {
  const { resolvedData: projectsResponse, status } = useProjectList();
  const { t } = useTranslation('citizen-science');
  const projects = projectsResponse?.projects || [];
  const isLoadingList = status === 'loading';

  return (
    <div className="cs-bootstrap-wrapper">
      <Navbar />
      <div className="cs-main-wrapper cs-page-content">
        <div className="cs-container">

          <header className="page-header">
            <h1>{t('projects_title')}</h1>
            <p className="lead-text">{t('projects_intro')}</p>
          </header>

          <hr />

          {isLoadingList && <p style={{ textAlign: 'center', padding: '20px' }}>{t('loading_projects')}</p>}
          {!isLoadingList && projects.length === 0 && (
            <p style={{ textAlign: 'center', padding: '20px' }}>{t('no_projects')}</p>
          )}

          <div className="cs-projects-grid">
            {projects.map((project: any) => (
              <ProjectCard key={project.id} projectSummaryData={project} />
            ))}
          </div>

        </div>
      </div>
    </div>
  );
};
