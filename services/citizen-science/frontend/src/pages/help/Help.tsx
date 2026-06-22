import React from 'react';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import { CsPage } from '../../components/CsPage';
import { useSitePages } from '../../contexts/SitePagesContext';

export const Help: React.FC = () => {
  const { t, i18n } = useTranslation('citizen-science');
  const { getContent } = useSitePages();

  const dbContent = getContent('help', i18n.language);

  return (
    <CsPage>
      <div className="cs-main-wrapper pt-10 pb-16">
        <div className="cs-container">

          <header className="mb-4">
            <h1 className="text-4xl text-[var(--cs-primary)] mb-4">{t('help_title')}</h1>
          </header>

          <hr className="mb-8" />

          <section>
            {dbContent ? <ReactMarkdown>{dbContent}</ReactMarkdown> : <p className="text-base text-gray-600">{t('help_empty')}</p>}
          </section>

        </div>
      </div>
    </CsPage>
  );
};
