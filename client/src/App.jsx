import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import { ProtectedRoute } from './components/common/ProtectedRoute.jsx';
import { PublicLayout } from './layouts/PublicLayout.jsx';
import { DashboardLayout } from './layouts/DashboardLayout.jsx';

import { LandingPage } from './pages/public/LandingPage.jsx';
import { AboutPage } from './pages/public/AboutPage.jsx';
import { HowItWorksPage } from './pages/public/HowItWorksPage.jsx';
import { LoginPage } from './pages/public/LoginPage.jsx';
import { RegisterPage } from './pages/public/RegisterPage.jsx';
import { ContactSupportPage } from './pages/public/ContactSupportPage.jsx';

import { CustomerDashboard } from './pages/customer/CustomerDashboard.jsx';
import { NewBookingPage } from './pages/customer/NewBookingPage.jsx';
import { TripTrackingPage } from './pages/customer/TripTrackingPage.jsx';
import { TripHistoryPage } from './pages/customer/TripHistoryPage.jsx';
import { ProfilePage } from './pages/customer/ProfilePage.jsx';
import { EmergencySupportPage } from './pages/customer/EmergencySupportPage.jsx';

import { CaptainDashboard } from './pages/captain/CaptainDashboard.jsx';
import { CaptainOnboardingPage } from './pages/captain/CaptainOnboardingPage.jsx';
import { CaptainAvailabilityPage } from './pages/captain/CaptainAvailabilityPage.jsx';
import { CaptainAssignmentsPage } from './pages/captain/CaptainAssignmentsPage.jsx';
import { CaptainActiveTripPage } from './pages/captain/CaptainActiveTripPage.jsx';
import { CaptainEarningsPage } from './pages/captain/CaptainEarningsPage.jsx';

import {
  AdminDashboard,
  AdminUsersPage,
  AdminCaptainsPage,
  AdminParkingPage,
  AdminBookingsPage,
  AdminActiveTripsPage,
  AdminPaymentsPage,
  AdminSafetyPage,
  AdminAnalyticsPage,
  AdminSettingsPage,
} from './pages/admin/AdminPages.jsx';

import {
  PartnerDashboard,
  PartnerLocationsPage,
  PartnerMeetingPointsPage,
  PartnerCoordinationPage,
  PartnerReportsPage,
} from './pages/partner/PartnerPages.jsx';

export default function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Routes */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/how-it-works" element={<HowItWorksPage />} />
                  <Route path="/contact" element={<ContactSupportPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                </Route>

                {/* Customer Routes */}
                <Route
                  path="/customer"
                  element={
                    <ProtectedRoute allowedRoles={['CUSTOMER', 'ADMIN']}>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<CustomerDashboard />} />
                  <Route path="book" element={<NewBookingPage />} />
                  <Route path="trips/:id" element={<TripTrackingPage />} />
                  <Route path="history" element={<TripHistoryPage />} />
                  <Route path="support" element={<EmergencySupportPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                </Route>

                {/* Captain Routes */}
                <Route
                  path="/captain"
                  element={
                    <ProtectedRoute allowedRoles={['CAPTAIN']}>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<CaptainDashboard />} />
                  <Route path="onboarding" element={<CaptainOnboardingPage />} />
                  <Route path="availability" element={<CaptainAvailabilityPage />} />
                  <Route path="assignments" element={<CaptainAssignmentsPage />} />
                  <Route path="trips/:tripId" element={<CaptainActiveTripPage />} />
                  <Route path="earnings" element={<CaptainEarningsPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                </Route>

                {/* Admin Routes */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute allowedRoles={['ADMIN']}>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<AdminDashboard />} />
                  <Route path="users" element={<AdminUsersPage />} />
                  <Route path="captains" element={<AdminCaptainsPage />} />
                  <Route path="parking" element={<AdminParkingPage />} />
                  <Route path="bookings" element={<AdminBookingsPage />} />
                  <Route path="active-trips" element={<AdminActiveTripsPage />} />
                  <Route path="payments" element={<AdminPaymentsPage />} />
                  <Route path="safety" element={<AdminSafetyPage />} />
                  <Route path="analytics" element={<AdminAnalyticsPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                </Route>

                {/* Parking Partner Routes */}
                <Route
                  path="/partner"
                  element={
                    <ProtectedRoute allowedRoles={['PARKING_PARTNER', 'ADMIN']}>
                      <DashboardLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route index element={<PartnerDashboard />} />
                  <Route path="locations" element={<PartnerLocationsPage />} />
                  <Route path="meeting-points" element={<PartnerMeetingPointsPage />} />
                  <Route path="coordination" element={<PartnerCoordinationPage />} />
                  <Route path="reports" element={<PartnerReportsPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}
