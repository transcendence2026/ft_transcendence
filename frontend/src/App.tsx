import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import ComponentPlayground from "./pages/ComponentPlayground";
import Profile from "./pages/Profile";
import Chat from "./pages/Chat";
import Notifications from "./pages/Notifications";
import Discover from "./pages/Discover";
import RestaurantDetail from "./pages/RestaurantDetail";
import { TermsOfService } from "./pages/TermsOfService";
import { PrivacyPolicy } from "./pages/PrivacyPolicy";
import Status from "./pages/Status";
import { Footer } from "./components/Footer";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { WebSocketProvider } from "../context/WebSocketContext";
import { NotificationProvider } from "../context/NotificationContext";

// Componente para proteger rutas privadas (Dashboard)
function PrivateRoute({ children }: { children: React.ReactElement }) {
  const { token, loading } = useAuth();
  if (loading) {
    return <main className="flex min-h-screen items-center justify-center bg-gray-950 text-sm text-gray-400">Loading session...</main>;
  }
  return token ? children : <Navigate to="/login" replace />;
}

// Componente para evitar que un usuario ya logueado vuelva a ver Login o Register
function PublicOnlyRoute({ children }: { children: React.ReactElement }) {
  const { token, loading } = useAuth();
  if (loading) {
    return <main className="flex min-h-screen items-center justify-center bg-gray-950 text-sm text-gray-400">Loading session...</main>;
  }
  return token ? <Navigate to="/dashboard" replace /> : children;
}

export default function App() {
  return (
    <AuthProvider>
      <WebSocketProvider>
        <NotificationProvider>
          <BrowserRouter>
            <div className="min-h-screen flex flex-col bg-gray-950 text-white">
              <main className="flex-1">
                <Routes>
                  {/* Guest-only routes */}
                  <Route
                    path="/login"
                    element={
                      <PublicOnlyRoute>
                        <Login />
                      </PublicOnlyRoute>
                    }
                  />
                  <Route
                    path="/register"
                    element={
                      <PublicOnlyRoute>
                        <Register />
                      </PublicOnlyRoute>
                    }
                  />

                  {/* Protected routes for logged-in users */}
                  <Route
                    path="/dashboard"
                    element={
                      <PrivateRoute>
                        <Dashboard />
                      </PrivateRoute>
                    }
                  />
                  <Route
                    path="/profile"
                    element={
                      <PrivateRoute>
                        <Profile />
                      </PrivateRoute>
                    }
                  />
                  <Route
                    path="/profile/:id"
                    element={
                      <PrivateRoute>
                        <Profile />
                      </PrivateRoute>
                    }
                  />
                  <Route
                    path="/chat"
                    element={
                      <PrivateRoute>
                        <Chat />
                      </PrivateRoute>
                    }
                  />
                  <Route
                    path="/notifications"
                    element={
                      <PrivateRoute>
                        <Notifications />
                      </PrivateRoute>
                    }
                  />

                  {/* Public institutional pages */}
                  <Route path="/terms" element={<TermsOfService />} />
                  <Route path="/privacy" element={<PrivacyPolicy />} />
                  <Route path="/status" element={<Status />} />
                  <Route path="/discover" element={<PrivateRoute><Discover /></PrivateRoute>} />
                  <Route path="/restaurants/:id" element={<PrivateRoute><RestaurantDetail /></PrivateRoute>} />

                  {/* Team component playground */}
                  <Route path="/components" element={<ComponentPlayground />} />

                  {/* Any other URL redirects to the dashboard */}
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </main>

              {/* Footer accessible across all views */}
              <Footer />
            </div>
          </BrowserRouter>
        </NotificationProvider>
      </WebSocketProvider>
    </AuthProvider>
  );
}