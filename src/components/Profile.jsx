import { useState, useEffect } from "react";
import api from "../api.js";
import { useTranslation } from "react-i18next";
import "../assets/styles/Profile.css";

function Profile() {
  const { t, i18n } = useTranslation();
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ text: "", type: "" });

  const isAr = i18n.language === "ar";

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) {
          console.warn("لا يوجد توكن مخزن، يرجى تسجيل الدخول أولاً");
          setLoading(false);
          return;
        }

        // إرسال الطلب مع التوكن صراحة لضمان عدم حدوث خطأ 401
        const response = await api.get("/profile", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        setUserData(response.data.data.user);
      } catch (error) {
        console.error("Error fetching profile:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  if (loading) {
    return (
      <div className="profile-loading" dir={isAr ? "rtl" : "ltr"}>
        {t("profile.loading") || "جاري التحميل..."}
      </div>
    );
  }

  return (
    <div className="profile-container" dir={isAr ? "rtl" : "ltr"}>
      <h2>{t("profile.title") || "الملف الشخصي"}</h2>

      {userData ? (
        <div className="profile-info-card">
          <div className="info-group">
            <span className="info-label">الاسم الكامل:</span>
            <span className="info-value">{userData.full_name}</span>
          </div>
          <div className="info-group">
            <span className="info-label">البريد الإلكتروني:</span>
            <span className="info-value">{userData.email}</span>
          </div>
          <div className="info-group">
            <span className="info-label">رقم الهاتف:</span>
            <span className="info-value">{userData.phone}</span>
          </div>
        </div>
      ) : (
        <p>يرجى تسجيل الدخول لعرض بيانات الملف الشخصي.</p>
      )}
    </div>
  );
}

export default Profile;
