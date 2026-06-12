import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import useDropdownMenu from 'react-accessible-dropdown-menu-hook';
import { stringify } from 'query-string';
import { useLocation } from 'react-router-dom';
import { HrefLink } from '../../../../shared/utility/href-link';
import { useUser, useSite } from '../../../../shared/hooks/use-site';
import { PersonIcon } from '../../../../shared/icons/PersonIcon';
import './navbar.css';

const getMbNewCount = () =>
  parseInt(localStorage.getItem('mb_unread_count') || '0');

const logoUrl = new URL('../../images/logoDoeDat.png', import.meta.url).href;

export const Navbar: React.FC = () => {
  const { t } = useTranslation('doedat');
  const [menuOpen, setMenuOpen] = useState(false);
  const [newMsgCount, setNewMsgCount] = useState(getMbNewCount);
  const user = useUser();
  const site = useSite();
  const location = useLocation();
  const showAdmin = !!user && user.scope.includes('site.admin');
  const reviewerRoles = ['admin', 'trusted-user', 'reviewer', 'limited-reviewer'];
  const showReview = !!user && (user.scope.includes('site.admin') || reviewerRoles.includes(user.site_role || '') || reviewerRoles.includes(user.role || ''));
  const dropdownCount = 4 + (showAdmin ? 1 : 0) + (showReview ? 1 : 0);

  const { buttonProps, itemProps, isOpen, setIsOpen } = useDropdownMenu(dropdownCount);
  const idxSiteAdmin = showAdmin ? 3 : -1;
  const idxReview = showReview ? 3 + (showAdmin ? 1 : 0) : -1;
  const idxLogout = 3 + (showAdmin ? 1 : 0) + (showReview ? 1 : 0);

  useEffect(() => {
    const handler = () => setNewMsgCount(getMbNewCount());
    window.addEventListener('mb_updated', handler);
    return () => window.removeEventListener('mb_updated', handler);
  }, []);

  useEffect(() => {
    setIsOpen(false);
  }, [location]);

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
            <HrefLink href="/collecties" className="active" onClick={() => setMenuOpen(false)}>
              {t('nav_projects')}
            </HrefLink>
          </li>
          {user && (
            <li>
              <HrefLink href="/messageboard" onClick={() => setMenuOpen(false)}>
                {t('nav_messageboard')}
                {newMsgCount > 0 && <span className="doedat-nav-badge">{newMsgCount}</span>}
              </HrefLink>
            </li>
          )}
          <li>
            <HrefLink href="/about" onClick={() => setMenuOpen(false)}>
              {t('nav_about')}
            </HrefLink>
          </li>
          <li>
            <HrefLink href="/help" onClick={() => setMenuOpen(false)}>
              {t('nav_help')}
            </HrefLink>
          </li>
          <li className="doedat-nav-user">
            {user ? (
              <div className="doedat-nav-user-wrap">
                <button className="doedat-nav-user-btn" {...buttonProps}>
                  <PersonIcon style={{ fontSize: '1.2em', fill: 'currentColor', flexShrink: 0 }} />
                  {user.name} ▾
                </button>
                <ul className={`doedat-nav-user-dropdown${isOpen ? ' open' : ''}`} role="menu">
                  <li>
                    <HrefLink href="/dashboard" {...itemProps[0]}>
                      {t('nav_dashboard')}
                    </HrefLink>
                  </li>
                  <li>
                    <HrefLink href="/dashboard" {...itemProps[1]}>
                      {t('nav_saved_tasks')}
                    </HrefLink>
                  </li>
                  <li>
                    <HrefLink href="/profile" {...itemProps[2]}>
                      {t('nav_profile_settings')}
                    </HrefLink>
                  </li>
                  {showAdmin && (
                    <li>
                      <a href={`/s/${site.slug}/admin`} {...itemProps[idxSiteAdmin]}>
                        {t('nav_site_admin')}
                      </a>
                    </li>
                  )}
                  {showReview && (
                    <li>
                      <HrefLink href="/reviews" {...itemProps[idxReview]}>
                        {t('nav_review')}
                      </HrefLink>
                    </li>
                  )}
                  <li className="doedat-nav-separator-wrap">
                    <a
                      href={`/s/${site.slug}/logout?${stringify({ redirect: `/s/${site.slug}/` })}`}
                      {...itemProps[idxLogout]}
                    >
                      {t('nav_logout')}
                    </a>
                  </li>
                </ul>
              </div>
            ) : (
              <HrefLink href="/login" className="doedat-nav-login">
                {t('nav_login')}
              </HrefLink>
            )}
          </li>

        </ul>

      </div>
    </nav>
  );
};