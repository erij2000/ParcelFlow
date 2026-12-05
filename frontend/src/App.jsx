import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import AppLayout from './layouts/AppLayout';
import PublicLayout from './layouts/PublicLayout';

// Pages are loaded on demand to keep the first download small.
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const OrdersPage = lazy(() => import('./pages/OrdersPage'));
const CreateOrderPage = lazy(() => import('./pages/CreateOrderPage'));
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage'));
const DriverConsolePage = lazy(() => import('./pages/DriverConsolePage'));
const TrackParcelPage = lazy(() => import('./pages/TrackParcelPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/new" element={<CreateOrderPage />} />
        <Route path="orders/:id" element={<OrderDetailPage />} />
        <Route path="driver" element={<DriverConsolePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route element={<PublicLayout />}>
        <Route path="track" element={<TrackParcelPage />} />
        <Route path="track/:ref" element={<TrackParcelPage />} />
      </Route>
    </Routes>
  );
}
