import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('MISTI ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF7F3] dark:bg-[#171215] text-[#292326] dark:text-[#F7F1F3] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#211A1E] border border-[#EDE5E5] dark:border-[#362B30] rounded-2xl p-8 text-center shadow-sm">
            <div className="w-12 h-12 rounded-full bg-[#F3E4E8] dark:bg-[#35232C] text-[#6E3449] dark:text-[#D48DA3] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="font-display text-2xl font-semibold mb-2">Something interrupted MISTI</h2>
            <p className="text-sm text-[#8A7D82] dark:text-[#B2A3A9] mb-6 leading-relaxed">
              We caught a runtime error before it could affect your session. Refresh to restore your workspace.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6E3449] text-white text-sm font-medium hover:bg-[#5b2a3c] transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Reload MISTI
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
