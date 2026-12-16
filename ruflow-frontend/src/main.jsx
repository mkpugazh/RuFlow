import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from './app/store';
import { AuthProvider } from './context/AuthContext';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { NotificationProvider } from './context/NotificationContext';
import App from './App';
import './index.css';

class RootErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-xl border border-rose-200 bg-white p-6 shadow-sm space-y-3">
            <h1 className="text-base font-semibold text-rose-800">
              Application Render Error
            </h1>
            <pre className="text-xs bg-rose-50 text-rose-900 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap">
              {this.state.error?.message || String(this.state.error)}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#556B2F] text-[#F7F9F2] text-xs font-medium"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RootErrorBoundary>
      <Provider store={store}>
        <BrowserRouter>
          <AuthProvider>
            <WorkspaceProvider>
              <NotificationProvider>
                <App />
              </NotificationProvider>
            </WorkspaceProvider>
          </AuthProvider>
        </BrowserRouter>
      </Provider>
    </RootErrorBoundary>
  </StrictMode>
);