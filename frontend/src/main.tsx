import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

import { ToastProvider } from './components/ui/Toast';
// @ts-ignore: les feuilles de style CSS sont résolues par le bundler
import './styles/global.css';
// @ts-ignore: les feuilles de style CSS sont résolues par le bundler
import 'leaflet/dist/leaflet.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
   <React.StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </React.StrictMode>
);
registerType: 'autoUpdate'