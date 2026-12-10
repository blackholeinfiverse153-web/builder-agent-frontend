import React from 'react'
import ReactDOM from 'react-dom/client'
// Self-hosted type (no CDN): Atkinson Hyperlegible Next for all UI and reading text, its Mono
// sibling only for machine text. Upright weights 200-800; latin-ext loads only when needed.
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css'
import '@fontsource-variable/atkinson-hyperlegible-mono/wght.css'
import App from './App.tsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
