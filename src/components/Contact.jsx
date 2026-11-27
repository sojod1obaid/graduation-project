import { useState } from "react";
import { useTranslation } from "react-i18next";
import "../assets/styles/Contact.css";
import { images } from "../assets/images.js";
import api from "../api.js";

function Contact() {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language || "ar";

  const [email, setEmail] = useState("");
  const [inquiry, setInquiry] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ type: "", text: "" });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setStatusMessage({ type: "", text: "" });

    try {
      const response = await api.post("/contact-us", {
        email,
        message: inquiry,
      });
      const data = response.data;

      if (response.status >= 200 && response.status < 300 && data?.success) {
        const successText =
          data.message?.[currentLang] ||
          data.message?.ar ||
          t("contact.success_msg", "تم إرسال رسالتك بنجاح");

        setStatusMessage({
          type: "success",
          text: successText,
        });
        setEmail("");
        setInquiry("");

        // إخفاء رسالة النجاح تلقائياً بعد 4 ثوانٍ (4000 ميللي ثانية)
        setTimeout(() => {
          setStatusMessage({ type: "", text: "" });
        }, 4000);
      } else {
        const errorText =
          data?.message?.[currentLang] ||
          data?.message ||
          t(
            "contact.error_msg",
            "حدث خطأ أثناء الإرسال. يرجى المحاولة لاحقاً.",
          );

        setStatusMessage({
          type: "error",
          text: errorText,
        });
      }
    } catch {
      setStatusMessage({
        type: "error",
        text: t(
          "contact.network_error",
          "تعذر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت.",
        ),
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      className="contact-section"
      id="contact-section"
      dir={currentLang === "ar" ? "rtl" : "ltr"}
    >
      <div className="contact-container">
        {/* القسم الأيمن: نموذج التواصل */}
        <div className="contact-form-wrapper">
          <div className="form-header">
            <h2>{t("contact.title", "تواصل معنا")}</h2>
            <p>
              {t(
                "contact.subtitle",
                "نحن هنا لمساعدتك في حجز فندقك بكل سهولة و أمان داخل سوريا",
              )}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="contact-form">
            <div className="form-group">
              <label htmlFor="email">
                {t("contact.email_label", "البريد الالكتروني")}
              </label>
              <input
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="form-group">
              <label htmlFor="inquiry">
                {t("contact.inquiry_label", "الاستفسار")}
              </label>
              <textarea
                id="inquiry"
                rows="4"
                value={inquiry}
                onChange={(e) => setInquiry(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            {statusMessage.text && (
              <div className={`status-message ${statusMessage.type}`}>
                {statusMessage.text}
              </div>
            )}

            <button type="submit" className="submit-btn" disabled={loading}>
              {loading
                ? t("contact.sending", "جاري الإرسال...")
                : t("contact.send_btn", "ارسال")}
            </button>
          </form>
        </div>

        {/* القسم الأيسر: الصورة ومعلومات الاتصال */}
        <div className="contact-info-wrapper">
          <div className="vector-container">
            <img
              src={images.hotelBooking}
              alt={t("contact.vector_alt", "رسوم توضيحية لحجز الفنادق")}
              className="main-vector"
            />
          </div>

          <div className="info-details" dir="ltr">
            <div className="info-item">
              <img
                src={images.location}
                alt={t("contact.location_alt", "الموقع")}
                className="info-icon"
              />
              <p>545 Mavis Island, IL 99191</p>
            </div>
            <div className="info-item">
              <img
                src={images.phone}
                alt={t("contact.phone_alt", "الهاتف")}
                className="info-icon"
              />
              <p>+2034 4040 3030</p>
            </div>
            <div className="info-item">
              <img
                src={images.email}
                alt={t("contact.email_alt", "البريد الإلكتروني")}
                className="info-icon"
              />
              <p>hello@gmail.com</p>
            </div>
          </div>
        </div>
      </div>

      {/* الشريط العائم لوسائل التواصل الاجتماعي */}
      <div className="social-sidebar">
        <a href="#" className="social-icon">
          <img src={images.facebook} alt="Facebook" />
        </a>
        <a href="#" className="social-icon">
          <img src={images.instagram} alt="Instagram" />
        </a>
        <a href="#" className="social-icon">
          <img src={images.linkedin} alt="LinkedIn" />
        </a>
        <a href="#" className="social-icon">
          <img src={images.twitter} alt="Twitter" />
        </a>
      </div>

      {/* تذييل الصفحة (Footer) */}
      <footer className="contact-footer">
        <p>{t("contact.footer_rights", "جميع الحقوق محفوظة 2026©")}</p>
      </footer>
    </section>
  );
}

export default Contact;
