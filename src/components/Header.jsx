import { images } from "../assets/images.js";
import { Link } from "react-router-dom";
import "../assets/styles/Header.css";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  clearAuthStorage,
  clearBookingStorage,
  getStoredRole,
  getStoredUsername,
} from "../utils/authStorage.js";
import { FaGear } from "react-icons/fa6";

function Header() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const [username, setUsername] = useState(getStoredUsername);
  const [userRole, setUserRole] = useState(getStoredRole);

  useEffect(() => {
    const handleStorageChange = () => {
      setUsername(getStoredUsername());
      setUserRole(getStoredRole());
    };

    window.addEventListener("storage", handleStorageChange);

    const interval = setInterval(() => {
      const currentName = getStoredUsername();
      if (currentName !== username) {
        setUsername(currentName);
      }
      const currentRole = getStoredRole();
      if (currentRole !== userRole) {
        setUserRole(currentRole);
      }
    }, 500);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      clearInterval(interval);
    };
  }, [username, userRole]);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleLogout = () => {
    clearAuthStorage();
    clearBookingStorage();
    setUsername("");
    setIsSidebarOpen(false);
    navigate("/");
  };

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const toggleLanguage = () => {
    const nextLang = i18n.language === "ar" ? "en" : "ar";
    i18n.changeLanguage(nextLang);
  };

  const isAr = i18n.language === "ar";
  const canAccessDashboard = userRole === "admin" || userRole === "manager";
  const dashboardPath =
    userRole === "admin"
      ? "/dashboard/index.html"
      : "/dashboard/manager-dashboard.html";

  return (
    <div className="navbar-container" dir={isAr ? "rtl" : "ltr"}>
      <div className="navbar-content">
        <div className="right-section">
          <a href="#main-section" className="logo">
            <img src={images.logo} alt="logo" />
          </a>
          <ul className="links">
            <li>
              <a href="#main-section">{t("nav_home")}</a>
            </li>
            <li>
              <a href="#countries-section">{t("nav_governorates")}</a>
            </li>
            <li>
              <a href="#Hotels-section">{t("nav_hotels")}</a>
            </li>
            <li>
              <a href="#contact-section">{t("nav_contact")}</a>
            </li>
          </ul>
        </div>

        <div
          className="left-section"
          style={{ display: "flex", alignItems: "center", gap: "20px" }}
        >
          <button onClick={toggleLanguage} className="navbar-lang-btn">
            {isAr ? "EN" : "العربية"}
          </button>

          {username ? (
            <div
              className="user-profile-section"
              onClick={toggleSidebar}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                cursor: "pointer",
              }}
            >
              <div
                className="user-info"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "12px",
                  flexDirection: isAr ? "row-reverse" : "row",
                }}
              >
                <div className="user-avatar">
                  <img src={images.profileuser} alt="user" />
                </div>
                <span
                  className="user-name"
                  style={{
                    fontWeight: "bolder",
                    fontSize: "18px",
                    color: "#452805",
                  }}
                >
                  {username}
                </span>
              </div>
            </div>
          ) : (
            <div className="navbar-btns">
              <button className="signup-btn btn">
                <Link to="/إنشاء-حساب">{t("nav_signup")}</Link>
              </button>
              <button className="login-btn btn">
                <Link to="/تسجيل-الدخول">{t("nav_login")}</Link>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* مكون القائمة الجانبية (Sidenav) */}
      <div
        className={`sidenav-overlay ${isSidebarOpen ? "open" : ""}`}
        onClick={toggleSidebar}
        dir={isAr ? "rtl" : "ltr"}
      >
        <div className="sidenav-content" onClick={(e) => e.stopPropagation()}>
          <button className="close-side-btn" onClick={toggleSidebar}>
            <img src={images.goOut} alt="close" />
          </button>

          <div className="sidenav-logo">
            <img src={images.logo} alt="Nuzul Logo" />
          </div>

          <div className="sidenav-profile">
            <div className="sidenav-avatar">
              <img src={images.theuser} alt="user" />
            </div>
            <h3>{username}</h3>
          </div>

          <ul className="sidenav-links">
            <li>
              <Link to="/profile" onClick={toggleSidebar}>
                <div className="icon">
                  <img src={images.theuser} alt="profile" />
                </div>
                <span>
                  {t("side_profile", isAr ? "الملف الشخصي" : "My Profile")}
                </span>
              </Link>
            </li>
            <li>
              <Link to="/حجوزاتي" onClick={toggleSidebar}>
                <div className="icon">
                  <img src={images.myhajez} alt="bookings" />
                </div>
                <span>{t("side_my_bookings")}</span>
              </Link>
            </li>
            <li>
              <Link to="/المحفظة" onClick={toggleSidebar}>
                <div className="icon-palet">
                  <img src={images.mypalet} alt="wallet" />
                </div>
                <span>{t("side_wallet")}</span>
              </Link>
            </li>
            {canAccessDashboard && (
              <li>
                <a
                  href={dashboardPath}
                  className="dashboard-settings-link"
                  onClick={toggleSidebar}
                >
                  <div className="icon dashboard-settings-icon">
                    <FaGear aria-hidden="true" />
                  </div>
                  <span>{isAr ? "إعدادات الإدارة" : "Dashboard settings"}</span>
                </a>
              </li>
            )}
            <li className="logout-item" onClick={handleLogout}>
              <button>
                <div className="logout-icon">
                  <img src={images.outdoor} alt="logout" />
                </div>
                <span>{t("side_logout")}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default Header;
