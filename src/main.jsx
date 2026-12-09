// StrictMode is left off: the prototype's class component starts timers and audio in its constructor/mount.
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './fullscreen.css';

createRoot(document.getElementById('root')).render(
  <App />
);
