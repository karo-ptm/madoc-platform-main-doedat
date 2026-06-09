import React, { useState, useEffect } from 'react';
import './custom-homepage.css';
import { useProjectList } from '@/frontend/site/hooks/use-project-list';
import { useTranslation } from 'react-i18next'; // <-- 1. Importeer de vertaal-hook

// Importeer hier je nieuwe herbruikbare componenten
import { Navbar } from '../../components/navbar/Navbar';
import { ProjectCard } from '../../components/projectcard/ProjectCard';

const backgroundflowerUrl = new URL('../../images/backgroundflower.png', import.meta.url).href;

export const CustomHomepage: React.FC = () => {
  const [isClient, setIsClient] = useState(false);
  const { resolvedData: projectsResponse, status } = useProjectList();
const { t } = useTranslation();

// 1. HAAL HET HELE DOEDAT-OBJECT OP UIT DE JSON
  // Als de JSON nog niet herladen is door Madoc, vallen we terug op een leeg object {}
  const doedat = t('doedat', { returnObjects: true }) as any || {};


  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) {
    return <div style={{ backgroundColor: '#1a5b66', minHeight: '100vh' }} />;
  }

  const projects = projectsResponse?.projects || [];
  const isLoadingList = status === 'loading';

  // Pak de laatste 5 projecten voor de homepage
  const latestFiveProjects = projects.slice(-5).reverse();

  return (
    <div className="doedat-bootstrap-wrapper">
      
      {/* 1. DE VASTE NAVIGATIEBALK */}
      <Navbar />

      {/* 2. HOOFDCONTENT WRAPPER (Zorgt voor de padding-top via de nieuwe CSS) */}
      <div className="doedat-main-wrapper">
        
        {/* HERO INTRO SECTION */}
        <header 
          className="doedat-intro-section"
          style={{ '--hero-bg': `url(${backgroundflowerUrl})` } as React.CSSProperties}
        >
          <div className="doedat-container">
         <h1 dangerouslySetInnerHTML={{ __html:doedat.hero_title || 'doedat.hero_title' }} />
           <p className="doedat-lead" dangerouslySetInnerHTML={{ __html: doedat.hero_lead || 'doedat.hero_lead' }} />
            <div className="doedat-buttons-container">
           <button className="btn-doedat-primary">{doedat.btn_active || 'Word actief !'}</button>
              <button className="btn-doedat-secondary">{doedat.btn_read_more || 'Lees meer'}</button>
            </div>
          </div>
          <span className="doedat-hero-credit">Image of Maarten Strack van Schijndel</span>
        </header>

        {/* DYNAMISCHE PROJECTEN SECTIE */}
        <main className="doedat-main-content">
          <div className="doedat-container">
            
            {isLoadingList && <p style={{ textAlign: 'center', padding: '20px' }}>{doedat.loading_projects}</p>}
            {isClient && !isLoadingList && projects.length === 0 && (
              <p style={{ textAlign: 'center', padding: '20px' }}>{doedat.no_projects}</p>
            )}

            <div className="doedat-projects-grid">
              {latestFiveProjects.map((project: any) => (
                <ProjectCard key={project.id} projectSummaryData={project} />
              ))}
            </div>
          </div>
        </main>

        <footer className="doedat-footer">
          <div className="doedat-container">
            <p>{doedat.footer_text}</p>
          </div>
        </footer>
        
      </div>
    </div>
  );
};