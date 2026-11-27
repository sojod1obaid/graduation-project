import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { images } from "../assets/images.js";
import "../assets/styles/Main.css";

function Main() {
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language || "ar";

  // 🚀 عند الضغط على الحقل أو الكتابة فيه، ننقل المستخدم فوراً لصفحة الفنادق
  // داخل Main.jsx
  const handleFocusOrChange = (e) => {
    const value = e.target.value;
    // ننقل المستخدم لصفحة مخصصة للبحث فقط
    navigate("/search-hotels", { state: { searchQuery: value } });
  };

  return (
    <div className="main-container" id="main-section">
      <div className="main-container-content">
        {/* حقل البحث الرئيسي */}
        <div
          className="search-input"
          dir={currentLang === "ar" ? "rtl" : "ltr"}
        >
          <input
            type="text"
            placeholder={t(
              "main.searchPlaceholder",
              "ابحث عن اسم فندق أو محافظة",
            )}
            value={searchQuery}
            onFocus={handleFocusOrChange}
            onChange={handleFocusOrChange}
          />
          <img
            src={images.searchIcon}
            alt="Search Icon"
            style={{ cursor: "pointer" }}
          />
        </div>

        <div className="main-description">
          <p dir={currentLang === "ar" ? "rtl" : "ltr"}>
            {t("main.descriptionLine1", "موقع NUZUL رفيقك في رحلة البحث")}
            <br />
            {t(
              "main.descriptionLine2",
              "عن فندقك المناسب رافقنا في جولة لاستكشاف",
            )}
            <br />
            {t("main.descriptionLine3", "الفنادق في موقعنا ومارح تندم")}
          </p>
        </div>

        <Link
          to="/all-hotels"
          className="for-more-btn"
          dir={currentLang === "ar" ? "rtl" : "ltr"}
        >
          <button type="button">
            {t("main.learnMore", "تعرف على المزيد ...")}
            <img
              src={images.arrowLeft}
              alt="Arrow"
              style={{
                transform: currentLang === "en" ? "rotate(180deg)" : "none",
              }}
            />
          </button>
        </Link>
      </div>
    </div>
  );
}

export default Main;
