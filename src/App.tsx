import { BrowserRouter as Router, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Header from './components/Header/Header';
import Footer from './components/Footer/Footer';
import AppRoutes from './routes/AppRoutes';
import ErrorBoundary from './components/ErrorBoundary/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';

const ErrorFallback = () => {
  const { t } = useTranslation();
  return (
    <div className="route-error">
      <p>{t('errors.somethingWentWrong')}</p>
      <button type="button" onClick={() => window.location.reload()}>
        {t('errors.reload')}
      </button>
    </div>
  );
};

// Clears the error when the path changes, so the fallback goes away after the
// user leaves a broken page. Unlike key={pathname}, it does not remount the
// whole tree, so shared layouts such as ShelterLayout keep their state.
const RouteErrorBoundary = () => {
  const location = useLocation();
  return (
    <ErrorBoundary resetKey={location.pathname} fallback={<ErrorFallback />}>
      <AppRoutes />
    </ErrorBoundary>
  );
};

function App() {
  return (
    <Router basename="/adoptly-frontend">
      <AuthProvider>
        <Header />
        <main>
          <RouteErrorBoundary />
        </main>
        <Footer />
      </AuthProvider>
    </Router>
  );
}

export default App;
