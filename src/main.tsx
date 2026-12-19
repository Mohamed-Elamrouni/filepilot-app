import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './ui/App';
import './ui/styles.css';
const mountNode = document.getElementById('app') ?? document.getElementById('root');
if (!mountNode) throw new Error('FilePilot app mount node was not found.');
createRoot(mountNode).render(<React.StrictMode><App/></React.StrictMode>);
