import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import HotelCard from "./HotelCard";
import "../assets/styles/AllHotels.css";
import { images } from "../assets/images.js";
import api from "../api.js";
import { isActiveHotel } from "../utils/hotelVisibility.js";

function AllHotels() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language || "ar";

  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);

  // حالات الفلاتر
  const [selectedStars, setSelectedStars] = useState("");
  const [sortBy, setSortBy] = useState("default");

  useEffect(() => {
    const fetchFilteredHotels = async () => {
      try {
        setLoading(true);

        const params = {};
        if (selectedStars) params.star_rating = selectedStars;
        if (sortBy && sortBy !== "default" && sortBy !== "popular") {
          params.sort = sortBy;
        }

        const response = await api.get("/hotels", { params });
        let fetchedData = response.data.data || response.data || [];

        if (sortBy === "popular") {
          fetchedData.sort(
            (a, b) => (b.star_rating || 0) - (a.star_rating || 0),
          );
        }

        setHotels(fetchedData.filter(isActiveHotel));
      } catch (error) {
        console.error("خطأ في جلب الفنادق المفلترة:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchFilteredHotels();
  }, [selectedStars, sortBy, currentLang]);

  const getLocalizedField = (field) => {
    if (!field) return "";
    if (typeof field === "object") {
      return field[currentLang] || field.ar || field.en || "";
    }
    return field;
  };

  return (
    <div className="all-hotels-page" dir={currentLang === "ar" ? "rtl" : "ltr"}>
      <div className="all-hotels-container">
        <header className="all-hotels-header">
          <h2>
            {t(
              "all_hotels.page_title",
              currentLang === "ar"
                ? "جميع الفنادق المتوفرة"
                : "All Available Hotels",
            )}
          </h2>
        </header>

        {/* شريط الفلاتر */}
        <div
          className="sorting-toolbar"
          style={{
            display: "flex",
            gap: "15px",
            flexWrap: "wrap",
            marginBottom: "20px",
          }}
        >
          {/* فلتر النجوم */}
          <div className="sort-container">
            <label className="sort-label">
              {currentLang === "ar" ? "النجوم:" : "Stars:"}
            </label>
            <select
              value={selectedStars}
              onChange={(e) => setSelectedStars(e.target.value)}
              className="sort-select"
            >
              <option value="">
                {currentLang === "ar" ? "كل النجوم" : "All Stars"}
              </option>
              <option value="5">
                ⭐⭐⭐⭐⭐ (5 {currentLang === "ar" ? "نجوم" : "Stars"})
              </option>
              <option value="4">
                ⭐⭐⭐⭐ (4 {currentLang === "ar" ? "نجوم" : "Stars"})
              </option>
              <option value="3">
                ⭐⭐⭐ (3 {currentLang === "ar" ? "نجوم" : "Stars"})
              </option>
              <option value="2">
                ⭐⭐ (2 {currentLang === "ar" ? "نجوم" : "Stars"})
              </option>
              <option value="1">
                ⭐ (1 {currentLang === "ar" ? "نجوم" : "Stars"})
              </option>
            </select>
          </div>

          {/* فلتر الترتيب */}
          <div className="sort-container">
            <label className="sort-label">
              {currentLang === "ar" ? "ترتيب حسب:" : "Sort by:"}
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="sort-select"
            >
              <option value="default">
                {currentLang === "ar" ? "الترتيب الافتراضي" : "Default Sorting"}
              </option>
              <option value="popular">
                {currentLang === "ar" ? "الأكثر طلباً" : "Most Popular"}
              </option>
            </select>
          </div>
        </div>

        {/* عدد النتائج المترجم */}
        <span
          className="results-count"
          style={{ display: "block", marginBottom: "20px" }}
        >
          {currentLang === "ar" ? (
            <>
              تم العثور على: <strong>{hotels.length}</strong> فندق
            </>
          ) : (
            <>
              Found: <strong>{hotels.length}</strong> hotels
            </>
          )}
        </span>

        <main className="all-hotels-grid">
          {loading ? (
            <div
              className="loading-container"
              style={{
                gridColumn: "1/-1",
                textAlign: "center",
                padding: "40px",
              }}
            >
              {currentLang === "ar" ? "جاري التحميل..." : "Loading..."}
            </div>
          ) : Array.isArray(hotels) && hotels.length > 0 ? (
            hotels.map((hotel) => {
              const description = getLocalizedField(hotel.description);
              const locationText =
                getLocalizedField(hotel.city?.name) ||
                getLocalizedField(hotel.address) ||
                "";

              return (
                <HotelCard
                  key={hotel.id}
                  id={hotel.id}
                  image={
                    hotel.image || hotel.cover_image || images.defaultHotel
                  }
                  stars={hotel.star_rating || 5}
                  services={hotel.services}
                  locationText={locationText}
                  description={description}
                  hotelRaw={hotel}
                />
              );
            })
          ) : (
            <div
              className="no-hotels-box"
              style={{
                gridColumn: "1/-1",
                textAlign: "center",
                padding: "50px",
                color: "#666",
              }}
            >
              {currentLang === "ar"
                ? "لا توجد فنادق تطابق خيارات البحث الحالية."
                : "No hotels match the current search options."}
            </div>
          )}
        </main>

        <footer className="all-hotels-footer">
          <div
            className="action-buttons-wrapper"
            style={{ textAlign: "center", marginTop: "40px" }}
          >
            <button className="back-page-btn" onClick={() => navigate("/")}>
              {currentLang === "ar" ? "العودة للرئيسية" : "Back to Home"}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default AllHotels;
