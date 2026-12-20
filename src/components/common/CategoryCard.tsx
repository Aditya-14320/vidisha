import React from 'react';
import { Link } from 'react-router-dom';
import { DynamicIcon } from './DynamicIcon';
import { Category } from '../../types';
import { ChevronRight } from 'lucide-react';
import { getCategoryCanonicalPath } from '../../utils/seoHelpers';

interface CategoryCardProps {
  category: Category;
  compact?: boolean;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({ category, compact = false }) => {
  const categoryPath = getCategoryCanonicalPath(category);

  if (compact) {
    return (
      <Link
        to={categoryPath}
        className="flex flex-col items-center justify-center p-4 bg-white rounded-2xl border border-ivory-300 shadow-card hover:border-gold-400 hover:shadow-card-hover transition-all duration-200 group text-center"
      >
        <div className="w-11 h-11 rounded-xl bg-ivory-200 text-navy-900 flex items-center justify-center mb-2.5 group-hover:bg-navy-900 group-hover:text-gold-400 transition-colors duration-200">
          <DynamicIcon name={category.icon} className="w-5 h-5" />
        </div>
        <span className="text-xs font-semibold text-navy-900 group-hover:text-gold-700 line-clamp-1">
          {category.name}
        </span>
      </Link>
    );
  }

  return (
    <Link
      to={categoryPath}
      className="flex items-start p-4 sm:p-5 bg-white rounded-2xl border border-ivory-300 shadow-card hover:border-gold-400 hover:shadow-card-hover transition-all duration-200 group"
    >
      <div className="w-11 h-11 rounded-xl bg-ivory-200 text-navy-900 flex items-center justify-center shrink-0 mr-3.5 group-hover:bg-navy-900 group-hover:text-gold-400 transition-colors duration-200">
        <DynamicIcon name={category.icon} className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-bold text-navy-900 group-hover:text-gold-700 truncate">
            {category.name}
          </h3>
          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-gold-600 group-hover:translate-x-0.5 transition-all shrink-0" />
        </div>
        <p className="text-xs text-slate-600 line-clamp-2 mt-1 leading-relaxed">
          {category.description}
        </p>
      </div>
    </Link>
  );
};
