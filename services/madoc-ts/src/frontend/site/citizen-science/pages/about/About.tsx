import React from 'react';
import { useTranslation } from 'react-i18next';
import { Navbar } from '../../components/navbar/Navbar';
import './about.css';

export const About: React.FC = () => {
  const { t } = useTranslation('citizen-science');

  const section1Paragraphs: string[] = [
    t('about_section1_p1'),
    t('about_section1_p2'),
  ].filter(Boolean);

  return (
    <div className="cs-bootstrap-wrapper">
      <Navbar />

      <div className="cs-main-wrapper cs-page-content">
        <div className="cs-container">

          <header className="page-header">
            <h1>{t('about_title')}</h1>
            <p className="lead-text">{t('about_intro')}</p>
          </header>

          <hr />

          <section className="content-section">
            <h2>{t('about_section1_title')}</h2>
            {section1Paragraphs.map((paragraph, index) => (
              <p key={index} className="body-text">{paragraph}</p>
            ))}
          </section>

        </div>
      </div>
    </div>
  );
};
