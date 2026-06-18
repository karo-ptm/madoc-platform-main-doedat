import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { getSiteSlug } from './api/slug';
import { citizenScienceConfig } from './citizen-science-config';
import { Homepage } from './pages/homepage/Homepage';
import { Projects } from './pages/projects/Projects';
import { ProjectDetail } from './pages/project-detail/ProjectDetail';
import { About } from './pages/about/About';
import { UserDashboard } from './pages/user-dashboard/UserDashboard';
import { MessageBoard } from './pages/message-board/MessageBoard';

const slug = citizenScienceConfig.collectiesSlug;

export const App: React.FC = () => {
  const basename = `/s/${getSiteSlug()}`;

  return (
    <BrowserRouter basename={basename}>
      <Routes>
        <Route path="/" element={<Homepage />} />
        <Route path="/about" element={<About />} />
        <Route path="/messageboard" element={<MessageBoard />} />
        <Route path="/my-tasks" element={<UserDashboard />} />
        <Route path={`/${slug}`} element={<Projects />} />
        <Route path={`/${slug}/:slug`} element={<ProjectDetail />} />
      </Routes>
    </BrowserRouter>
  );
};
