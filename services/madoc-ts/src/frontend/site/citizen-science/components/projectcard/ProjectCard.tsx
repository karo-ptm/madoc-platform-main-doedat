import React from 'react';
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
    <Link
      to={projectLink}
      className="flex flex-col bg-white rounded-lg overflow-hidden shadow-md transition-[transform,box-shadow] duration-200 cursor-pointer h-full no-underline text-inherit hover:-translate-y-1 hover:shadow-lg"
    >
      <div
        className="h-[180px] w-full bg-cover bg-center bg-gray-200"
        style={{ backgroundImage: imageUrl ? `url(${imageUrl})` : undefined }}
      />
      <div className="p-5 flex flex-col flex-grow">
        <LocaleString as="h3" className="text-xl mt-0 mb-2.5 text-[var(--cs-primary)]">
          {projectSummaryData.label}
        </LocaleString>
        <p className="text-[0.95rem] text-gray-600 leading-[1.5] mb-5 flex-grow line-clamp-3">
          <LocaleString>
            {projectSummaryData.summary || { nl: ['Klik op dit project om mee te helpen.'] }}
          </LocaleString>
        </p>

        <div className="mt-auto">
          <div className="flex justify-between text-[0.85rem] mb-[5px]">
            {isLoading ? (
              <span className="font-bold text-[var(--cs-primary)]">Laden...</span>
            ) : (
              <>
                <span className="font-bold text-[var(--cs-primary)]">{percentage}%</span>
                <span className="text-gray-500">voltooid</span>
              </>
            )}
          </div>
          <div className="h-2 bg-gray-200 rounded overflow-hidden">
            <div
              className="h-full bg-[var(--cs-primary)] rounded"
              style={{ width: `${percentage}%`, transition: 'width 0.5s ease' }}
            />
          </div>
        </div>
      </div>
    </Link>
  );
};
