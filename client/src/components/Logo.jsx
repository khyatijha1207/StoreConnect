import { ShoppingBasket, Sparkles } from 'lucide-react';

export function Logo({ light = false, compact = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`relative flex h-10 w-10 items-center justify-center rounded-xl shadow-sm ${
          light ? 'bg-harvest-400 text-brand-950' : 'bg-brand-800 text-harvest-400'
        }`}
      >
        <ShoppingBasket className="h-5 w-5" strokeWidth={2.3} />
        <Sparkles className="absolute -top-1 -right-1 h-3.5 w-3.5 text-limeaccent-400 fill-limeaccent-400" />
      </div>
      {!compact && (
        <div className="leading-none">
          <span
            className={`block font-display text-xl font-extrabold tracking-tight ${
              light ? 'text-white' : 'text-brand-950'
            }`}
          >
            Store<span className={light ? 'text-limeaccent-400' : 'text-brand-600'}>Connect</span>
          </span>
          <span
            className={`block text-[10px] font-medium tracking-wide uppercase mt-0.5 ${
              light ? 'text-brand-100/80' : 'text-slate-500'
            }`}
          >
            Hyperlocal Fresh
          </span>
        </div>
      )}
    </div>
  );
}
