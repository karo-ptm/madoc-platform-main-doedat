import React from 'react';
import './projectcard.css';
import { Link } from 'react-router-dom';
import { useApi } from '@/frontend/shared/hooks/use-api';
import { useQuery } from 'react-query';
import { LocaleString } from '../../../../shared/components/LocaleString';
import { citizenScienceConfig } from '../../citizen-science-config';

// HELPERS
const getLocaleString = (input: any, defaultText = ''): string => {
  if (!input) return defaultText;
  if (typeof input === 'string') return input;
  const languages = ['nl', 'en', 'none'];
  for (const lang of languages) {
    if (input[lang] && Array.isArray(input[lang]) && input[lang].length > 0) {
      return input[lang][0];
    }
  }
  return defaultText;
};

const truncateText = (text: string, maxLength = 120): string => {
  if (text.length <= maxLength) return text;
  const trimmedText = text.substring(0, maxLength);
  const lastSpace = trimmedText.lastIndexOf(' ');
  return lastSpace > 0 ? trimmedText.substring(0, lastSpace) + '...' : trimmedText + '...';
};

interface ProjectCardProps {
  projectSummaryData: any;
}

export const ProjectCard: React.FC<ProjectCardProps> = ({ projectSummaryData }) => {
  const api = useApi();

  const { data: fullProject, isLoading } = useQuery(
    ['homepage-full-project', projectSummaryData.id],
    () => api.getProject(projectSummaryData.id),
    { staleTime: 60000 }
  );

  let percentage = 0;
  if (fullProject?.statistics) {
    const stats = fullProject.statistics;
    const totalTasks = Object.values(stats).reduce((a: any, b: any) => Math.max(a, 0) + Math.max(b, 0), 0);
    const completedTasks = Math.max(0, (stats['2'] || 0) + (stats['3'] || 0));
    percentage = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);
  }

 
  
  const imageUrl = typeof projectSummaryData.thumbnail === 'string' 
    ? projectSummaryData.thumbnail 
    : projectSummaryData.thumbnail?.id || projectSummaryData.templateOptions?.image || null;

  const projectLink = `/${citizenScienceConfig.collectiesSlug}/${projectSummaryData.slug || projectSummaryData.id}`;

  return (
    <Link to={projectLink} className="cs-card" style={{ textDecoration: 'none', color: 'inherit' }}>
      <div 
        className="card-image-placeholder"
        style={{
          backgroundImage: imageUrl ? `url(${imageUrl})` : 'none',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundColor: '#e9ecef'
        }}
      />
      <div className="card-body">
   <LocaleString as="h3" className="card-title">
          {projectSummaryData.label}
        </LocaleString>
       <p className="card-text">
          <LocaleString>
            {projectSummaryData.summary || { nl: ['Klik op dit project om mee te helpen.'] }}
          </LocaleString>
        </p>
        
        <div className="cs-progress-container">
          <div className="progress-bar-labels">
            {isLoading ? (
              <span className="progress-percent">Laden...</span>
            ) : (
              <>
                <span className="progress-percent">{percentage}%</span>
                <span className="progress-status">voltooid</span>
              </>
            )}
          </div>
          <div className="progress-bar-bg">
            <div 
              className="progress-bar-fill" 
              style={{ width: `${percentage}%`, transition: 'width 0.5s ease' }}
            />
          </div>
        </div>
      </div>
    </Link>
  );
};