import React from 'react';
import { useTranslation } from 'react-i18next'; // Gebruik dezelfde hook als de homepage
import './navbar.css';

const logoUrl = new URL('../../images/logoDoeDat.png', import.meta.url).href;

export const Navbar: React.FC = () => {
  const { t } = useTranslation();

  // Haal de gestructureerde 'doedat' sectie op uit de actieve JSON
  const doedat = t('doedat', { returnObjects: true }) as any || {};

  return (
    <nav className="doedat-navbar">
      <div className="doedat-navbar-container">
        
        <a href="/" className="doedat-logo-link">
          <img src={logoUrl} alt="Doedat Logo" className="doedat-logo" />
        </a>

        <ul className="doedat-nav-menu">
          <li>
            <a href="/s/doedatprojects" className="active">
              {doedat.nav_projects || 'Projecten'}
            </a>
          </li>
          <li>
            <a href="/s/about">
              {doedat.nav_about || 'Over Doedat'}
            </a>
          </li>
          <li>
            <a href="/s/help">
              {doedat.nav_help || 'Help'}
            </a>
          </li>
        </ul>

      </div>
    </nav>
  );
};