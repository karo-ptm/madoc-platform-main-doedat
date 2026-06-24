import React from 'react';
import { createRoot } from 'react-dom/client';
import './i18n';
import './global.css';
import { App } from './App';
import { citizenScienceConfig } from './citizen-science-config';

document.title = citizenScienceConfig.platformName;

const root = document.getElementById('app');
if (!root) {
  throw new Error('Could not find #app root element');
}

createRoot(root).render(<App />);
