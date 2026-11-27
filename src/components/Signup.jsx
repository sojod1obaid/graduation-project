import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { images } from "../assets/images.js";
import api from "../api.js";
import { normalizeUserRole } from "../utils/authStorage.js";
import "../assets/styles/Signup.css";

function Signup() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  const normalizeDigits = (s) =>
    (s || "").replace(/[٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹]/g, (d) => {
      const map = {
        "٠": "0",
        "١": "1",
        "٢": "2",
        "٣": "3",
        "٤": "4",
        "٥": "5",
        "٦": "6",
        "٧": "7",
        "٨": "8",
        "٩": "9",
        "۰": "0",
        "۱": "1",
        "۲": "2",
        "۳": "3",
        "۴": "4",
        "۵": "5",
        "۶": "6",
        "۷": "7",
        "۸": "8",
        "۹": "9",
      };
      return map[d] || d;
    });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const isFormValid =
    formData.full_name.trim() !== "" &&
    formData.email.trim() !== "" &&
    formData.phone.trim() !== "" &&
    /^09\d+$/.test(normalizeDigits(formData.phone.trim())) &&
    formData.password.length >= 8;

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!/^09\d+$/.test(normalizeDigits(formData.phone.trim()))) {
      setMessage("رقم الهاتف يجب أن يبدأ بالرمز 09.");
      return;
    }
    setLoading(true);
    setMessage("");
    setIsSuccess(false);

    try {
      const response = await api.post("/register", formData, {
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
      });

      const resData = response.data.data || response.data;
      const token = resData.token || resData.access_token;
      const userFullName = resData.user?.full_name || formData.full_name;
      const user = resData.user || resData;
      const userRole = normalizeUserRole(
        user.role || user.roles || user.user_role || user.type,
      );

      if (!token) {
        throw new Error("لم يتم استلام رمز الدخول من الخادم");
      }

      // حفظ التوكن والاسم بدقة
      localStorage.setItem("token", token);
      localStorage.setItem("username", userFullName);
      localStorage.setItem("userRole", userRole);
      localStorage.setItem(
        "currentOwnerId",
        String(user.id || user.owner_id || user.user_id || ""),
      );

      setIsSuccess(true);
      setMessage("تم إنشاء الحساب بنجاح!");

      setTimeout(() => {
        navigate("/");
        window.location.reload();
      }, 1000);
    } catch (error) {
      setIsSuccess(false);
      console.error("خطأ الباك آند بالتفصيل:", error.response?.data);

      setMessage(
        "فشل إنشاء الحساب: " +
          (error.response?.data?.message?.ar ||
            error.response?.data?.message ||
            "خطأ في الخادم"),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-page">
      <div className="register-container">
        <div className="form-section">
          <div className="logo-wrapper">
            <Link to="/">
              <img
                src={images.logo}
                alt="Nuzul Logo"
                className="register-form-logo"
              />
            </Link>
          </div>
          <h2>إنشاء حساب جديد</h2>
          <p className="description">
            قم بإنشاء حسابك الخاص للبحث عن الفنادق الموجودة داخل المحافظات
            السورية
          </p>

          <form onSubmit={handleRegister}>
            <label>الاسم الكامل</label>
            <input
              type="text"
              name="full_name"
              value={formData.full_name}
              onChange={handleChange}
              required
            />

            <label>البريد الالكتروني</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
            />

            <label>رقم الهاتف</label>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              pattern="^09[0-9]+$"
              title="يجب أن يبدأ رقم الهاتف بالرمز 09"
              required
            />

            <label>ادخل كلمة المرور (8 خانات على الأقل)</label>
            <input
              type="password"
              name="password"
              placeholder="******"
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
              className="register-submit-btn"
              disabled={!isFormValid || loading}
            >
              {loading ? "جاري إنشاء الحساب..." : "إنشاء حساب"}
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

export default Signup;
