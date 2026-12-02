import React from 'react';

/**
 * Prevents a single component exception from white-screening the whole React app.
 * Renders children directly with zero visual change during normal operation.
 */
export default class RouteErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }

  componentDidCatch(error, info) {
    console.error('RouteErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-xl mx-auto my-12 p-6 rounded-2xl border border-rose-300/60 bg-white dark:bg-[#170D14] dark:border-rose-900/50 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-rose-500/15 text-[#E11D48] flex items-center justify-center">
            <i className="fas fa-triangle-exclamation text-lg" />
          </div>
          <h2 className="text-lg font-extrabold font-poppins text-[#2E0F1D] dark:text-white">
            Something went wrong loading this view
          </h2>
          <p className="text-xs text-[#5E3A4A] dark:text-rose-200/80 break-words">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-5 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold cursor-pointer"
          >
            Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
