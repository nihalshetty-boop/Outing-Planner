import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { CreateOuting } from './pages/CreateOuting';
import { OutingPage } from './pages/OutingPage';
import './styles.css';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <header className="topbar">
          <Link to="/" className="brand">
            <span className="brand-mark" aria-hidden />
            Outing Planner
          </Link>
        </header>
        <main className="container">
          <Routes>
            <Route path="/" element={<CreateOuting />} />
            <Route path="/o/:id" element={<OutingPage />} />
          </Routes>
        </main>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
