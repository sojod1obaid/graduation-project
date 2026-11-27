import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { images } from "../assets/images.js";
import api from "../api.js";
import { normalizeUserRole } from "../utils/authStorage.js";
import "../assets/styles/Login.css";

function Login() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const isFormValid =
    formData.email.trim() !== "" && formData.password.length >= 6;

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setIsSuccess(false);

    try {
      const response = await api.post("/login", formData);

      const resData = response.data.data || response.data;
      const userFullName = resData.user?.full_name || resData.full_name || "";
      const token = resData.token || resData.access_token;
      const user = resData.user || resData;
      const userRole = normalizeUserRole(
        user.role || user.roles || user.user_role || user.type,
      );

      if (!token) {
        throw new Error("لم يتم استلام رمز الدخول من الخادم");
      }

      // حفظ البيانات بـ LocalStorage بالمفاتيح المعتمدة
      localStorage.setItem("token", token);
      localStorage.setItem("username", userFullName);
      localStorage.setItem("userRole", userRole);
      localStorage.setItem(
        "currentOwnerId",
        String(user.id || user.owner_id || user.user_id || ""),
      );

      setIsSuccess(true);
      setMessage("تم تسجيل الدخول بنجاح!");

      setTimeout(() => {
        navigate("/");
        window.location.reload();
      }, 1500);
    } catch (error) {
      console.error("خطأ أثناء تسجيل الدخول:", error);
      setMessage(
        "فشل تسجيل الدخول: " +
          (error.response?.data?.message?.ar ||
            error.response?.data?.message ||
            "يرجى التأكد من البيانات"),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="form-section">
          <div className="logo-wrapper">
            <Link to="/">
              <img
                src={images.logo}
                alt="Nuzul Logo"
                className="login-form-logo"
              />
            </Link>
          </div>
          <h2>تسجيل الدخول</h2>
          <p className="description">
            قم بتسجيل دخولك إلى موقعنا للتعرف على الفنادق المتواجدة ضمن
            المحافظات السورية
          </p>

          <form onSubmit={handleLogin}>
            <label>ادخل البريد الإلكتروني</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
            />

            <label>ادخل كلمة المرور</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
            />

            {message && (
              <p className={`msg ${isSuccess ? "success" : "error"}`}>
                {message}
              </p>
            )}

            <button
              type="submit"
              className="login-submit-btn"
              disabled={!isFormValid || loading}
            >
              {loading ? "جاري التحميل..." : "تسجيل الدخول"}
            </button>
          </form>
        </div>

        <div className="images-grid">
          <div className="grid-column">
            <div className="img-box">
              <img src={images.hotel2} alt="hotel1" />
            </div>
            <div className="img-box">
              <img src={images.hotel4} alt="hotel2" />
            </div>
          </div>
          <div className="grid-column">
            <div className="img-box">
              <img src={images.hotel1} alt="hotel3" />
            </div>
            <div className="img-box">
              <img src={images.hotel3} alt="hotel4" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
