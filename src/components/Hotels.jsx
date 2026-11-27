import { useState, useEffect } from "react";
import HotelCard from "./HotelCard";
import "../assets/styles/Hotels.css";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api.js";
import { isActiveHotel } from "../utils/hotelVisibility.js";

function Hotels() {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language || "ar"; // جلب اللغة الحالية

  const [hotels, setHotels] = useState([]);

  useEffect(() => {
    const fetchHotels = async () => {
      try {
        const response = await api.get("/hotels");
        // جلب أول 3 فنادق فقط للعرض السريع في الصفحة الرئيسية
        const fetchedHotels = response.data.data || [];
        setHotels(fetchedHotels.filter(isActiveHotel).slice(0, 3));
      } catch (error) {
        console.error("Error:", error);
      }
    };
    fetchHotels();
  }, [currentLang]); // أضفنا currentLang هنا ليتم إعادة الجلب فوراً عند تبديل اللغة

  const getLocalizedField = (field) => {
    if (!field) return "";
    if (typeof field === "object") {
      return field[currentLang] || field.ar || field.en || "";
    }
    return field;
  };

  return (
    <section
      className="features-section"
      id="Hotels-section"
      dir={currentLang === "ar" ? "rtl" : "ltr"}
    >
      <div className="section-header">
        <h2>{t("hotels_section.available_hotels", "الفنادق المتوفرة")}</h2>
      </div>

      <div className="features-grid">
        {hotels.map((hotel) => {
          const description = getLocalizedField(hotel.description);
          const locationText =
            getLocalizedField(hotel.city?.name) ||
            getLocalizedField(hotel.address) ||
            "";

          return (
            <HotelCard
              key={hotel.id}
              id={hotel.id}
              image={hotel.image_url || hotel.image || hotel.cover_image}
              stars={hotel.star_rating || hotel.stars || 5}
              services={hotel.services}
              locationText={locationText}
              description={description}
              hotelRaw={hotel} // تمرير كائن الفندق كاملاً ليتولى HotelCard استخراج الترجمة الفورية بلغة الموقع
            />
          );
        })}
      </div>

      <Link to="/all-hotels" className="for-more-btn">
        <button>{t("hotels_section.show_more", "عرض المزيد ...")}</button>
      </Link>
    </section>
  );
}
export default Hotels;
