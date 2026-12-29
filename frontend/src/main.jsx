import React from 'react'
import ReactDOM from 'react-dom/client'
import { GoogleOAuthProvider } from '@react-oauth/google'
import App from './App.jsx'
import { StoreProvider, useStore } from './context/StoreContext.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import './atelier.css'
import './index.css'

// Google client id comes only from the validated backend configuration.
const GoogleWrap = ({ children }) => {
  const { googleClientId, portfolioDemo, loaded, configError } = useStore()
  const id = googleClientId
  // Isolated shopper mode uses a redirect-based OIDC flow; do not load an external
  // Google script in that mode or before the backend configuration is known.
  if (!loaded || configError || portfolioDemo || !id) return children
  return <GoogleOAuthProvider clientId={id}>{children}</GoogleOAuthProvider>
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <StoreProvider>
        <GoogleWrap>
          <App />
        </GoogleWrap>
      </StoreProvider>
    </ErrorBoundary>
  </React.StrictMode>,
)
