import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, MessageSquare, Sparkles } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#09090b] text-[#a1a1aa] pt-12 sm:pt-16 pb-24 md:pb-14 border-t border-[#1c1c22]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 mb-10 sm:mb-14">
          {/* Brand Col */}
          <div className="space-y-4">
            <div className="flex items-center space-x-3">
              <div className="w-11 h-11 rounded-full overflow-hidden bg-white/5 border-2 border-gold-500/60 p-0.5 flex items-center justify-center shadow-md">
                <img src="/logo.png" alt="Vidisha City Logo" width={44} height={44} className="w-full h-full object-contain rounded-full" />
              </div>
              <span className="font-serif text-2xl font-bold text-white tracking-tight">
                Vidisha<span className="text-gold-500 font-serif italic ml-0.5">City</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#8e8e93] leading-relaxed font-light">
              Vidisha’s digital business discovery directory connecting residents and travelers with verified shops, healthcare providers, dining, and services in Vidisha, Madhya Pradesh.
            </p>
            <div className="flex items-center space-x-2 text-xs text-gold-400 pt-1">
              <MapPin className="w-4 h-4 text-gold-500 shrink-0" />
              <span>Vidisha, Madhya Pradesh – 464001</span>
            </div>
          </div>

          {/* Popular Categories */}
          <div>
            <h3 className="font-serif text-white font-bold text-sm uppercase tracking-wider mb-4 border-b border-[#24242a] pb-2">
              Popular in Vidisha
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li>
                <Link to="/shops-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  All Shops in Vidisha
                </Link>
              </li>
              <li>
                <Link to="/mobile-shops-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Mobile Shops
                </Link>
              </li>
              <li>
                <Link to="/grocery-shops-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Grocery & Kirana
                </Link>
              </li>
              <li>
                <Link to="/medical-stores-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Medical Stores
                </Link>
              </li>
              <li>
                <Link to="/clothing-shops-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Clothing & Fashion
                </Link>
              </li>
              <li>
                <Link to="/electronics-shops-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Electronics Shops
                </Link>
              </li>
              <li>
                <Link to="/furniture-shops-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Furniture Shops
                </Link>
              </li>
              <li>
                <Link to="/restaurants-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Restaurants in Vidisha
                </Link>
              </li>
              <li>
                <Link to="/cafes-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Cafes in Vidisha
                </Link>
              </li>
              <li>
                <Link to="/hotels-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Hotels in Vidisha
                </Link>
              </li>
              <li>
                <Link to="/doctors-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Doctors & Hospitals
                </Link>
              </li>
              <li>
                <Link to="/gyms-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Gyms in Vidisha
                </Link>
              </li>
              <li>
                <Link to="/coaching-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Coaching in Vidisha
                </Link>
              </li>
              <li>
                <Link to="/pet-shops-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Pet Shops in Vidisha
                </Link>
              </li>
              <li>
                <Link to="/real-estate-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Real Estate in Vidisha
                </Link>
              </li>
              <li>
                <Link to="/lawyers-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Lawyers in Vidisha
                </Link>
              </li>
              <li>
                <Link to="/repair-services-in-vidisha" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Repair Services
                </Link>
              </li>
            </ul>
          </div>

          {/* Vidisha Localities */}
          <div>
            <h3 className="font-serif text-white font-bold text-sm uppercase tracking-wider mb-4 border-b border-[#24242a] pb-2">
              Vidisha Localities
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li>
                <Link to="/locality/station-road" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Station Road
                </Link>
              </li>
              <li>
                <Link to="/locality/durga-nagar" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Durga Nagar
                </Link>
              </li>
              <li>
                <Link to="/locality/khariphatak" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Khariphatak
                </Link>
              </li>
              <li>
                <Link to="/locality/madhavganj" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Madhavganj
                </Link>
              </li>
              <li>
                <Link to="/locality/tilak-chowk" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Tilak Chowk
                </Link>
              </li>
              <li>
                <Link to="/locality/bada-bazar" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Bada Bazar
                </Link>
              </li>
              <li>
                <Link to="/locality/civil-lines" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Civil Lines
                </Link>
              </li>
              <li>
                <Link to="/localities" className="text-gold-400 hover:text-gold-300 transition-colors font-medium">
                  View All Localities →
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Policies */}
          <div>
            <h3 className="font-serif text-white font-bold text-sm uppercase tracking-wider mb-4 border-b border-[#24242a] pb-2">
              Transparency & Standards
            </h3>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li>
                <Link to="/listing-policy" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Listing & Verification Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-[#a1a1aa] hover:text-gold-400 transition-colors">
                  Concierge Support & Feedback
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Support */}
          <div>
            <h3 className="font-serif text-white font-bold text-sm uppercase tracking-wider mb-4 border-b border-[#24242a] pb-2">
              Merchant Concierge
            </h3>
            <p className="text-xs text-[#8e8e93] mb-3.5 font-light">
              Need assistance with your directory listing or verified profile?
            </p>
            <div className="space-y-2.5 text-xs sm:text-sm">
              <a
                href="tel:7000845940"
                className="flex items-center space-x-2.5 text-[#d4d4d8] hover:text-gold-400 transition-colors"
              >
                <Phone className="w-4 h-4 text-gold-500" />
                <span>+91 7000845940</span>
              </a>
              <a
                href="https://wa.me/917000845940"
                target="_blank"
                rel="noreferrer"
                className="flex items-center space-x-2.5 text-gold-400 hover:text-gold-300 transition-colors"
              >
                <MessageSquare className="w-4 h-4 text-gold-500" />
                <span>WhatsApp: 7000845940</span>
              </a>
              <a
                href="mailto:contact@vidishacity.in"
                className="flex items-center space-x-2.5 text-[#d4d4d8] hover:text-gold-400 transition-colors"
              >
                <Mail className="w-4 h-4 text-gold-500" />
                <span>contact@vidishacity.in</span>
              </a>
            </div>
          </div>
        </div>

        {/* Mandatory Transparency & Placement Disclosure Notice */}
        <div className="border-t border-[#1c1c22] pt-6 pb-6 text-xs text-[#71717a] leading-relaxed bg-[#111115] rounded-2xl p-4 sm:p-5 border border-[#222228] font-light">
          <p className="font-semibold text-gold-400 mb-1">
            Directory Placement & Commercial Disclosure:
          </p>
          <p>
            Vidisha City is an informational business directory and advertising platform. Featured placement, sponsored badges, and Priority Selection slots represent commercial directory advertising positions procured by business owners and do not constitute an independent editorial ranking or endorsement. Users are advised to exercise their own discretion when transacting with businesses.
          </p>
        </div>

        {/* Bottom copyright */}
        <div className="mt-8 text-center text-xs text-[#71717a] space-y-1">
          <p>© {new Date().getFullYear()} Vidisha City. All rights reserved.</p>
          <p className="text-gold-500/80 font-medium">Crafted with precision for Vidisha, Madhya Pradesh.</p>
        </div>
      </div>
    </footer>
  );
};
