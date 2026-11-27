import { useState, useEffect } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, EffectCoverflow } from "swiper/modules";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/effect-coverflow";
import "../assets/styles/Countries.css";
import { images } from "../assets/images.js";
import api from "../api.js";

function Countries() {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language || "ar";

  const [governorates, setGovernorates] = useState([]);
  const [loading, setLoading] = useState(true);

  const getLocalImage = (enName) => {
    if (!enName) return images.damascus;
    const lowerName = typeof enName === "string" ? enName.toLowerCase() : "";

    if (lowerName.includes("damascus")) return images.damascus;
    if (lowerName.includes("homs")) return images.homs;
    if (lowerName.includes("latakia")) return images.latakia;
    if (lowerName.includes("aleppo")) return images.aleppo;
    if (lowerName.includes("tartus") || lowerName.includes("tartous"))
      return images.tartous;
    if (lowerName.includes("hama")) return images.hama;

    return images.damascus;
  };

  useEffect(() => {
    const fetchCities = async () => {
      try {
        const response = await api.get("/cities");
        if (response.data && response.data.data) {
          setGovernorates(response.data.data);
        } else if (Array.isArray(response.data)) {
          setGovernorates(response.data);
        }
      } catch (error) {
        console.error("Error fetching cities:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchCities();
  }, []);

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "40px", color: "#fff" }}>
        {t("countries.loading", "جاري تحميل المحافظات...")}
      </div>
    );
  }

  return (
    <div
      className="slider-container"
      id="countries-section"
      dir={currentLang === "ar" ? "rtl" : "ltr"}
    >
      <h2 className="main-title">
        {t("countries.mainTitle", "المحافظات المتوفرة في موقعنا")}
      </h2>
      <p className="sub-title">
        {t(
          "countries.subTitle",
          "نقدم لكم أجمل وأحدث الفنادق المتوفرة في المحافظات السورية",
        )}
      </p>

      <div className="swiper-wrapper-relative">
        <button className="swiper-custom-btn prev-btn">
          <img
            src={images.arrowLeft}
            alt="Previous"
            style={{
              transform: currentLang === "ar" ? "rotate(180deg)" : "none",
            }}
          />
        </button>

        {governorates.length > 0 && (
          <Swiper
            key={currentLang}
            modules={[Navigation, EffectCoverflow]}
            effect={"coverflow"}
            grabCursor={true}
            centeredSlides={true}
            initialSlide={Math.floor(governorates.length / 2)}
            loop={governorates.length > 3}
            slidesPerView={"auto"}
            coverflowEffect={{
              rotate: 35,
              stretch: -50,
              depth: 150,
              modifier: 1,
              slideShadows: false,
            }}
            navigation={{
              nextEl: ".next-btn",
              prevEl: ".prev-btn",
            }}
            breakpoints={{
              320: { spaceBetween: 10 },
              768: { spaceBetween: 20 },
              1024: { spaceBetween: 30 },
            }}
            className="mySwiper"
          >
            {governorates.map((gov) => {
              const govName =
                gov.name?.[currentLang] ||
                gov.name?.ar ||
                gov.name?.en ||
                (typeof gov.name === "string" ? gov.name : "");

              const govId = gov.id || gov._id;

              return (
                <SwiperSlide key={govId} className="gov-slide">
                  <Link
                    to={`/hotels/governorate/${govId}`} // مسار ديناميكي جديد
                    state={{ govName: govName }} // نمرر الاسم عبر الـ state
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    <div className="card-image-wrapper">
                      <img
                        src={
                          gov.image_url ||
                          getLocalImage(gov.name?.en || govName)
                        }
                        alt={govName}
                      />
                    </div>
                    <h3 className="gov-name">{govName}</h3>
                  </Link>
                </SwiperSlide>
              );
            })}
          </Swiper>
        )}

        <button className="swiper-custom-btn next-btn">
          <img
            src={images.arrowLeft}
            alt="Next"
            style={{
              transform: currentLang === "ar" ? "none" : "rotate(180deg)",
            }}
          />
        </button>
      </div>
    </div>
  );
}

export default Countries;
