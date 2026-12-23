import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Ocorreu um erro inesperado.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary caught error:', error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-slate-950 text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-white/15 p-6 space-y-4 text-center shadow-2xl">
            <div className="text-4xl">🌵</div>
            <h1 className="text-xl font-extrabold font-display">Ops! Algo deu errado no Moscool</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Não foi possível sincronizar alguns dados agora. Tente recarregar a página ou entrar
              novamente com sua conta Google.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-pink-500 font-bold text-sm text-white hover:brightness-110 transition cursor-pointer"
            >
              Recarregar Moscool
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
