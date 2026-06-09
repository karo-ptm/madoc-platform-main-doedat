import React from 'react';
import { useProjectList } from '@/frontend/site/hooks/use-project-list';
import { Navbar } from '../../components/navbar/Navbar';
import { ProjectCard } from '../../components/projectcard/ProjectCard';

export const ProjectsPage: React.FC = () => {
  const { resolvedData: projectsResponse } = useProjectList();
  const projects = projectsResponse?.projects || [];

  return (
    <div>
      <Navbar />
      <div className="doedat-main-wrapper" style={{ padding: '20px' }}>
        <h2>Alle Projecten</h2>
        <div className="doedat-projects-grid">
          {projects.map((project: any) => (
            <ProjectCard key={project.id} projectSummaryData={project} />
          ))}
        </div>
      </div>
    </div>
  );
};