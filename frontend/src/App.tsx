import { Navigate, Route, Routes } from 'react-router-dom';

import { useAuth } from './auth/AuthContext';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import FindJobs from './pages/FindJobs';
import Login from './pages/Login';
import ModelSelection from './pages/ModelSelection';
import Signup from './pages/Signup';
import UploadResume from './pages/UploadResume';

function Protected({ children }: { children: React.ReactNode }) {
  const { token, loading } = useAuth();
  if (loading) return <div className="center">Loading...</div>;
  if (!token) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  const { token } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={token ? <Navigate to="/find" replace /> : <Login />} />
      <Route path="/signup" element={token ? <Navigate to="/find" replace /> : <Signup />} />
      <Route path="/find" element={<Protected><FindJobs /></Protected>} />
      <Route path="/resume" element={<Protected><UploadResume /></Protected>} />
      <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
      <Route path="/models" element={<Protected><ModelSelection /></Protected>} />
      <Route path="*" element={<Navigate to="/find" replace />} />
    </Routes>
  );
}
