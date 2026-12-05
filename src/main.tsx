import { createRoot } from 'react-dom/client';
import './index.css';

import App from './App';

import { initialize as initializeAnalytics } from './helpers/analytics';
import { reserveDuoSideBar } from './helpers/duoSideBar';

initializeAnalytics();
reserveDuoSideBar();

const domNode = document.getElementById('root');
const root = createRoot(domNode as Element);
root.render(<App />);
