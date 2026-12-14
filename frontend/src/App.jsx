import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { useAuth } from './context/AuthContext.jsx';
import AuthPage from './pages/AuthPage.jsx';
import CommunityDashboard from './pages/CommunityDashboard.jsx';
import ProviderDashboard from './pages/ProviderDashboard.jsx';

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-10 text-center text-stone-500">Loading…</p>;
  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<AuthPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }
  const home = user.role === 'PROVIDER' ? '/provider' : '/community';
  return (
    <Layout>
      <Routes>
        {user.role === 'PROVIDER'
          ? <Route path="/provider/:tab?" element={<ProviderDashboard />} />
          : <Route path="/community/:tab?" element={<CommunityDashboard />} />}
        <Route path="*" element={<Navigate to={home} replace />} />
      </Routes>
    </Layout>
  );
}
