import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Index from './pages/Index';
import NotFound from './pages/NotFound';
import LoginForm from './components/ui/LoginForm';

function AppContent() {
  const { user } = useAuth();

  return (
    <Routes>
      {/* 登录页面公开访问 */}
      <Route path="/login" element={
        user ? <Navigate to="/" replace /> : <LoginForm />
      } />
      
      {/* 主页面需要登录 */}
      <Route 
        path="/" 
        element={
          <ProtectedRoute>
            <Index />
          </ProtectedRoute>
        } 
      />
      
      {/* 其他需要登录的页面 */}
      <Route 
        path="*" 
        element={
          <ProtectedRoute>
            <NotFound />
          </ProtectedRoute>
        } 
      />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <AppContent />
      </Router>
    </AuthProvider>
  );
}

export default App;