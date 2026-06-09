import React from 'react';
import { useTranslation } from 'react-i18next';
import { useProjectList } from '@/frontend/site/hooks/use-project-list';
import { Navbar } from '../../components/navbar/Navbar';
import { ProjectCard } from '../../components/projectcard/ProjectCard';
import './projectspage.css';

export const ProjectsPage: React.FC = () => {
  const { resolvedData: projectsResponse, status } = useProjectList();
  const { t } = useTranslation();
  const doedat = t('doedat', { returnObjects: true }) as any || {};
  const projects = projectsResponse?.projects || [];
  const isLoadingList = status === 'loading';



  return (
    <div className="doedat-bootstrap-wrapper">
      <Navbar />
      <div className="doedat-main-wrapper doedat-page-content">
        <div className="doedat-container">

          <header className="page-header">
            <h1>{doedat.projects_title || 'Alle Projecten'}</h1>
            <p className="lead-text">{doedat.projects_intro || 'Onderstaande projecten hebben je hulp nodig. Maak je keuze en doe mee!'}</p>
          </header>

          <hr />

          {isLoadingList && <p style={{ textAlign: 'center', padding: '20px' }}>{doedat.loading_projects}</p>}
          {!isLoadingList && projects.length === 0 && (
            <p style={{ textAlign: 'center', padding: '20px' }}>{doedat.no_projects}</p>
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