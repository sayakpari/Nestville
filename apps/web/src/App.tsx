import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import RootLayout from './layouts/RootLayout';

// Route-level code splitting. File names and import paths match case exactly
// (legacy bug: './components/home' vs Home.jsx broke Linux/Vercel builds).
const HomePage = lazy(() => import('./pages/HomePage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

export default function App() {
  return (
    <Routes>
      <Route element={<RootLayout />}>
        <Route index element={<HomePage />} />
        <Route path="about" element={<AboutPage />} />
        {/* Legacy URLs */}
        <Route path="Aboutus" element={<Navigate to="/about" replace />} />
        <Route path="listproperty" element={<Navigate to="/list-property" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
