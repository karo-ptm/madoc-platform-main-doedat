import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { HrefLink } from '../../../../shared/utility/href-link';
import './navbar.css';

const getMbNewCount = () =>
  parseInt(localStorage.getItem('mb_unread_count') || '0');

const logoUrl = new URL('../../images/logoDoeDat.png', import.meta.url).href;

export const Navbar: React.FC = () => {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [newMsgCount, setNewMsgCount] = useState(getMbNewCount);

  useEffect(() => {
    const handler = () => setNewMsgCount(getMbNewCount());
    window.addEventListener('mb_updated', handler);
    return () => window.removeEventListener('mb_updated', handler);
  }, []);

  const doedat = t('doedat', { returnObjects: true }) as any || {};

  return (
    <nav className="doedat-navbar">
      <div className="doedat-navbar-container">

        <HrefLink href="/" className="doedat-logo-link">
          <img src={logoUrl} alt="Doedat Logo" className="doedat-logo" />
        </HrefLink>

        <button
          className={`doedat-hamburger${menuOpen ? ' open' : ''}`}
          onClick={() => setMenuOpen((o: boolean) => !o)}
          aria-label="Menu"
          aria-expanded={menuOpen}
        >
          <span />
          <span />
          <span />
        </button>

        <ul className={`doedat-nav-menu${menuOpen ? ' open' : ''}`}>
          <li>
            <HrefLink href="/doedatprojects" className="active" onClick={() => setMenuOpen(false)}>
              {doedat.nav_projects || 'Projecten'}
            </HrefLink>
          </li>
                    <li>
            <HrefLink href="/messageboard" onClick={() => setMenuOpen(false)}>
              {doedat.nav_messageboard || 'Forum'}
              {newMsgCount > 0 && <span className="doedat-nav-badge">{newMsgCount}</span>}
            </HrefLink>
          </li>
          <li>
            <HrefLink href="/about" onClick={() => setMenuOpen(false)}>
              {doedat.nav_about || 'Over Doedat'}
            </HrefLink>
          </li>
          <li>
            <HrefLink href="/help" onClick={() => setMenuOpen(false)}>
              {doedat.nav_help || 'Help'}
            </HrefLink>
          </li>

        </ul>

      </div>
    </nav>
  );
};