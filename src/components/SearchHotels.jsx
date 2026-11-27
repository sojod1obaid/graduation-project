import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api.js";
import HotelCard from "./HotelCard";
import { images } from "../assets/images.js";
import "../assets/styles/HotelsPage.css";
import { isActiveHotel } from "../utils/hotelVisibility.js";

function SearchHotels() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const currentLang = i18n.language || "ar";

  const [hotels, setHotels] = useState([]);
  const [searchQuery, setSearchQuery] = useState(
    location.state?.searchQuery || "",
  );
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState("default");

  useEffect(() => {
    const fetchHotels = async () => {
      try {
        setLoading(true);
        // بناء البارامترات بناءً على الباك إيند لديك
        const params = {};
        if (searchQuery.trim()) {
          params.name = searchQuery.trim(); // استخدام name للبحث
        }
        if (sortBy !== "default") {
          params.sort = sortBy; // مثل popular أو غيرها حسب الـ API
        }

        const response = await api.get("/hotels", { params });
        const fetchedHotels = response.data.data || [];
        setHotels(fetchedHotels.filter(isActiveHotel));
      } catch (error) {
        console.error("Error fetching hotels:", error);
      } finally {
        setLoading(false);
      }
    };

    // استخدام Debouncing بسيط لتحديث البحث بسلاسة أثناء الكتابة
    const delayDebounce = setTimeout(() => {
      fetchHotels();
    }, 400);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery, sortBy]);

  return (
    <div
      className="features-section"
      id="Hotels-section"
      dir={currentLang === "ar" ? "rtl" : "ltr"}
    >
      <div className="section-header">
        <h2>{t("search_results", "نتائج البحث")}</h2>

        <div className="search-input-container">
          <div className="search-input">
            <input
              type="text"
              placeholder={t(
                "main.searchPlaceholder",
                "ابحث عن اسم فندق أو محافظة",
              )}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />
            <img src={images.searchIcon} alt="Search Icon" />
          </div>
        </div>
      </div>

      <div className="sorting-toolbar">
        <span className="results-count">
          {t("search_count", "النتائج المطابقة:")}{" "}
          <strong>{hotels.length}</strong>
        </span>

        <div className="sort-container">
          <label className="sort-label">{t("sort.label", "ترتيب حسب:")}</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="sort-select"
          >
            <option value="default">
              {t("sort.default", "الترتيب الافتراضي")}
            </option>
            <option value="popular">
              {t("sort.most_popular", "🔥 الأكثر طلباً")}
            </option>
          </select>
        </div>
      </div>

      <div className="features-grid">
        {loading ? (
          <p className="loading-text">{t("loading", "جاري التحميل...")}</p>
        ) : hotels.length > 0 ? (
          hotels.map((hotel) => (
            <HotelCard
              key={hotel.id || hotel._id}
              id={hotel.id || hotel._id}
              title={hotel.name?.[currentLang] || hotel.name?.ar || "Hotel"}
              image={hotel.cover_image || hotel.image || images.sheratonHotel}
              stars={hotel.star_rating || hotel.stars || 5}
              description={
                hotel.description?.[currentLang] || hotel.description?.ar || ""
              }
            />
          ))
        ) : (
          <div
            className="no-results-box"
            style={{ gridColumn: "1/-1", textAlign: "center", padding: "50px" }}
          >
            <h3>{t("no_results", "لا توجد نتائج مطابقة لعملية البحث.")}</h3>
          </div>
        )}
      </div>

      <div className="action-buttons-wrapper">
        <button className="back-page-btn" onClick={() => navigate("/")}>
          {t("back_to_home", "العودة للرئيسية")}
        </button>
      </div>
    </div>
  );
}

export default SearchHotels;
