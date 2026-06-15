import React from 'react';
import { RouteComponents } from '../routes';
import { citizenScienceConfig } from './citizen-science-config';

const slug = citizenScienceConfig.collectiesSlug;

export function citizenScienceRoutes(Components: RouteComponents) {
  return [
    // Simpele pagina's
    {
      path: '/',
      element: <Components.PageLoader />,
      children: [{ path: '/', element: <Components.CSHomepage /> }],
    },
    {
      path: '/about',
      element: <Components.PageLoader />,
      children: [{ path: '/about', element: <Components.About /> }],
    },
    {
      path: '/messageboard',
      element: <Components.PageLoader />,
      children: [{ path: '/messageboard', element: <Components.MessageBoard /> }],
    },
    // Projectenoverzicht
    {
      path: `/${slug}`,
      element: <Components.PageLoader />,
      children: [{
        path: `/${slug}`,
        element: <Components.ProjectListLoader />,
        children: [{ index: true, element: <Components.Projects /> }],
      }],
    },
    // Gebruikersdashboard
    {
      path: '/my-tasks',
      element: <Components.PageLoader />,
      children: [{ path: '/my-tasks', element: <Components.MyTasksPage /> }],
    },
    // Project + taakpagina's
    {
      path: `/${slug}/:slug`,
      element: <Components.ProjectLoader />,
      children: [
        {
          path: `/${slug}/:slug`,
          exact: true,
          element: <Components.ProjectDetail />,
        },
        {
          path: `/${slug}/:slug/manifests/:manifestId`,
          element: <Components.ManifestLoader />,
          children: [
            {
              path: `/${slug}/:slug/manifests/:manifestId/annotate`,
              exact: true,
              element: <Components.CrowdsourcingTaskPage />,
            },
            {
              path: `/${slug}/:slug/manifests/:manifestId/c/:canvasId/annotate`,
              exact: true,
              element: <Components.CrowdsourcingTaskPage />,
            },
          ],
        },
      ],
    },
  ];
}
