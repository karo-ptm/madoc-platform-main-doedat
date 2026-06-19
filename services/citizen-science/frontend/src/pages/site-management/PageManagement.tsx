import React from 'react';
import { useTranslation } from 'react-i18next';
import { ManagementPlaceholder } from './ManagementPlaceholder';

export const PageManagement: React.FC = () => {
  const { t } = useTranslation('citizen-science');
  return <ManagementPlaceholder title={t('sm_tile_pages_title')} />;
};
