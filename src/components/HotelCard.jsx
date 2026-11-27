import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { images } from "../assets/images.js";

function HotelCard({
  id,
  title, // يمكن أن يكون كائناً {ar, en} أو نصاً مباشراً
  image,
  stars,
  services,
  locationText,
  description,
  hotelRaw, // تمرير كائن الفندق الخام لضمان الاستجابة الفورية لتغيير اللغة
}) {
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language || "ar";

  // استخراج الاسم المترجم فورياً بناءً على اللغة الحالية للـ i18n
  const rawTitle = hotelRaw?.name || hotelRaw?.title || title;
  const displayTitle =
    typeof rawTitle === "object" && rawTitle !== null
      ? rawTitle[currentLang] || rawTitle.ar || rawTitle.en || ""
      : rawTitle || t("hotel_card.no_name", "فندق بدون اسم");

  const rawDesc = hotelRaw?.description || description;
  const displayDescription =
    typeof rawDesc === "object" && rawDesc !== null
      ? rawDesc[currentLang] || rawDesc.ar || rawDesc.en || ""
      : rawDesc;

  return (
    <div className="card-container" dir={currentLang === "ar" ? "rtl" : "ltr"}>
      <div className="card">
        <div className="card-image-wrapper">
          <img
            src={image || images.defaultHotel}
            alt={displayTitle}
            className="card-image"
          />
          <div className="badge-icon">
            <img
              src={images.star}
              alt={t("hotel_card.star_rating_alt", "تقييم النجوم")}
              className="star-base-img"
            />
            <span className="star-rating-number">{stars || 5}</span>
          </div>
        </div>

        <div className="card-content">
          <h3 className="card-title">{displayTitle}</h3>

          <Link
            to={`/hotel/${id}`}
            state={{
              id,
              title: displayTitle,
              image,
              stars,
              services,
              locationText,
              description: displayDescription,
            }}
          >
            <button className="card-btn">
              {t("hotel_card.view_more", "عرض المزيد")}
            </button>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default HotelCard;
