import { useState, useEffect } from "react";
import { useParams, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api.js";
import HotelCard from "./HotelCard";
import "../assets/styles/GovernorateHotels.css";
import { isActiveHotel } from "../utils/hotelVisibility.js";

function GovernorateHotels() {
  const { id } = useParams(); // استقبال الـ ID الخاص بالمحافظة
  const location = useLocation();
  const navigate = useNavigate();
  const govName = location.state?.govName || "المحافظة";
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language || "ar";

  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHotelsByCity = async () => {
      try {
        setLoading(true);
        // اعتماد الرابط المخصص للفلترة حسب المحافظة بناءً على وثائق الباك إيند
        const response = await api.get("/hotels", {
          params: { city_id: id },
        });
        const fetchedHotels = response.data.data || response.data || [];
        setHotels(fetchedHotels.filter(isActiveHotel));
      } catch (error) {
        console.error("Error fetching hotels by city:", error);
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchHotelsByCity();
    }
  }, [id]);

  return (
    <div
      className="features-section"
      dir={currentLang === "ar" ? "rtl" : "ltr"}
    >
      <h2 className="gov-title">
        {t("hotels_in", "الفنادق في")} {govName}
      </h2>

      <div className="features-grid">
        {loading ? (
          <p className="loading-text">{t("loading", "جاري التحميل...")}</p>
        ) : hotels.length > 0 ? (
          hotels.map((h) => {
            const title =
              h.name?.[currentLang] || h.name?.ar || h.title || "Hotel";
            const description =
              h.description?.[currentLang] || h.description?.ar || "";
            return (
              <HotelCard
                key={h.id || h._id}
                id={h.id || h._id}
                title={title}
                image={h.cover_image || h.image || h.image_url}
                stars={h.star_rating || h.stars || 5}
                description={description}
              />
            );
          })
        ) : (
          <p
            className="no-hotels"
            style={{ gridColumn: "1/-1", textAlign: "center" }}
          >
            {t(
              "no_hotels_in_gov",
              "لا توجد فنادق متوفرة في هذه المحافظة حالياً.",
            )}
          </p>
        )}
      </div>

      <div style={{ textAlign: "center", marginTop: "40px" }}>
        <button className="back-page-btn" onClick={() => navigate("/")}>
          {t("back_to_home", "العودة للرئيسية")}
        </button>
      </div>
    </div>
  );
}

export default GovernorateHotels;
