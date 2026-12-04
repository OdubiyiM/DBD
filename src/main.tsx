import React, { Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

const AdminApp = lazy(() => import('./admin/AdminApp'));

function RootRouter() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function navigatePublic(path: string) {
    window.history.pushState(null, '', path);
    setPathname(path);
  }

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <Suspense
        fallback={
          <div style={{ minHeight: '100vh', background: '#0F172A', color: '#E2E8F0', display: 'grid', placeItems: 'center', fontFamily: 'sans-serif' }}>
            Loading DBD Studio…
          </div>
        }
      >
        <AdminApp onNavigatePublic={navigatePublic} />
      </Suspense>
    );
  }

  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RootRouter />
  </React.StrictMode>,
);
