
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

            {/* User account */}
            <Route path="account" element={<UserAccounts />} />
            <Route path="account/address-logbook" element={<AddressLogbook />} />
            <Route path="account/change-password" element={<ChangePassword />} />

            <Route path="settings" element={<Settings />} />
            <Route path="accessibility" element={<Accessibility />} />

            {/* Customer routes */}
            <Route path="customerHome" element={<Navigate to="/" replace />} />
            <Route path="catalog" element={<Catalog />} />
            <Route path="cart" element={<Cart />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="orders" element={<OrderTracking key="list" />} />
            <Route path="orders/:orderId/track" element={<OrderTracking key="detail" />} />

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

            {/* Admin routes */}
            <Route path="admin" element={<Admin />} />
            <Route path="admin/orders" element={<AdminOrders />} />
            <Route path="admin/products" element={<Products />} />
            <Route path="admin/employees" element={<Employee />} />
            <Route path="admin/employees/add" element={<AddEmployee />} />
            <Route path="admin/employees/edit" element={<EditEmployee />} />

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
