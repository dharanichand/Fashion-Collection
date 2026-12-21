import React from 'react'
import ReactDOM from 'react-dom/client'
import { GoogleOAuthProvider } from '@react-oauth/google'
import App from './App.jsx'
import { StoreProvider, useStore } from './context/StoreContext.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import './atelier.css'
import './index.css'

// Google client id comes from the backend config (or VITE_GOOGLE_CLIENT_ID as a fallback)
const GoogleWrap = ({ children }) => {
  const { googleClientId } = useStore()
  const id = googleClientId || import.meta.env.VITE_GOOGLE_CLIENT_ID || 'google-not-configured'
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
