import React from 'react';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';
import { CsPage } from '../../components/CsPage';
import { useSitePages } from '../../contexts/SitePagesContext';

export const About: React.FC = () => {
  const { t, i18n } = useTranslation('citizen-science');
  const { getContent } = useSitePages();

  const dbContent = getContent('about', i18n.language);

  const section1Paragraphs: string[] = [
    t('about_section1_p1'),
    t('about_section1_p2'),
  ].filter(Boolean);

  return (
    <CsPage>
      <div className="cs-main-wrapper pt-10 pb-16">
        <div className="cs-container">

          <header className="mb-4">
            <h1 className="text-4xl text-[var(--cs-primary)] mb-4">{t('about_title')}</h1>
            <p className="text-lg leading-relaxed text-gray-600 mb-6">{t('about_intro')}</p>
          </header>

          <hr className="mb-8" />

          <section>
            {dbContent ? (
              <ReactMarkdown>{dbContent}</ReactMarkdown>
            ) : (
              <>
                <h2>{t('about_section1_title')}</h2>
                {section1Paragraphs.map((paragraph, index) => (
                  <p key={index} className="text-base leading-relaxed text-gray-800 mb-5 last:mb-0">{paragraph}</p>
                ))}
              </>
            )}
          </section>

        </div>
      </div>
    </CsPage>
  );
};
