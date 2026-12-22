import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { RootLayout } from './layouts/RootLayout';
import { HomePage } from './pages/HomePage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CategoryDetailPage } from './pages/CategoryDetailPage';
import { BusinessDetailPage } from './pages/BusinessDetailPage';
import { SearchPage } from './pages/SearchPage';
import { OffersPage } from './pages/OffersPage';
import { PricingPage } from './pages/PricingPage';
import { ListBusinessPage } from './pages/ListBusinessPage';
import { ListingPolicyPage } from './pages/ListingPolicyPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { TermsPage } from './pages/TermsPage';
import { ContactPage } from './pages/ContactPage';
import { AdvertisePage } from './pages/AdvertisePage';
import { OwnerDashboardPage } from './pages/OwnerDashboardPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SEOCategoryPage } from './pages/SEOCategoryPage';
import { LocalitiesPage } from './pages/LocalitiesPage';
import { LocalityDetailPage } from './pages/LocalityDetailPage';
import { ScrollToTop } from './components/common/ScrollToTop';

// Admin Pages
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminLayout, MainAdminRoute } from './pages/admin/AdminLayout';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminBusinessesPage } from './pages/admin/AdminBusinessesPage';
import { AdminLocalitiesPage } from './pages/admin/AdminLocalitiesPage';
import { AdminSEOPage } from './pages/admin/AdminSEOPage';
import { AdminApplicationsPage } from './pages/admin/AdminApplicationsPage';
import { AdminTop10SlotsPage } from './pages/admin/AdminTop10SlotsPage';
import { AdminPaymentsPage } from './pages/admin/AdminPaymentsPage';
import { AdminOffersPage } from './pages/admin/AdminOffersPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';
import { AdminBannersPage } from './pages/admin/AdminBannersPage';
import { AdminDatabasePage } from './pages/admin/AdminDatabasePage';
import { AdminStaffPage } from './pages/admin/AdminStaffPage';
import { AdminStaffDashboardPage } from './pages/admin/AdminStaffDashboardPage';
import { useAuth } from './context/AuthContext';

const AdminDashboardSwitch: React.FC = () => {
  const { isMainAdmin } = useAuth();
  return isMainAdmin ? <AdminDashboardPage /> : <AdminStaffDashboardPage mode="status" />;
};

export const App: React.FC = () => {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ScrollToTop />
      <Routes>
        {/* Public Directory Routes */}
        <Route path="/" element={<RootLayout />}>
          <Route index element={<HomePage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="category/:slug" element={<CategoryDetailPage />} />
          <Route path="localities" element={<LocalitiesPage />} />
          <Route path="locality/:slug" element={<LocalityDetailPage />} />
          {/* SEO High-Intent Targeted Category Landing Routes */}
          <Route path="shops-in-vidisha" element={<SEOCategoryPage categoryKey="shops" />} />
          <Route path="mobile-shops-in-vidisha" element={<SEOCategoryPage categoryKey="mobiles" />} />
          <Route path="grocery-shops-in-vidisha" element={<SEOCategoryPage categoryKey="grocery" />} />
          <Route path="medical-stores-in-vidisha" element={<SEOCategoryPage categoryKey="medicalStores" />} />
          <Route path="clothing-shops-in-vidisha" element={<SEOCategoryPage categoryKey="clothing" />} />
          <Route path="electronics-shops-in-vidisha" element={<SEOCategoryPage categoryKey="electronics" />} />
          <Route path="furniture-shops-in-vidisha" element={<SEOCategoryPage categoryKey="furniture" />} />
          <Route path="restaurants-in-vidisha" element={<SEOCategoryPage categoryKey="restaurants" />} />
          <Route path="cafes-in-vidisha" element={<SEOCategoryPage categoryKey="cafes" />} />
          <Route path="hotels-in-vidisha" element={<SEOCategoryPage categoryKey="hotels" />} />
          <Route path="doctors-in-vidisha" element={<SEOCategoryPage categoryKey="doctors" />} />
          <Route path="hospitals-in-vidisha" element={<SEOCategoryPage categoryKey="hospitals" />} />
          <Route path="coaching-in-vidisha" element={<SEOCategoryPage categoryKey="coaching" />} />
          <Route path="gyms-in-vidisha" element={<SEOCategoryPage categoryKey="gyms" />} />
          <Route path="pet-shops-in-vidisha" element={<SEOCategoryPage categoryKey="petShops" />} />
          <Route path="real-estate-in-vidisha" element={<SEOCategoryPage categoryKey="realEstate" />} />
          <Route path="lawyers-in-vidisha" element={<SEOCategoryPage categoryKey="lawyers" />} />
          <Route path="repair-services-in-vidisha" element={<SEOCategoryPage categoryKey="repairServices" />} />
          <Route path="business/:slug" element={<BusinessDetailPage />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="offers" element={<OffersPage />} />
          <Route path="pricing" element={<PricingPage />} />
          <Route path="advertise" element={<AdvertisePage />} />
          <Route path="owner-dashboard" element={<OwnerDashboardPage />} />
          <Route path="dashboard" element={<OwnerDashboardPage />} />
          <Route path="list-your-business" element={<ListBusinessPage />} />
          <Route path="listing-policy" element={<ListingPolicyPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="terms" element={<TermsPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Admin Login Route */}
        <Route path="/admin" element={<AdminLoginPage />} />

        {/* Protected Admin Console Routes */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route path="dashboard" element={<AdminDashboardSwitch />} />
          {/* Staff Admin simplified routes */}
          <Route path="staff-add" element={<AdminStaffDashboardPage mode="add" />} />
          <Route path="my-listings" element={<AdminStaffDashboardPage mode="listings" />} />
          {/* Main Admin (Owner) strictly restricted routes */}
          <Route path="categories" element={<MainAdminRoute><AdminCategoriesPage /></MainAdminRoute>} />
          <Route path="businesses" element={<MainAdminRoute><AdminBusinessesPage /></MainAdminRoute>} />
          <Route path="localities" element={<MainAdminRoute><AdminLocalitiesPage /></MainAdminRoute>} />
          <Route path="seo" element={<MainAdminRoute><AdminSEOPage /></MainAdminRoute>} />
          <Route path="applications" element={<MainAdminRoute><AdminApplicationsPage /></MainAdminRoute>} />
          <Route path="slots" element={<MainAdminRoute><AdminTop10SlotsPage /></MainAdminRoute>} />
          <Route path="payments" element={<MainAdminRoute><AdminPaymentsPage /></MainAdminRoute>} />
          <Route path="banners" element={<MainAdminRoute><AdminBannersPage /></MainAdminRoute>} />
          <Route path="offers" element={<MainAdminRoute><AdminOffersPage /></MainAdminRoute>} />
          <Route path="staff" element={<MainAdminRoute><AdminStaffPage /></MainAdminRoute>} />
          <Route path="database" element={<MainAdminRoute><AdminDatabasePage /></MainAdminRoute>} />
          <Route path="reports" element={<MainAdminRoute><AdminReportsPage /></MainAdminRoute>} />
          <Route path="audit" element={<MainAdminRoute><AdminAuditLogsPage /></MainAdminRoute>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default App;
