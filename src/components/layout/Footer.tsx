import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, MessageSquare } from 'lucide-react';
import { BRAND_NAME, BRAND_TAGLINE } from '../../types';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-navy-900 text-slate-300 pt-12 sm:pt-16 pb-24 md:pb-12 border-t border-navy-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 mb-10 sm:mb-12">
          {/* Brand Column */}
          <div className="space-y-4 lg:col-span-1">
            <Link to="/" className="flex items-center space-x-3">
              <div className="w-11 h-11 rounded-full overflow-hidden bg-white/10 border border-gold-500/60 p-0.5 flex items-center justify-center shrink-0">
                <img src="/logo.png" alt="VIDISHACITY BUSINESS Logo" width={44} height={44} className="w-full h-full object-contain rounded-full" />
              </div>
              <div className="leading-tight">
                <div className="font-serif text-lg font-bold text-white tracking-tight">
                  VIDISHACITY
                </div>
                <div className="text-[11px] font-bold tracking-[0.16em] text-gold-400 uppercase">
                  BUSINESS
                </div>
              </div>
            </Link>
            <p className="text-xs font-semibold text-gold-300">
              {BRAND_TAGLINE}
            </p>
            <p className="text-xs text-slate-300 leading-relaxed">
              Local business discovery platform dedicated to Vidisha’s shops, restaurants, hotels, professionals, and services.
            </p>
            <div className="flex items-center space-x-2 text-xs text-slate-300 pt-1">
              <MapPin className="w-4 h-4 text-gold-400 shrink-0" />
              <span>Vidisha, Madhya Pradesh – 464001</span>
            </div>
          </div>

          {/* Popular Categories */}
          <div>
            <h3 className="text-white font-semibold text-xs uppercase tracking-wider mb-4 border-b border-navy-700 pb-2">
              Popular in Vidisha
            </h3>
            <ul className="space-y-2 text-xs">
              <li><Link to="/shops-in-vidisha" className="text-slate-300 hover:text-gold-300 transition-colors">All Shops in Vidisha</Link></li>
              <li><Link to="/restaurants-in-vidisha" className="text-slate-300 hover:text-gold-300 transition-colors">Restaurants in Vidisha</Link></li>
              <li><Link to="/cafes-in-vidisha" className="text-slate-300 hover:text-gold-300 transition-colors">Cafes in Vidisha</Link></li>
              <li><Link to="/hotels-in-vidisha" className="text-slate-300 hover:text-gold-300 transition-colors">Hotels in Vidisha</Link></li>
              <li><Link to="/doctors-in-vidisha" className="text-slate-300 hover:text-gold-300 transition-colors">Doctors & Clinics</Link></li>
              <li><Link to="/coaching-in-vidisha" className="text-slate-300 hover:text-gold-300 transition-colors">Coaching Classes</Link></li>
              <li><Link to="/gyms-in-vidisha" className="text-slate-300 hover:text-gold-300 transition-colors">Gyms & Fitness</Link></li>
              <li><Link to="/lawyers-in-vidisha" className="text-slate-300 hover:text-gold-300 transition-colors">Lawyers in Vidisha</Link></li>
              <li><Link to="/real-estate-in-vidisha" className="text-slate-300 hover:text-gold-300 transition-colors">Real Estate</Link></li>
              <li><Link to="/pet-shops-in-vidisha" className="text-slate-300 hover:text-gold-300 transition-colors">Pet Shops & Vet Care</Link></li>
            </ul>
          </div>

          {/* Localities */}
          <div>
            <h3 className="text-white font-semibold text-xs uppercase tracking-wider mb-4 border-b border-navy-700 pb-2">
              Vidisha Localities
            </h3>
            <ul className="space-y-2 text-xs">
              <li><Link to="/locality/station-road" className="text-slate-300 hover:text-gold-300 transition-colors">Station Road</Link></li>
              <li><Link to="/locality/durga-nagar" className="text-slate-300 hover:text-gold-300 transition-colors">Durga Nagar</Link></li>
              <li><Link to="/locality/khariphatak" className="text-slate-300 hover:text-gold-300 transition-colors">Khariphatak</Link></li>
              <li><Link to="/locality/madhavganj" className="text-slate-300 hover:text-gold-300 transition-colors">Madhavganj</Link></li>
              <li><Link to="/locality/tilak-chowk" className="text-slate-300 hover:text-gold-300 transition-colors">Tilak Chowk</Link></li>
              <li><Link to="/locality/bada-bazar" className="text-slate-300 hover:text-gold-300 transition-colors">Bada Bazar</Link></li>
              <li><Link to="/locality/civil-lines" className="text-slate-300 hover:text-gold-300 transition-colors">Civil Lines</Link></li>
              <li><Link to="/localities" className="text-gold-400 hover:text-gold-300 font-medium">View All Localities →</Link></li>
            </ul>
          </div>

          {/* For Business Owners */}
          <div>
            <h3 className="text-white font-semibold text-xs uppercase tracking-wider mb-4 border-b border-navy-700 pb-2">
              For Businesses
            </h3>
            <ul className="space-y-2 text-xs">
              <li><Link to="/list-your-business" className="text-slate-300 hover:text-gold-300 transition-colors">List Your Business</Link></li>
              <li><Link to="/pricing" className="text-slate-300 hover:text-gold-300 transition-colors">Pricing & Plans</Link></li>
              <li><Link to="/owner-dashboard" className="text-slate-300 hover:text-gold-300 transition-colors">Business Owner Dashboard</Link></li>
              <li><Link to="/advertise" className="text-slate-300 hover:text-gold-300 transition-colors">Advertise With Us</Link></li>
              <li><Link to="/listing-policy" className="text-slate-300 hover:text-gold-300 transition-colors">Listing Policy</Link></li>
              <li><Link to="/terms" className="text-slate-300 hover:text-gold-300 transition-colors">Terms of Service</Link></li>
              <li><Link to="/privacy" className="text-slate-300 hover:text-gold-300 transition-colors">Privacy Policy</Link></li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-white font-semibold text-xs uppercase tracking-wider mb-4 border-b border-navy-700 pb-2">
              Contact & Support
            </h3>
            <p className="text-xs text-slate-300 mb-3.5 leading-relaxed">
              Questions about listing verification, payments, or renewals?
            </p>
            <div className="space-y-2.5 text-xs">
              <a href="tel:7000845940" className="flex items-center space-x-2 text-slate-200 hover:text-gold-300 transition-colors">
                <Phone className="w-4 h-4 text-gold-400 shrink-0" />
                <span>+91 7000845940</span>
              </a>
              <a href="https://wa.me/917000845940" target="_blank" rel="noreferrer" className="flex items-center space-x-2 text-gold-300 hover:text-white transition-colors">
                <MessageSquare className="w-4 h-4 text-gold-400 shrink-0" />
                <span>WhatsApp Support</span>
              </a>
              <a href="mailto:contact@vidishacity.in" className="flex items-center space-x-2 text-slate-200 hover:text-gold-300 transition-colors">
                <Mail className="w-4 h-4 text-gold-400 shrink-0" />
                <span>contact@vidishacity.in</span>
              </a>
              <Link to="/contact" className="inline-block text-xs font-medium text-gold-400 hover:underline pt-1">
                Visit Contact Page →
              </Link>
            </div>
          </div>
        </div>

        {/* Commercial & Placement Disclosure */}
        <div className="border border-navy-700 bg-navy-950/60 rounded-xl p-4 text-xs text-slate-300 leading-relaxed">
          <p className="font-semibold text-gold-300 mb-1">
            Directory Placement &amp; Commercial Disclosure
          </p>
          <p>
            {BRAND_NAME} (vidishacity.in) is a local business discovery and advertising platform for Vidisha, Madhya Pradesh. Gold Priority, Featured, and Sponsored badges represent commercial paid placements and do not constitute an independent endorsement or affect actual business ratings. Existing legacy Standard Lifetime listings remain active subject to continued platform operation and listing eligibility.
          </p>
        </div>

        <div className="mt-8 text-center text-xs text-slate-300 space-y-1">
          <p>© {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.</p>
          <p className="text-gold-300 font-medium">{BRAND_TAGLINE}</p>
        </div>
      </div>
    </footer>
  );
};
