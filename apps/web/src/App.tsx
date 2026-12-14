import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import RootLayout from './layouts/RootLayout';
import PlaceholderPage from './pages/PlaceholderPage';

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
        <Route path="contact" element={<PlaceholderPage title="Contact Us" />} />
        <Route path="terms" element={<PlaceholderPage title="Terms & Conditions" />} />
        <Route path="privacy" element={<PlaceholderPage title="Privacy Policy" />} />
        <Route path="login" element={<PlaceholderPage title="Login / SignUp" />} />
        <Route path="search" element={<PlaceholderPage title="Search" />} />
        <Route path="property/:id" element={<PlaceholderPage title="Property" />} />
        <Route path="list-property" element={<PlaceholderPage title="List your property" />} />
        <Route path="me" element={<PlaceholderPage title="My dashboard" />} />
        <Route path="owner" element={<PlaceholderPage title="Owner dashboard" />} />
        <Route path="admin" element={<PlaceholderPage title="Admin" />} />
        <Route path="agreements/:id" element={<PlaceholderPage title="Agreement" />} />
        {/* Legacy URLs */}
        <Route path="Aboutus" element={<Navigate to="/about" replace />} />
        <Route path="listproperty" element={<Navigate to="/list-property" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
