import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './ui/App';
import './ui/styles.css';
const mountNode = document.getElementById('app') ?? document.getElementById('root');
// The built homepage includes a static SEO-only fallback after #app. Once the
// client app starts, remove that fallback so visitors don't see a second homepage.
if (window.location.pathname === '/' || window.location.pathname === '') {
  document.querySelector('#root > .seoLanding')?.remove();
}
if (!mountNode) throw new Error('FilePilot app mount node was not found.');
createRoot(mountNode).render(<React.StrictMode><App/></React.StrictMode>);
