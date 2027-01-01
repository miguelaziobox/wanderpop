import React from 'react';
import ReactDOM from 'react-dom/client';
import {App} from '@/app/App';
import type {MapStartup} from '@/app/startup';
import '@/styles.css';

export function mount(initial:MapStartup){
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App initial={initial}/>
    </React.StrictMode>
  );
}
