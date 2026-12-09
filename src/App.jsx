import { usePath } from './router.jsx';
import Mobile from './routes/Mobile.jsx';
import TV from './routes/TV.jsx';

export default function App() {
  const path = usePath();
  if (path === '/tv') return <TV />;
  return <Mobile />;
}
