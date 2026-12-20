import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Menu,
  X,
  Plus,
  MapPin,
  LayoutGrid,
  Tag,
  Briefcase
} from 'lucide-react';
import { BRAND_TAGLINE } from '../../types';

export const Header: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  const navLinkClass = (active: boolean) =>
    `px-3.5 py-2 rounded-lg text-sm font-medium transition-colors duration-150 flex items-center space-x-1.5 ${
      active
        ? 'text-navy-900 bg-ivory-200 font-semibold'
        : 'text-slate-600 hover:text-navy-900 hover:bg-ivory-200/70'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-ivory-300 shadow-[0_1px_6px_rgba(11,18,32,0.04)]">
      {/* Top Location & Brand Tagline Strip */}
      <div className="bg-navy-900 text-ivory-200 text-xs py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center space-x-1.5 text-[11px] sm:text-xs">
            <MapPin className="w-3.5 h-3.5 text-gold-400 shrink-0" />
            <span className="font-medium text-white">Vidisha, Madhya Pradesh</span>
            <span className="text-slate-400 hidden sm:inline">• {BRAND_TAGLINE}</span>
          </div>

          <div className="flex items-center space-x-4 text-[11px] tracking-wide">
            <Link to="/owner-dashboard" className="text-gold-300 hover:text-white transition-colors font-medium inline-flex items-center space-x-1">
              <Briefcase className="w-3 h-3" />
              <span>Owner Dashboard</span>
            </Link>
            <span className="text-navy-600 hidden sm:inline">|</span>
            <Link to="/pricing" className="hidden sm:inline text-slate-300 hover:text-white transition-colors">
              Pricing Plans
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navigation Row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-[72px]">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center space-x-3 group shrink-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden bg-navy-900 p-0.5 flex items-center justify-center border border-gold-500/70 shadow-sm group-hover:scale-105 transition-transform duration-200">
              <img
                src="/logo.png"
                alt="VIDISHACITY BUSINESS Logo"
                width={44}
                height={44}
                className="w-full h-full object-contain rounded-full"
              />
            </div>
            <div className="leading-tight">
              <div className="flex items-baseline space-x-1">
                <span className="font-serif text-lg sm:text-xl font-bold tracking-tight text-navy-900">
                  VIDISHACITY
                </span>
                <span className="text-[11px] sm:text-xs font-bold tracking-[0.16em] text-gold-600 uppercase">
                  BUSINESS
                </span>
              </div>
              <p className="text-[10px] text-slate-500 font-medium hidden sm:block">
                {BRAND_TAGLINE}
              </p>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-1" aria-label="Main navigation">
            <Link to="/" className={navLinkClass(isActive('/'))}>
              <span>Home</span>
            </Link>
            <Link to="/categories" className={navLinkClass(isActive('/categories') || location.pathname.startsWith('/category/'))}>
              <LayoutGrid className="w-3.5 h-3.5 text-gold-600" />
              <span>Categories</span>
            </Link>
            <Link to="/localities" className={navLinkClass(isActive('/localities') || location.pathname.startsWith('/locality/'))}>
              <MapPin className="w-3.5 h-3.5 text-gold-600" />
              <span>Localities</span>
            </Link>
            <Link to="/offers" className={navLinkClass(isActive('/offers'))}>
              <Tag className="w-3.5 h-3.5 text-gold-600" />
              <span>Offers</span>
            </Link>
            <Link to="/pricing" className={navLinkClass(isActive('/pricing'))}>
              <span>Pricing</span>
            </Link>
          </nav>

          {/* Desktop Right CTA */}
          <div className="hidden md:flex items-center space-x-2.5">
            <Link
              to="/search"
              className="px-4 py-2 rounded-lg text-sm font-semibold text-navy-900 border border-ivory-300 hover:border-navy-900/30 hover:bg-ivory-100 transition-colors"
            >
              Explore
            </Link>
            <Link
              to="/list-your-business"
              className="inline-flex items-center space-x-1.5 px-4 sm:px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 shadow-sm transition-all duration-150"
            >
              <Plus className="w-4 h-4 text-gold-400 stroke-[2.5]" />
              <span>List Your Business</span>
            </Link>
          </div>

          {/* Mobile Right Controls */}
          <div className="flex md:hidden items-center space-x-2">
            <Link
              to="/list-your-business"
              className="px-3 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold inline-flex items-center space-x-1 shadow-sm"
              aria-label="List Your Business"
            >
              <Plus className="w-3.5 h-3.5 text-gold-400 stroke-[2.5]" />
              <span>List</span>
            </Link>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-9 h-9 rounded-lg bg-ivory-100 border border-ivory-300 flex items-center justify-center text-navy-900 hover:bg-ivory-200 focus:outline-none transition-colors"
              aria-label="Toggle Navigation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-ivory-300 bg-white px-4 pt-3 pb-6 space-y-1 shadow-lg">
          <Link to="/" onClick={() => setMobileMenuOpen(false)} className={`block px-4 py-2.5 rounded-lg text-sm font-medium ${isActive('/') ? 'bg-ivory-200 text-navy-900 font-semibold' : 'text-slate-700 hover:bg-ivory-100'}`}>
            Home
          </Link>
          <Link to="/categories" onClick={() => setMobileMenuOpen(false)} className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-medium ${isActive('/categories') ? 'bg-ivory-200 text-navy-900 font-semibold' : 'text-slate-700 hover:bg-ivory-100'}`}>
            <LayoutGrid className="w-4 h-4 text-gold-600" />
            <span>Categories</span>
          </Link>
          <Link to="/localities" onClick={() => setMobileMenuOpen(false)} className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-medium ${isActive('/localities') ? 'bg-ivory-200 text-navy-900 font-semibold' : 'text-slate-700 hover:bg-ivory-100'}`}>
            <MapPin className="w-4 h-4 text-gold-600" />
            <span>Localities in Vidisha</span>
          </Link>
          <Link to="/offers" onClick={() => setMobileMenuOpen(false)} className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-medium ${isActive('/offers') ? 'bg-ivory-200 text-navy-900 font-semibold' : 'text-slate-700 hover:bg-ivory-100'}`}>
            <Tag className="w-4 h-4 text-gold-600" />
            <span>Offers & Promotions</span>
          </Link>
          <Link to="/pricing" onClick={() => setMobileMenuOpen(false)} className={`block px-4 py-2.5 rounded-lg text-sm font-medium ${isActive('/pricing') ? 'bg-ivory-200 text-navy-900 font-semibold' : 'text-slate-700 hover:bg-ivory-100'}`}>
            Pricing Plans
          </Link>
          <Link to="/owner-dashboard" onClick={() => setMobileMenuOpen(false)} className={`flex items-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-medium ${isActive('/owner-dashboard') ? 'bg-ivory-200 text-navy-900 font-semibold' : 'text-slate-700 hover:bg-ivory-100'}`}>
            <Briefcase className="w-4 h-4 text-gold-600" />
            <span>Business Owner Dashboard</span>
          </Link>
          <Link to="/advertise" onClick={() => setMobileMenuOpen(false)} className={`block px-4 py-2.5 rounded-lg text-sm font-medium ${isActive('/advertise') ? 'bg-ivory-200 text-navy-900 font-semibold' : 'text-slate-700 hover:bg-ivory-100'}`}>
            Advertise With Us
          </Link>

          <div className="pt-3 border-t border-ivory-300">
            <Link
              to="/list-your-business"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full flex items-center justify-center space-x-2 px-4 py-3 rounded-lg text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 shadow-sm"
            >
              <Plus className="w-4 h-4 text-gold-400 stroke-[2.5]" />
              <span>List Your Business</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};
