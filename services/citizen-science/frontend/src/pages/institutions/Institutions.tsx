import React from 'react';
import { useTranslation } from 'react-i18next';
import { CsPage } from '../../components/CsPage';

export const Institutions: React.FC = () => {
  const { t } = useTranslation('citizen-science');

  return (
    <CsPage>
      <div className="cs-main-wrapper pt-10 pb-16">
        <div className="cs-container">

          <header className="mb-4">
            <h1 className="text-4xl text-[var(--cs-primary)] mb-4">{t('institutions_title')}</h1>
            <p className="text-lg leading-relaxed text-gray-600 mb-6">{t('institutions_intro')}</p>
          </header>

        </div>
      </div>
    </CsPage>
  );
};
