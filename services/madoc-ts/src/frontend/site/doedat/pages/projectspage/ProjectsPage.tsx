import React from 'react';
import { useTranslation } from 'react-i18next';
import { useProjectList } from '@/frontend/site/hooks/use-project-list';
import { Navbar } from '../../components/navbar/Navbar';
import { ProjectCard } from '../../components/projectcard/ProjectCard';
import './projectspage.css';

export const ProjectsPage: React.FC = () => {
  const { resolvedData: projectsResponse, status } = useProjectList();
  const { t } = useTranslation('doedat');
  const projects = projectsResponse?.projects || [];
  const isLoadingList = status === 'loading';



  return (
    <div className="doedat-bootstrap-wrapper">
      <Navbar />
      <div className="doedat-main-wrapper doedat-page-content">
        <div className="doedat-container">

          <header className="page-header">
            <h1>{t('projects_title')}</h1>
            <p className="lead-text">{t('projects_intro')}</p>
          </header>

          <hr />

          {isLoadingList && <p style={{ textAlign: 'center', padding: '20px' }}>{t('loading_projects')}</p>}
          {!isLoadingList && projects.length === 0 && (
            <p style={{ textAlign: 'center', padding: '20px' }}>{t('no_projects')}</p>
          )}

          <div className="doedat-projects-grid">
            {projects.map((project: any) => (
              <ProjectCard key={project.id} projectSummaryData={project} />
            ))}
          </div>

        </div>
      </div>
    </div>
  );
};