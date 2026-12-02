
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import Layout from './components/Layout'
import { useNavRole } from './components/useNavRole'
import { AccessibilityPreferencesProvider } from './components/AccessibilityPreferences'
import Home from './pages/Home'
import Landing from './pages/Landing'
import { Skeleton } from './components/Feedback'
import NotFound from './pages/NotFound'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import AddressLogbook from './pages/users/AddressLogbook'
import ChangePassword from './pages/users/ChangePassword'
import UserAccounts from './pages/users/UserAccount'
import Settings from './pages/Settings'
import Accessibility from './pages/Accessibility'
import Privacy from './pages/Privacy'
import PlatformAdminLayout from './pages/admin/PlatformAdminLayout'

// Admin imports
import Admin from './pages/admin/admin'
import AdminOrders from './pages/admin/Orders'
import Products from './pages/admin/products'
import Employee from './pages/admin/EmployeeManagement/Employee'
import AddEmployee from './pages/admin/EmployeeManagement/AddEmployee'
import EditEmployee from './pages/admin/EmployeeManagement/EditEmployee'

// Employee imports
import EmployeeHome from './pages/employees/Employee'
import Orders from './pages/employees/Orders'

// Customer imports
import OrderTracking from './pages/customer/OrderTracking'
import Catalog from './pages/customer/Catalog'
import Cart from './pages/customer/Cart'
import Checkout from './pages/customer/Checkout'
import DriverDashboard from './pages/driver/DriverDashboard'
import ForgotPassword from './pages/auth/ForgotPassword'
import ResetPassword from './pages/auth/ResetPassword'
import GetStarted from './pages/auth/GetStarted'

function EmployeeDashboardRoute() {
  const { role, department } = useNavRole()

  if (role === 'checking') {
    return <p>Loading dashboard...</p>
  }

  if (role === 'employee' && department === 'Delivery') {
    return <Navigate to="/driver" replace />
  }

  return <EmployeeHome />
}

function DriverDashboardRoute({ children }: { children?: ReactNode }) {
  const { role, department } = useNavRole()

  if (role === 'checking') {
    return <p>Loading dashboard...</p>
  }

  if (role === 'employee' && department === 'Delivery') {
    return children ?? <DriverDashboard />
  }

  const redirectPath =
    role === 'guest'
      ? '/login'
      : role === 'employee'
        ? '/employee'
        : '/'

  return <Navigate to={redirectPath} replace />
}

// Visitors get the landing page at /. Signed-in people get the station browser,
// which everyone can also open at /stations.
function HomeRoute() {
  const { role } = useNavRole()

  if (role === 'checking') {
    return <main className="page"><Skeleton label="Loading…" rows={3} /></main>
  }

  return role === 'guest' ? <Landing /> : <Home />
}

// The shop is for customers and for guests, who can fill a cart and are asked to
// log in at checkout. Staff and admins are sent to their own dashboards.
function ShopperRoute({ children }: { children: ReactNode }) {
  const { role, department } = useNavRole()

  if (role === 'checking') {
    return <main className="page"><Skeleton label="Checking your account…" rows={2} /></main>
  }

  if (role === 'guest' || role === 'customer') {
    return <>{children}</>
  }

  const redirectPath =
    role === 'admin'
      ? '/admin'
      : role === 'employee'
        ? department === 'Delivery'
          ? '/driver'
          : '/employee'
        : '/'

  return <Navigate to={redirectPath} replace />
}

export default function App() {
  return (
    <AccessibilityPreferencesProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route element={<Layout />}>
            {/* Home and authentication */}
            <Route index element={<HomeRoute />} />
            <Route path="stations" element={<Home />} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="get-started" element={<GetStarted />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
            <Route path="reset-password" element={<ResetPassword />} />

            {/* User account */}
            <Route path="account" element={<UserAccounts />} />
            <Route path="account/address-logbook" element={<AddressLogbook />} />
            <Route path="account/change-password" element={<ChangePassword />} />

            <Route path="settings" element={<Settings />} />
            <Route path="accessibility" element={<Accessibility />} />
            <Route path="privacy" element={<Privacy />} />

            {/* Customer routes */}
            <Route path="customerHome" element={<Navigate to="/" replace />} />
            <Route path="catalog" element={<ShopperRoute><Catalog /></ShopperRoute>} />
            <Route path="cart" element={<ShopperRoute><Cart /></ShopperRoute>} />
            <Route path="checkout" element={<ShopperRoute><Checkout /></ShopperRoute>} />
            <Route path="orders" element={<ShopperRoute><OrderTracking key="list" /></ShopperRoute>} />
            <Route path="orders/:orderId/track" element={<ShopperRoute><OrderTracking key="detail" /></ShopperRoute>} />

            {/* Employee routes */}
            <Route path="employee" element={<EmployeeDashboardRoute />} />
            <Route path="employee/orders" element={<Orders />} />
            <Route path="driver" element={<DriverDashboardRoute />} />
            <Route
              path="driver/profile"
              element={
                <DriverDashboardRoute>
                  <Navigate to="/account" replace />
                </DriverDashboardRoute>
              }
            />

            {/* Platform Admin routes */}
            <Route path="admin" element={<PlatformAdminLayout />}>
              <Route index element={<Admin />} />
              <Route path="orders" element={<AdminOrders />} />

              {/* Legacy management routes — retained during migration */}
              <Route path="products" element={<Products />} />
              <Route path="employees" element={<Employee />} />
              <Route path="employees/add" element={<AddEmployee />} />
              <Route path="employees/edit" element={<EditEmployee />} />
            </Route>

            {/* Redirect older paths */}
            <Route
              path="products"
              element={<Navigate to="/catalog" replace />}
            />
            <Route
              path="customer"
              element={<Navigate to="/" replace />}
            />
            <Route
              path="rider"
              element={<Navigate to="/employee" replace />}
            />

            {/* Page not found */}
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AccessibilityPreferencesProvider>
  )
}
