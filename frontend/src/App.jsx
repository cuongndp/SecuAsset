import { BrowserRouter } from 'react-router-dom';
import { ToastProvider } from './hooks/ToastContext';
import { DataProvider } from './hooks/DataContext';
import { AuthProvider } from './hooks/AuthContext';
import { ToastContainer } from './components/common/ToastContainer';
import { AppRoutes } from './routes/AppRoutes';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <DataProvider>
          <AuthProvider>
            <AppRoutes />
            <ToastContainer />
          </AuthProvider>
        </DataProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
