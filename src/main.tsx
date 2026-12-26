import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import './index.css';

// Detect Google Maps Platform authentication/quota exhaustion errors
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};
const BENIGN_LITERT_PATTERNS = [
  /^INFO:\s*\[(?:environment\.cc|accelerator_registry\.cc|gpu_registry\.cc|cpu_registry\.cc|gpu_environment\.h):\d+\]/,
  /^WARNING:\s*\[npu_registry\.cc:\d+\]\s*NPU accelerator could not be loaded and registered/,
];
const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  const msg = args.map((a) => String(a)).join(' ').trim();
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
  if (BENIGN_LITERT_PATTERNS.some((re) => re.test(msg))) {
    console.debug(...args);
    return;
  }
  origConsoleError.apply(console, args);
};

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <AuthProvider>
      <App />
    </AuthProvider>
  </ErrorBoundary>
);
