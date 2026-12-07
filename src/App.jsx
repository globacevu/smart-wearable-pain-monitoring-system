
import { useCallback, useState } from "react";

import {
  LayoutDashboard,
  UserPlus,
  Activity,
  Users,
  ShieldCheck,
  Menu,
  X,
  HeartPulse,
  Bell,
  ChevronDown,
  LogOut,
  Stethoscope,
} from "lucide-react";

// EXISTING PAGES
import PatientRegistration from "./pages/PatientRegistration";
import LiveMonitoring from "./pages/LiveMonitoring";
import Patients from "./pages/Patients";
import AdminDashboard from "./pages/AdminDashboard";
import AdminLogin from "./pages/AdminLogin";
import StaffLogin from "./pages/StaffLogin";

// SHARED DOCTOR AND CAREGIVER DASHBOARD
import SharedDashboard from "./pages/SharedDashboard";

// MAIN CSS
import "./App.css";

function App() {
  const [activePage, setActivePage] = useState("Overview");

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [isAdminAuthenticated, setIsAdminAuthenticated] =
    useState(false);

  // CHECK EXISTING STAFF LOGIN
  const [staffUser, setStaffUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("user");
      const savedToken = localStorage.getItem("token");

      return savedUser && savedToken
        ? JSON.parse(savedUser)
        : null;
    } catch {
      return null;
    }
  });

  // MAIN NAVIGATION
  const navigation = [
    { name: "Overview", icon: LayoutDashboard },
    { name: "Register Patient", icon: UserPlus },
    { name: "Live Monitoring", icon: Activity },
    { name: "Patients", icon: Users },
    { name: "Admin Dashboard", icon: ShieldCheck },
    { name: "Staff Login", icon: Stethoscope },

    ...(staffUser
      ? [{ name: "Shared Dashboard", icon: LayoutDashboard }]
      : []),
  ];

  // NAVIGATION
  const handleNavigation = (page) => {
    setActivePage(page);
  };

  // ADMIN LOGIN
  const handleAdminLogin = () => {
    setIsAdminAuthenticated(true);
  };

  // ADMIN LOGOUT
  const handleAdminLogout = () => {
    setIsAdminAuthenticated(false);

    localStorage.removeItem("adminToken");
    localStorage.removeItem("adminUser");

    setActivePage("Overview");
  };

  const handleAdminSessionExpired = useCallback(() => {
    setIsAdminAuthenticated(false);
  }, []);

  // DOCTOR / CAREGIVER LOGIN
  const handleStaffLogin = (user) => {
    setStaffUser(user);
    setActivePage("Shared Dashboard");
  };

  // DOCTOR / CAREGIVER LOGOUT
  const handleStaffLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setStaffUser(null);
    setActivePage("Overview");
  };

  // DISPLAY SELECTED PAGE
  const renderPage = () => {
    switch (activePage) {

      case "Overview":
        return (
          <div className="welcome-panel">
            <div className="welcome-content">

              <span className="welcome-label">
                SMART WEARABLE PAIN LEVEL MONITORING SYSTEM
              </span>

              <h1>
                Welcome to the Pain level Monitoring Dashboard
              </h1>

              <p>
                Monitor patients, observe pain levels, manage
                wearable devices, and receive alerts from one
                central dashboard.
              </p>

              <button
                className="primary-button"
                onClick={() =>
                  setActivePage("Live Monitoring")
                }
              >
                <Activity size={18} />
                Open Live Monitoring
              </button>

            </div>

            <div className="welcome-icon">
              <HeartPulse size={100} />
            </div>
          </div>
        );

      case "Register Patient":
        return <PatientRegistration />;

      case "Live Monitoring":
        return <LiveMonitoring />;

      case "Patients":
        if (!isAdminAuthenticated) {
          return <AdminLogin onLogin={handleAdminLogin} />;
        }

        return (
          <Patients
            onSessionExpired={handleAdminSessionExpired}
          />
        );

      case "Admin Dashboard":

        if (!isAdminAuthenticated) {
          return (
            <AdminLogin onLogin={handleAdminLogin} />
          );
        }

        return (
          <AdminDashboard onLogout={handleAdminLogout} />
        );

      case "Staff Login":
        return (
          <StaffLogin onLogin={handleStaffLogin} />
        );

      case "Shared Dashboard":

        if (!staffUser) {
          return (
            <StaffLogin onLogin={handleStaffLogin} />
          );
        }

        return (
          <SharedDashboard
            onLogout={handleStaffLogout}
          />
        );

      default:
        return <h2>Page not found</h2>;
    }
  };

  // USER PROFILE INFORMATION
  const displayName =
    staffUser?.full_name ||
    staffUser?.fullName ||
    staffUser?.username ||
    (isAdminAuthenticated ? "Administrator" : "Welcome");

  const displayRole =
    staffUser?.role ||
    (isAdminAuthenticated ? "Administrator" : "System User");

  // SHOW SHARED DASHBOARD WITHOUT THE MAIN APP SIDEBAR
  // SharedDashboard already contains its own sidebar and header.
  if (activePage === "Shared Dashboard" && staffUser) {
    return (
      <SharedDashboard
        onLogout={handleStaffLogout}
      />
    );
  }

  return (
    <div className="app-container">

      {/* MAIN APPLICATION SIDEBAR */}
      <aside
        className={`sidebar ${
          sidebarCollapsed ? "collapsed" : ""
        }`}
      >

        <div className="sidebar-header">

          <div className="logo">

            <div className="logo-icon">
              <HeartPulse size={25} />
            </div>

            {!sidebarCollapsed && (
              <div className="logo-text">
                <h2>SmartPain</h2>
                <span>Monitoring System</span>
              </div>
            )}

          </div>

          <button
            className="sidebar-toggle"
            onClick={() =>
              setSidebarCollapsed(!sidebarCollapsed)
            }
            title="Toggle sidebar"
          >
            {sidebarCollapsed ? (
              <Menu size={20} />
            ) : (
              <X size={20} />
            )}
          </button>

        </div>

        <div className="sidebar-section">

          {!sidebarCollapsed && (
            <p className="sidebar-section-title">
              MAIN MENU
            </p>
          )}

          <nav className="sidebar-navigation">

            {navigation.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.name}
                  className={`nav-item ${
                    activePage === item.name ? "active" : ""
                  }`}
                  onClick={() =>
                    handleNavigation(item.name)
                  }
                  title={
                    sidebarCollapsed ? item.name : ""
                  }
                >
                  <Icon size={20} />

                  {!sidebarCollapsed && (
                    <span>{item.name}</span>
                  )}

                </button>
              );
            })}

          </nav>

        </div>

        {!sidebarCollapsed && (
          <div className="sidebar-footer">

            <div className="sidebar-footer-icon">
              <HeartPulse size={20} />
            </div>

            <div>
              <strong>Patient Care</strong>
              <span>Smart monitoring</span>
            </div>

          </div>
        )}

      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">

        {/* TOP HEADER */}
        <header className="top-header">

          <div className="header-left">
            <div>
              <h2>{activePage}</h2>

              <p>
                Smart Wearable Pain Level Monitoring System
              </p>
            </div>
          </div>

          <div className="header-right">

            <button
              className="notification-button"
              title="Notifications"
            >
              <Bell size={20} />
              <span className="notification-dot"></span>
            </button>

            {/* ADMIN LOGOUT */}
            {activePage === "Admin Dashboard" &&
              isAdminAuthenticated && (
                <button
                  className="admin-header-logout"
                  onClick={handleAdminLogout}
                >
                  <LogOut size={17} />
                  <span>Logout</span>
                </button>
              )}

            {/* STAFF LOGOUT */}
            {staffUser && (
              <button
                className="admin-header-logout"
                onClick={handleStaffLogout}
              >
                <LogOut size={17} />
                <span>Logout</span>
              </button>
            )}

            {/* USER PROFILE */}
            <div className="profile-section">

              <div className="profile-avatar">
                {displayName.charAt(0).toUpperCase()}
              </div>

              <div className="profile-info">
                <strong>{displayName}</strong>
                <span>{displayRole}</span>
              </div>

              <ChevronDown size={16} />

            </div>

          </div>

        </header>

        {/* PAGE CONTENT */}
        <section className="page-content">
          {renderPage()}
        </section>

      </main>

    </div>
  );
}

export default App;
