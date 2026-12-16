import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft } from 'lucide-react';

export default function NotFoundPage({ homePath = '/admin' }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-8 sm:p-12 text-center shadow-xs max-w-lg mx-auto mt-8">
      <div className="mx-auto mb-4 w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
        <AlertCircle className="w-6 h-6" aria-hidden="true" />
      </div>
      <h1 className="text-xl font-bold text-slate-900">Page Not Found</h1>
      <p className="mt-2 text-sm text-slate-600">
        The page you requested does not exist in Teacher Productivity Suite.
      </p>
      <div className="mt-6">
        <Link
          to={homePath}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
