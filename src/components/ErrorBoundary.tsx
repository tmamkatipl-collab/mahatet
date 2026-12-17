import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'अपेक्षित नसलेली तांत्रिक अडचण आली आहे.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendlyMsg = 'डेटा लोड करताना किंवा जतन करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          friendlyMsg = `परवानगी किंवा नेटवर्क त्रुटी: ${parsed.error}`;
        }
      } catch {
        // plain error message
      }

      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">काहीतरी चूक झाली</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{friendlyMsg}</p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-indigo-700 text-white rounded-xl font-semibold text-sm hover:bg-indigo-800 transition-colors min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>पुन्हा लोड करा</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
