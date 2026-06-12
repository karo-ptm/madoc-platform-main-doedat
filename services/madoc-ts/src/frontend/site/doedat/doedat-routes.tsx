import React from 'react';
import { RouteComponents } from '../routes';

export function doeDatRoutes(Components: RouteComponents) {
  return [
    // Simpele pagina's
    {
      path: '/',
      element: <Components.PageLoader />,
      children: [{ path: '/', element: <Components.CustomHomepage /> }],
    },
    {
      path: '/about',
      element: <Components.PageLoader />,
      children: [{ path: '/about', element: <Components.AboutPage /> }],
    },
    {
      path: '/messageboard',
      element: <Components.PageLoader />,
      children: [{ path: '/messageboard', element: <Components.MessageBoardPage /> }],
    },
    // Projectenoverzicht
    {
      path: '/collecties',
      element: <Components.PageLoader />,
      children: [{
        path: '/collecties',
        element: <Components.ProjectListLoader />,
        children: [{ index: true, element: <Components.ProjectsPage /> }],
      }],
    },
    // Project + taakpagina's
    {
      path: '/collecties/:slug',
      element: <Components.ProjectLoader />,
      children: [
        {
          path: '/collecties/:slug',
          exact: true,
          element: <Components.ProjectDetailPage />,
        },
        {
          path: '/collecties/:slug/manifests/:manifestId',
          element: <Components.ManifestLoader />,
          children: [
            {
              path: '/collecties/:slug/manifests/:manifestId/annotate',
              exact: true,
              element: <Components.DoeDatTaskPage />,
            },
            {
              path: '/collecties/:slug/manifests/:manifestId/c/:canvasId/annotate',
              exact: true,
              element: <Components.DoeDatTaskPage />,
            },
          ],
        },
      ],
    },
  ];
}
