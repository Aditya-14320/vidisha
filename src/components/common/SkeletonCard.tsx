import React from 'react';

export const BusinessCardSkeleton: React.FC = () => {
  return (
    <div className="bg-white rounded-2xl border border-ivory-300 overflow-hidden shadow-card">
      <div className="h-44 sm:h-48 w-full skeleton-shimmer" />
      <div className="p-5 space-y-3">
        <div className="flex justify-between">
          <div className="h-3 w-20 skeleton-shimmer rounded-full" />
          <div className="h-3 w-14 skeleton-shimmer rounded-full" />
        </div>
        <div className="h-5 w-3/4 skeleton-shimmer rounded-lg" />
        <div className="h-3 w-full skeleton-shimmer rounded" />
        <div className="h-3 w-2/3 skeleton-shimmer rounded" />
        <div className="pt-3 border-t border-ivory-200 flex gap-2">
          <div className="h-9 flex-1 skeleton-shimmer rounded-lg" />
          <div className="h-9 flex-1 skeleton-shimmer rounded-lg" />
        </div>
      </div>
    </div>
  );
};

export const CategoryCardSkeleton: React.FC = () => {
  return (
    <div className="p-4 bg-white rounded-2xl border border-ivory-300 flex flex-col items-center space-y-2.5 shadow-card">
      <div className="w-11 h-11 rounded-xl skeleton-shimmer" />
      <div className="h-3 w-20 skeleton-shimmer rounded" />
    </div>
  );
};
