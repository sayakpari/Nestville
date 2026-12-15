import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import RootLayout from './layouts/RootLayout';
import PlaceholderPage from './pages/PlaceholderPage';
import RequireAuth from './auth/RequireAuth';

// Route-level code splitting. File names and import paths match case exactly
// (legacy bug: './components/home' vs Home.jsx broke Linux/Vercel builds).
const HomePage = lazy(() => import('./pages/HomePage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const PropertyPage = lazy(() => import('./pages/PropertyPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const ListPropertyPage = lazy(() => import('./pages/ListPropertyPage'));
const WizardPage = lazy(() => import('./features/wizard/WizardPage'));
const OwnerDashboard = lazy(() => import('./pages/OwnerDashboard'));
const TenantDashboard = lazy(() => import('./pages/TenantDashboard'));
const AgreementPage = lazy(() => import('./pages/AgreementPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));

export default function App() {
  return (
    <Routes>
      <Route element={<RootLayout />}>
        <Route index element={<HomePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="terms" element={<PlaceholderPage title="Terms & Conditions" />} />
        <Route path="privacy" element={<PlaceholderPage title="Privacy Policy" />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="verify-email" element={<VerifyEmailPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="property/:id" element={<PropertyPage />} />
        <Route path="list-property" element={<ListPropertyPage />} />
        <Route
          path="owner/listings/new"
          element={
            <RequireAuth roles={['owner']}>
              <WizardPage />
            </RequireAuth>
          }
        />
        <Route
          path="owner/listings/:id/edit"
          element={
            <RequireAuth roles={['owner']}>
              <WizardPage />
            </RequireAuth>
          }
        />
        <Route
          path="me"
          element={
            <RequireAuth roles={['tenant']}>
              <TenantDashboard />
            </RequireAuth>
          }
        />
        <Route
          path="owner"
          element={
            <RequireAuth roles={['owner']}>
              <OwnerDashboard />
            </RequireAuth>
          }
        />
        <Route
          path="admin"
          element={
            <RequireAuth roles={['admin']}>
              <AdminPage />
            </RequireAuth>
          }
        />
        <Route
          path="agreements/:id"
          element={
            <RequireAuth>
              <AgreementPage />
            </RequireAuth>
          }
        />
        {/* Legacy URLs */}
        <Route path="Aboutus" element={<Navigate to="/about" replace />} />
        <Route path="listproperty" element={<Navigate to="/list-property" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
