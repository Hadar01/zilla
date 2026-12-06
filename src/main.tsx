import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

function App() {
  return <p>Zilla is being built.</p>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
