import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { images } from "../assets/images.js";
import "../assets/styles/MyBookings.css";

import api from "../api.js";
import { getAuthToken } from "../utils/authStorage.js";

function MyBookings() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language || "ar";

  const [activeTab, setActiveTab] = useState("all");
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  // حالات مودال إلغاء الحجز وتفاصيله
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [cancellationDetails, setCancellationDetails] = useState({
    fee: 0,
    refund: 0,
    daysLeft: 0,
  });
  const [cancelling, setCancelling] = useState(false);
  const [cancelMessage, setCancelMessage] = useState("");

  // حالات مودال تقييم الإقامة الجديد
  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [selectedBookingForRate, setSelectedBookingForRate] = useState(null);
  const [ratingValue, setRatingValue] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMessage, setReviewMessage] = useState("");

  useEffect(() => {
    const fetchBookings = async () => {
      try {
        const token = getAuthToken();
        if (!token) {
          navigate("/");
          return;
        }

        const response = await api.get("/bookings", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (response.data && response.data.data) {
          setBookings(response.data.data);
        } else if (Array.isArray(response.data)) {
          setBookings(response.data);
        } else {
          setBookings([]);
        }
      } catch (error) {
        console.error("Error fetching bookings:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchBookings();
  }, [navigate]);

  // 1. فتح المودال وحساب الغرامة بناءً على موعد الوصول
  const handleOpenCancelModal = (booking) => {
    setSelectedBooking(booking);
    setCancelMessage("");

    const today = new Date();
    const checkInDate = new Date(booking.check_in_date);

    // حساب الفرق بالأيام
    const diffTime = checkInDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    const totalPrice = Number(booking.final_price || booking.total_price) || 0;
    let fee = 0;
    let refund = totalPrice;

    // الشرط: إذا كان الإلغاء قبل 3 أيام أو أقل
    if (diffDays <= 3 && diffDays >= 0) {
      fee = totalPrice * 0.4; // خصم 40%
      refund = totalPrice - fee; // المبلغ العائد للمحفظة
    } else if (diffDays < 0) {
      fee = totalPrice;
      refund = 0;
    }

    setCancellationDetails({ fee, refund, daysLeft: diffDays });
    setCancelModalOpen(true);
  };

  // فتح مودال التقييم
  const handleOpenRateModal = (booking) => {
    setSelectedBookingForRate(booking);
    setRatingValue(5);
    setReviewComment("");
    setReviewMessage("");
    setRateModalOpen(true);
  };

  // 2. تأكيد الإلغاء باستخدام PATCH بناءً على متطلبات السيرفر
  const handleConfirmCancellation = async () => {
    if (!selectedBooking) return;

    setCancelling(true);
    try {
      const token = getAuthToken();

      await api.patch(
        `/bookings/${selectedBooking.id}/cancel`,
        { confirm: true },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
        },
      );

      setBookings(
        bookings.map((b) =>
          b.id === selectedBooking.id ? { ...b, status: "cancelled" } : b,
        ),
      );
      setCancelModalOpen(false);
      alert(
        t("my_bookings.cancel_success", "تم إلغاء الحجز بنجاح وتحديث محفظتك."),
      );
    } catch (error) {
      console.error("Error cancelling booking:", error.response?.data);
      setCancelMessage(
        error.response?.data?.message || "حدث خطأ أثناء محاولة إلغاء الحجز.",
      );
    } finally {
      setCancelling(false);
    }
  };

  // إرسال التقييم للباك إند
  const handleSendReview = async () => {
    if (!selectedBookingForRate) return;

    setSubmittingReview(true);
    setReviewMessage("");

    try {
      const token = getAuthToken();

      const payload = {
        hotel_id:
          selectedBookingForRate.hotel_id || selectedBookingForRate.hotel?.id,
        booking_id: selectedBookingForRate.id,
        comment: reviewComment || "تجربة ممتازة",
        rating: ratingValue,
      };

      const response = await api.post("/reviews", payload, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
      });

      if (
        response.data &&
        (response.data.success === true ||
          response.status === 200 ||
          response.status === 201)
      ) {
        alert(
          t("my_bookings.review_success", "تم إرسال تقييمك بنجاح، شكراً لك!"),
        );
        setRateModalOpen(false);
      } else {
        setReviewMessage(
          response.data?.message || "حدث خطأ ما، يرجى المحاولة لاحقاً.",
        );
      }
    } catch (error) {
      console.error("Error submitting review:", error.response?.data);
      setReviewMessage(
        error.response?.data?.message || "حدث خطأ أثناء إرسال التقييم.",
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  // الفلترة الشاملة لكل الحالات
  const filteredBookings = bookings.filter((booking) => {
    if (activeTab === "all") return true;
    if (
      activeTab === "approved" &&
      (booking.status === "confirmed" ||
        booking.status === "approved" ||
        booking.status === "active")
    ) {
      return true;
    }
    if (activeTab === "completed" && booking.status === "completed") {
      return true;
    }
    if (activeTab === "cancelled" && booking.status === "cancelled") {
      return true;
    }
    return false;
  });

  const getStatusDetails = (status) => {
    switch (status) {
      case "approved":
      case "confirmed":
      case "active":
        return {
          text: t("my_bookings.status_approved", "حجز مؤكد"),
          className: "status-active",
        };
      case "completed":
        return {
          text: t("my_bookings.status_completed", "رحلة منتهية"),
          className: "status-completed",
        };
      case "cancelled":
        return {
          text: t("my_bookings.status_cancelled", "حجز ملغي"),
          className: "status-cancelled",
        };
      default:
        return { text: status, className: "" };
    }
  };

  const translateRoomType = (type) => {
    if (!type) return t("my_bookings.room_standard", "غرفة قياسية");
    if (typeof type === "object") {
      return (
        type[currentLang] ||
        type.ar ||
        type.en ||
        t("my_bookings.room_standard", "غرفة قياسية")
      );
    }
    return type;
  };

  if (loading) {
    return (
      <div className="bookings-loading">
        {t("my_bookings.loading", "جاري تحميل حجوزاتك...")}
      </div>
    );
  }

  return (
    <div
      className="my-bookings-page"
      dir={currentLang === "ar" ? "rtl" : "ltr"}
    >
      <div className="bookings-header-zone">
        <button className="back-to-home-btn" onClick={() => navigate(-1)}>
          <img
            src={images.goOut || images.backicon}
            alt="Back"
            style={{
              transform: currentLang === "en" ? "rotate(180deg)" : "none",
            }}
          />
        </button>
        <h2>{t("my_bookings.header_title", "سجل الحجوزات الخاص بك")}</h2>
      </div>

      <div className="bookings-tabs-container">
        <button
          className={`tab-btn ${activeTab === "all" ? "active" : ""}`}
          onClick={() => setActiveTab("all")}
        >
          {t("my_bookings.tab_all", "كل الحجوزات")}
        </button>
        <button
          className={`tab-btn ${activeTab === "approved" ? "active" : ""}`}
          onClick={() => setActiveTab("approved")}
        >
          {t("my_bookings.tab_approved", "مؤكدة")}
        </button>
        <button
          className={`tab-btn ${activeTab === "completed" ? "active" : ""}`}
          onClick={() => setActiveTab("completed")}
        >
          {t("my_bookings.tab_completed", "منتهية")}
        </button>
        <button
          className={`tab-btn ${activeTab === "cancelled" ? "active" : ""}`}
          onClick={() => setActiveTab("cancelled")}
        >
          {t("my_bookings.tab_cancelled", "ملغية")}
        </button>
      </div>

      <div className="bookings-list-wrapper">
        {filteredBookings.length > 0 ? (
          filteredBookings.map((booking) => {
            const statusInfo = getStatusDetails(booking.status);
            const hotelName =
              booking.hotel?.name?.[currentLang] ||
              booking.hotel?.name?.ar ||
              booking.hotel?.name?.en ||
              booking.hotel?.name ||
              t("my_bookings.unknown_hotel", "فندق غير معروف");

            const hotelImageSrc = booking.hotel?.image_url || images.hotel;
            const roomTypes =
              booking.rooms && booking.rooms.length > 0
                ? booking.rooms
                    .map((r) => translateRoomType(r.type))
                    .join(" + ")
                : translateRoomType(null);

            const checkIn = booking.check_in_date?.split(" ")[0];
            const checkOut = booking.check_out_date?.split(" ")[0];

            return (
              <div className="booking-history-card" key={booking.id}>
                <div className="booking-card-main-info">
                  <img
                    src={hotelImageSrc}
                    alt={hotelName}
                    className="booking-hotel-thumb"
                  />
                  <div className="booking-details-text">
                    <div className="card-top-row">
                      <h3>{hotelName}</h3>
                      <span
                        className={`booking-status-badge ${statusInfo.className}`}
                      >
                        {statusInfo.text}
                      </span>
                    </div>

                    <p className="room-info-line">
                      <strong>
                        {t("my_bookings.room_type", "نوع الغرف")}:
                      </strong>{" "}
                      {roomTypes} |{" "}
                      <strong>
                        {t("my_bookings.guests_count", "عدد النزلاء")}:
                      </strong>{" "}
                      {booking.number_of_guests}
                    </p>

                    <div className="booking-dates-row">
                      <div className="date-block">
                        <span>{t("my_bookings.check_in", "تاريخ الوصول")}</span>
                        <strong>{checkIn}</strong>
                      </div>
                      <div className="date-block">
                        <span>
                          {t("my_bookings.check_out", "تاريخ المغادرة")}
                        </span>
                        <strong>{checkOut}</strong>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="booking-card-footer-action">
                  <div className="price-side">
                    <span>
                      {t("my_bookings.total_paid", "إجمالي المدفوع")}:
                    </span>
                    <strong dir="ltr">
                      {booking.final_price || booking.total_price} $
                    </strong>
                  </div>

                  <div className="action-side">
                    <span className="booking-id-tag">
                      {t("my_bookings.booking_id", "رقم الحجز")}: {booking.id}
                    </span>

                    {(booking.status === "confirmed" ||
                      booking.status === "approved" ||
                      booking.status === "active") && (
                      <button
                        className="cancel-booking-btn"
                        onClick={() => handleOpenCancelModal(booking)}
                        style={{
                          backgroundColor: "#ff4d4d",
                          color: "white",
                          padding: "6px 12px",
                          border: "none",
                          borderRadius: "4px",
                          cursor: "pointer",
                          marginRight: currentLang === "ar" ? "10px" : "0",
                          marginLeft: currentLang === "en" ? "10px" : "0",
                          fontSize: "13px",
                        }}
                      >
                        {t("my_bookings.cancel_action", "إلغاء الحجز")}
                      </button>
                    )}

                    {booking.status === "completed" && (
                      <button
                        className="rate-stay-btn"
                        onClick={() => handleOpenRateModal(booking)}
                      >
                        {t("my_bookings.rate_stay", "تقييم الإقامة")}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="no-bookings-placeholder">
            <p>
              {t(
                "my_bookings.no_bookings",
                "لا يوجد حجوزات تندرج تحت هذا القسم حالياً.",
              )}
            </p>
          </div>
        )}
      </div>

      {/* مودال تأكيد إلغاء الحجز */}
      {cancelModalOpen && (
        <div className="invoice-backdrop">
          <div
            className="invoice-card animate-popup"
            style={{ textAlign: currentLang === "ar" ? "right" : "left" }}
          >
            <h3 className="invoice-title">تأكيد إلغاء الحجز</h3>

            <p style={{ fontSize: "0.95rem", margin: "10px 0", color: "#444" }}>
              {cancellationDetails.daysLeft <= 3 &&
              cancellationDetails.daysLeft >= 0 ? (
                <span style={{ color: "#d9534f", fontWeight: "bold" }}>
                  ⚠️ تنبيه: نظراً لأن الإلغاء يتم قبل 3 أيام أو أقل من موعد
                  الوصول، سيتم تطبيق رسوم إلغاء بنسبة 40%.
                </span>
              ) : (
                <span style={{ color: "green", fontWeight: "bold" }}>
                  ✓ الإلغاء مبكر (أكثر من 3 أيام)، لن يتم خصم أي رسوم وسيرجع
                  المبلغ كاملاً لمحفظتك.
                </span>
              )}
            </p>

            <div
              style={{
                background: "#f9f9f9",
                padding: "12px",
                borderRadius: "8px",
                margin: "15px 0",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: "6px",
                }}
              >
                <span>قيمة الحجز الأصلية:</span>
                <strong>
                  {selectedBooking?.final_price || selectedBooking?.total_price}{" "}
                  $
                </strong>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: "6px",
                  color: "#d9534f",
                }}
              >
                <span>رسوم الإلغاء (الخصم):</span>
                <strong>- {cancellationDetails.fee} $</strong>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  borderTop: "1px dashed #ccc",
                  paddingTop: "6px",
                  fontWeight: "bold",
                }}
              >
                <span>المبلغ المسترد إلى محفظتك:</span>
                <span style={{ color: "green" }}>
                  {cancellationDetails.refund} $
                </span>
              </div>
            </div>

            {cancelMessage && (
              <p
                style={{
                  color: "red",
                  fontSize: "0.9rem",
                  marginBottom: "10px",
                }}
              >
                {cancelMessage}
              </p>
            )}

            <div className="invoice-actions">
              <button
                className="invoice-confirm-btn"
                onClick={handleConfirmCancellation}
                disabled={cancelling}
                style={{ backgroundColor: "#d9534f" }}
              >
                {cancelling ? "جاري المعالجة..." : "موافق، تأكيد الإلغاء"}
              </button>
              <button
                className="invoice-cancel-btn"
                onClick={() => setCancelModalOpen(false)}
                disabled={cancelling}
              >
                تراجع
              </button>
            </div>
          </div>
        </div>
      )}

      {/* مودال تقييم الإقامة المحدث حسب التصميم */}
      {rateModalOpen && (
        <div className="invoice-backdrop">
          <div
            className="invoice-card animate-popup"
            style={{
              textAlign: "center",
              borderRadius: "16px",
              padding: "25px",
              maxWidth: "400px",
              width: "90%",
            }}
          >
            {/* الأيقونة التعبيرية الابتسامة الصفراء */}
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                marginBottom: "15px",
              }}
            >
              <svg width="70" height="70" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="48" fill="#ffcc00" />
                <circle cx="35" cy="40" r="7" fill="#ffffff" />
                <circle cx="65" cy="40" r="7" fill="#ffffff" />
                <path
                  d="M 30 60 Q 50 80 70 60"
                  stroke="#ffffff"
                  strokeWidth="7"
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
            </div>

            <h3
              style={{
                fontSize: "1.1rem",
                fontWeight: "bold",
                color: "#333",
                marginBottom: "5px",
              }}
            >
              شكرا لاختيارك لنا
            </h3>
            <p
              style={{
                fontSize: "0.95rem",
                color: "#555",
                marginBottom: "20px",
              }}
            >
              كيف كانت اقامتك في الفندق ؟
            </p>

            {/* النجوم التفاعلية */}
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: "8px",
                marginBottom: "20px",
              }}
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <span
                  key={star}
                  onClick={() => setRatingValue(star)}
                  style={{
                    fontSize: "30px",
                    cursor: "pointer",
                    color: star <= ratingValue ? "#ffc107" : "#d1d5db",
                    transition: "color 0.2s",
                  }}
                >
                  ★
                </span>
              ))}
            </div>

            {/* خانة التعليق (اختيارية) */}
            <div
              style={{
                marginBottom: "15px",
                textAlign: currentLang === "ar" ? "right" : "left",
              }}
            >
              <textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="اكتب ملاحظاتك أو تعليقك هنا (اختياري)..."
                rows="2"
                style={{
                  width: "100%",
                  padding: "10px",
                  borderRadius: "8px",
                  border: "1px solid #ddd",
                  resize: "none",
                  fontSize: "0.85rem",
                  fontFamily: "inherit",
                }}
              />
            </div>

            {reviewMessage && (
              <p
                style={{
                  color: "red",
                  fontSize: "0.85rem",
                  marginBottom: "10px",
                }}
              >
                {reviewMessage}
              </p>
            )}

            {/* أزرار الإجراءات */}
            <div
              style={{ display: "flex", flexDirection: "column", gap: "10px" }}
            >
              <button
                onClick={handleSendReview}
                disabled={submittingReview}
                style={{
                  backgroundColor: "#28a745",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  padding: "10px",
                  fontSize: "1rem",
                  fontWeight: "bold",
                  cursor: "pointer",
                  width: "100%",
                }}
              >
                {submittingReview ? "جاري الإرسال..." : "تقييم"}
              </button>

              <button
                onClick={() => setRateModalOpen(false)}
                disabled={submittingReview}
                style={{
                  backgroundColor: "transparent",
                  color: "#666",
                  border: "none",
                  padding: "5px",
                  fontSize: "0.9rem",
                  cursor: "pointer",
                }}
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MyBookings;
