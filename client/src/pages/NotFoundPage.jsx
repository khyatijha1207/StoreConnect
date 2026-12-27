import { Link } from 'react-router-dom';
import { PublicLayout } from '../layouts/PublicLayout';

export function NotFoundPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-xl px-4 py-24 text-center space-y-4">
        <p className="font-display text-7xl font-extrabold text-brand-800">404</p>
        <h1 className="text-2xl font-extrabold text-brand-950">This aisle doesn&apos;t exist</h1>
        <p className="text-sm text-slate-500">
          The page you&apos;re looking for may have moved or been removed.
        </p>
        <div className="pt-2">
          <Link to="/" className="btn-primary">Back to Home</Link>
        </div>
      </div>
    </PublicLayout>
  );
}
