import { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { images } from "../assets/images.js";
import api from "../api.js";
import {
  clearBookingStorage,
  getAuthToken,
  readSessionJson,
  writeSessionJson,
} from "../utils/authStorage.js";
import "../assets/styles/BookNow.css";

const BOOKING_API_URL = "/bookings";

function BookNow() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language || "ar";

  const storedPassedData = readSessionJson("booking_passed_data");

  const passedData =
    location.state && location.state.hotelId
      ? location.state
      : storedPassedData
        ? storedPassedData
        : {
            hotelId: null,
            hotelTitle: "شيراتون حلب",
            rooms: [],
            basePrice: 0,
          };

  useEffect(() => {
    if (location.state && location.state.hotelId) {
      writeSessionJson("booking_passed_data", location.state);
    }
  }, [location.state]);

  const storedFormData = readSessionJson("booking_form_data");
  const initialFormData = storedFormData
    ? storedFormData
    : {
        full_name: "",
        phone: "",
        arrival_time: "",
        departure_time: "",
      };

  const [bookingData, setBookingData] = useState(initialFormData);

  useEffect(() => {
    writeSessionJson("booking_form_data", bookingData);
  }, [bookingData]);

  const storedRoomsData = readSessionJson("booking_rooms_data");
  const initialRooms = storedRoomsData
    ? storedRoomsData
    : (passedData.rooms || []).map((room) => ({
        ...room,
        guestsCount: room.guestsCount || 1,
      }));

  const [bookedRooms, setBookedRooms] = useState(initialRooms);

  useEffect(() => {
    writeSessionJson("booking_rooms_data", bookedRooms);
  }, [bookedRooms]);

  const hotelNameString =
    typeof passedData.hotelTitle === "object"
      ? passedData.hotelTitle[currentLang] ||
        passedData.hotelTitle.ar ||
        passedData.hotelTitle.en
      : passedData.hotelTitle;

  const [isLoggedIn] = useState(() => Boolean(getAuthToken()));
  const [showAuthAlert, setShowAuthAlert] = useState(() => !getAuthToken());

  const totalGuestsCount = bookedRooms.reduce(
    (total, room) => total + Number(room.guestsCount) * (room.count || 1),
    0,
  );

  const [couponCode, setCouponCode] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponMessage, setCouponMessage] = useState("");
  const [finalPrice, setFinalPrice] = useState(passedData.basePrice || 0);

  const [showInvoice, setShowInvoice] = useState(false);
  const [isPaid, setIsPaid] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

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

  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const minArrivalDateStr = tomorrowDate.toISOString().split("T")[0];

  const clearBookingFormSession = () => {
    clearBookingStorage();
    setBookingData({
      full_name: "",
      phone: "",
      arrival_time: "",
      departure_time: "",
    });
    setCouponCode("");
    setDiscountAmount(0);
    setCouponMessage("");
    setIsPaid(false);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "arrival_time") {
      if (bookingData.departure_time && value >= bookingData.departure_time) {
        setBookingData((prev) => ({
          ...prev,
          arrival_time: value,
          departure_time: "",
        }));
        return;
      }
    }

    setBookingData({ ...bookingData, [name]: value });
  };

  const handleRoomGuestChange = (index, newGuestsVal) => {
    const updatedRooms = [...bookedRooms];
    const room = updatedRooms[index];

    const typeStr = (room.type || "").toLowerCase();
    let maxCap = 2;
    if (typeStr.includes("single") || typeStr.includes("مفردة")) maxCap = 1;
    if (typeStr.includes("double") || typeStr.includes("مزدوجة")) maxCap = 2;
    if (typeStr.includes("suite") || typeStr.includes("جناح")) maxCap = 4;

    let parsedVal = parseInt(newGuestsVal) || 1;
    if (parsedVal < 1) parsedVal = 1;
    if (parsedVal > maxCap) {
      parsedVal = maxCap;
      alert(
        `عذراً، هذه الغرفة (${room.type}) تسع حتى ${maxCap} أشخاص كحد أقصى.`,
      );
    }

    room.guestsCount = parsedVal;
    setBookedRooms(updatedRooms);
  };

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) {
      setCouponMessage(
        t("book_now.coupon_empty", "يرجى إدخال كود الخصم أولاً."),
      );
      return;
    }

    try {
      const token = getAuthToken();

      const response = await api.get("/coupons/check", {
        params: { code: couponCode.trim() },
        headers: { Authorization: `Bearer ${token}` },
      });

      const resData = response.data;
      const couponData = resData.data;

      if (resData.success && couponData && couponData.valid) {
        const discountValue = parseFloat(couponData.discount_value) || 0;
        let calculatedDiscount = 0;
        const base = passedData.basePrice || 0;

        if (couponData.discount_type === "percentage") {
          calculatedDiscount = (base * discountValue) / 100;
        } else {
          calculatedDiscount = discountValue;
        }

        if (calculatedDiscount > base) {
          calculatedDiscount = base;
        }

        setDiscountAmount(calculatedDiscount);
        setFinalPrice(base - calculatedDiscount);

        const successMsgText =
          typeof resData.message === "object"
            ? resData.message[currentLang] || resData.message.ar
            : "الكوبون صالح للاستخدام";

        setCouponMessage(
          `✓ ${successMsgText} (${discountValue}${couponData.discount_type === "percentage" ? "%" : "$"})`,
        );
      } else {
        setDiscountAmount(0);
        setFinalPrice(passedData.basePrice || 0);
        setCouponMessage(
          t(
            "book_now.coupon_error",
            "❌ كود الخصم غير صحيح أو منتهي الصلاحية.",
          ),
        );
      }
    } catch {
      setDiscountAmount(0);
      setFinalPrice(passedData.basePrice || 0);
      setCouponMessage(
        t("book_now.coupon_error", "❌ كود الخصم غير صحيح أو منتهي الصلاحية."),
      );
    }
  };

  const isFormValid =
    isLoggedIn &&
    bookingData.full_name.trim() !== "" &&
    bookingData.phone.trim() !== "" &&
    /^09\d+$/.test(normalizeDigits(bookingData.phone.trim())) &&
    bookingData.arrival_time !== "" &&
    bookingData.departure_time !== "" &&
    bookingData.departure_time > bookingData.arrival_time &&
    isPaid;

  const handleConfirmPaymentClick = () => {
    if (!isLoggedIn) {
      setShowAuthAlert(true);
      return;
    }
    if (!/^09\d+$/.test(normalizeDigits(bookingData.phone.trim()))) {
      alert("رقم الهاتف يجب أن يبدأ بالرمز 09 ويحتوي على أرقام فقط.");
      return;
    }
    if (bookingData.departure_time <= bookingData.arrival_time) {
      alert("تاريخ المغادرة يجب أن يكون بعد تاريخ الوصول حصراً.");
      return;
    }
    setShowInvoice(true);
  };

  const handleConfirmInvoice = () => {
    setIsPaid(true);
    setShowInvoice(false);
    alert(
      t(
        "book_now.invoice_alert_confirm",
        "تم تأكيد الفاتورة بنجاح. يرجى الضغط على زر تثبيت الحجز النهائي لإتمام المعاملة.",
      ),
    );
  };

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (!isLoggedIn) {
      setShowAuthAlert(true);
      return;
    }

    if (bookingData.departure_time <= bookingData.arrival_time) {
      setMessage("خطأ: تاريخ المغادرة يجب أن يكون بعد تاريخ الوصول.");
      return;
    }

    if (!/^09\d+$/.test(normalizeDigits(bookingData.phone.trim()))) {
      setMessage("خطأ: رقم الهاتف يجب أن يبدأ بالرمز 09.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const token = getAuthToken();

      // تجهيز مصفوفة الغرف بالشكل الصحيح الذي يتوقعه السيرفر (مع quantity)
      const formattedRooms = bookedRooms.map((r) => {
        let typeVal = (r.rawType || r.type || "").toLowerCase();
        if (typeVal.includes("single") || typeVal.includes("مفردة")) {
          typeVal = "single";
        } else if (typeVal.includes("double") || typeVal.includes("مزدوجة")) {
          typeVal = "double";
        } else if (typeVal.includes("triple") || typeVal.includes("ثلاثية")) {
          typeVal = "triple";
        } else if (typeVal.includes("suite") || typeVal.includes("جناح")) {
          typeVal = "suite";
        } else {
          typeVal = "double";
        }

        return {
          room_id: r.roomId || r.id, // 👈 معرّف الغرفة الأساسي
          type: typeVal, // 👈 نوع الغرفة
          quantity: r.count, // 👈 🔑 العدد المطلوب (الحقل الذي طلبه السيرفر)
          guests_count: r.guestsCount, // 👈 عدد الأشخاص لكل غرفة
        };
      });

      const fullPayload = {
        hotel_id: passedData.hotelId ? Number(passedData.hotelId) : 1,
        guest_full_name: bookingData.full_name,
        guest_phone: normalizeDigits(bookingData.phone),
        check_in_date: bookingData.arrival_time,
        check_out_date: bookingData.departure_time,
        number_of_guests: totalGuestsCount,
        total_price: finalPrice,
        payment_method: "wallet",
        rooms: formattedRooms,
        coupon_code: couponCode.trim() || null,
      };

      await api.post(BOOKING_API_URL, fullPayload, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
      });

      clearBookingFormSession();

      setMessage(
        t(
          "book_now.booking_success",
          "تم تثبيت حجزك بنجاح، وتم استقطاع القيمة من محفظتك الرقمية!",
        ),
      );
      setTimeout(() => navigate("/"), 2500);
    } catch (error) {
      console.error("تفاصيل الخطأ الكاملة من السيرفر:", error.response?.data);
      const errorData = error.response?.data;
      const serverMsg = errorData?.message;

      if (serverMsg) {
        const errMsg =
          typeof serverMsg === "object"
            ? serverMsg[currentLang] || serverMsg.ar || serverMsg.en
            : serverMsg;

        setMessage(`⚠️ ${errMsg}`);
      } else if (errorData?.errors) {
        const firstErrorKey = Object.keys(errorData.errors)[0];
        const errorText = errorData.errors[firstErrorKey][0];
        setMessage(`خطأ في الحقل (${firstErrorKey}): ${errorText}`);
      } else {
        setMessage(
          currentLang === "ar"
            ? "حدث خطأ أثناء معالجة الحجز. يرجى المحاولة مرة أخرى."
            : "An error occurred while processing your booking. Please try again.",
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="booking-page" dir={currentLang === "ar" ? "rtl" : "ltr"}>
      <div className="booking-container">
        <div className="booking-form-section">
          <h2>
            {t("book_now.title", "احجز الآن في {{hotelTitle}}", {
              hotelTitle: hotelNameString,
            })}
          </h2>
          <p className="booking-description">
            {t(
              "book_now.description",
              "قم بملء البيانات الشخصية وتأكيد الدفع من محفظتك لإتمام الحجز بنجاح.",
            )}
          </p>

          <form onSubmit={handleBookingSubmit}>
            <div className="input-group">
              <label>{t("book_now.full_name", "الاسم بالكامل")}</label>
              <input
                type="text"
                name="full_name"
                value={bookingData.full_name}
                onChange={handleChange}
                required
                disabled={!isLoggedIn}
              />
            </div>

            <div className="input-group">
              <label>{t("book_now.phone", "رقم الموبايل")}</label>
              <input
                type="tel"
                name="phone"
                value={bookingData.phone}
                onChange={handleChange}
                pattern="^09[0-9]+$"
                title="يجب أن يبدأ رقم الهاتف بالرمز 09"
                required
                disabled={!isLoggedIn}
              />
            </div>

            <div className="booking-time-row">
              <div className="input-group flex-1">
                <label>{t("book_now.arrival_time", "وقت الوصول")}</label>
                <input
                  type="date"
                  name="arrival_time"
                  min={minArrivalDateStr}
                  value={bookingData.arrival_time}
                  onChange={handleChange}
                  required
                  disabled={!isLoggedIn}
                />
              </div>
              <div className="input-group flex-1">
                <label>{t("book_now.departure_time", "وقت المغادرة")}</label>
                <input
                  type="date"
                  name="departure_time"
                  min={
                    bookingData.arrival_time
                      ? new Date(
                          new Date(bookingData.arrival_time).getTime() +
                            86400000,
                        )
                          .toISOString()
                          .split("T")[0]
                      : minArrivalDateStr
                  }
                  value={bookingData.departure_time}
                  onChange={handleChange}
                  required
                  disabled={!isLoggedIn || !bookingData.arrival_time}
                />
              </div>
            </div>

            <div
              className="input-group"
              style={{
                background: "#f9f9f9",
                padding: "12px",
                borderRadius: "8px",
                border: "1px solid #e0e0e0",
              }}
            >
              <label
                style={{
                  fontWeight: "bold",
                  marginBottom: "8px",
                  display: "block",
                }}
              >
                {t(
                  "book_now.rooms_guests_custom",
                  "عدد الأشخاص لكل غرفة محجوزة:",
                )}
              </label>
              {bookedRooms.map((room, idx) => {
                const typeStr = (room.type || "").toLowerCase();
                const isSingle =
                  typeStr.includes("single") || typeStr.includes("مفردة");
                const maxCap = isSingle ? 1 : typeStr.includes("suite") ? 4 : 2;

                return (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "8px",
                      paddingBottom: "6px",
                      borderBottom: "1px dashed #ddd",
                    }}
                  >
                    <span style={{ fontSize: "0.9rem" }}>
                      {room.type} ({room.count}{" "}
                      {room.count > 1 ? "غرف" : "غرفة"})
                    </span>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <input
                        type="number"
                        min="1"
                        max={maxCap}
                        value={room.guestsCount}
                        disabled={!isLoggedIn || isSingle}
                        onChange={(e) =>
                          handleRoomGuestChange(idx, e.target.value)
                        }
                        style={{
                          width: "60px",
                          padding: "4px",
                          textAlign: "center",
                          borderRadius: "4px",
                          border: "1px solid #ccc",
                          backgroundColor: isSingle ? "#eee" : "#fff",
                        }}
                      />
                      <span style={{ fontSize: "0.8rem", color: "#666" }}>
                        أشخاص
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="input-group coupon-zone">
              <label>{t("book_now.coupon_label", "هل لديك كود خصم؟")}</label>
              <div style={{ display: "flex", gap: "10px" }}>
                <input
                  type="text"
                  placeholder={t(
                    "book_now.coupon_placeholder",
                    "أدخل كود الخصم هنا (مثال: SUMMER10)",
                  )}
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  disabled={isPaid}
                  style={{
                    flex: 1,
                    padding: "10px",
                    borderRadius: "8px",
                    border: "1px solid #ccc",
                    margin: "0",
                  }}
                />
                <button
                  type="button"
                  className="card-btn"
                  onClick={handleApplyCoupon}
                  disabled={isPaid}
                  style={{ width: "auto", padding: "0 20px" }}
                >
                  {t("book_now.apply", "تطبيق")}
                </button>
              </div>
              {couponMessage && (
                <p
                  className="coupon-msg"
                  style={{
                    fontSize: "0.85rem",
                    marginTop: "5px",
                    fontWeight: "bold",
                    color: couponMessage.includes("✓") ? "green" : "red",
                  }}
                >
                  {couponMessage}
                </p>
              )}
            </div>

            <div className="payment-section">
              <label className="payment-label">
                {t(
                  "book_now.payment_label",
                  "الدفع عبر المحفظة الرقمية الآمنة",
                )}
              </label>
              <button
                type="button"
                className={`confirm-payment-btn ${
                  isPaid ? "paid-success" : ""
                }`}
                onClick={handleConfirmPaymentClick}
                disabled={isPaid}
              >
                {isPaid
                  ? t(
                      "book_now.payment_reviewed",
                      "تم مراجعة وتأكيد الفاتورة ✓",
                    )
                  : t("book_now.payment_review_btn", "تأكيد واستعراض الفاتورة")}
              </button>
            </div>

            {message && (
              <p
                className="booking-msg"
                style={{
                  color: message.includes("نجاح") ? "green" : "red",
                  marginTop: "10px",
                  fontWeight: "bold",
                }}
              >
                {message}
              </p>
            )}

            <button
              type="submit"
              className="final-submit-booking-btn"
              disabled={!isFormValid || loading}
            >
              {loading
                ? t("book_now.submitting", "جاري معالجة الحجز...")
                : t("book_now.submit_booking", "تثبيت الحجز النهائي")}
            </button>
          </form>
        </div>

        <div className="images-grid">
          <div className="grid-column">
            <div className="img-box">
              <img src={images.hotel2} alt="" />
            </div>
            <div className="img-box">
              <img src={images.hotel4} alt="" />
            </div>
          </div>
          <div className="grid-column">
            <div className="img-box">
              <img src={images.hotel1} alt="" />
            </div>
            <div className="img-box">
              <img src={images.hotel3} alt="" />
            </div>
          </div>
        </div>
      </div>

      {showInvoice && (
        <div className="invoice-backdrop">
          <div className="invoice-card animate-popup">
            <h3 className="invoice-title">
              {t("book_now.invoice_title", "تفاصيل الفاتورة والدفع")}
            </h3>
            <div
              className="invoice-body"
              style={{ textAlign: currentLang === "ar" ? "right" : "left" }}
            >
              <div className="invoice-row">
                <span>{t("book_now.hotel_selected", "الفندق المختار:")}</span>
                <strong>{hotelNameString}</strong>
              </div>

              <div
                style={{
                  margin: "10px 0",
                  borderBottom: "1px dashed #ccc",
                  paddingBottom: "8px",
                }}
              >
                <span style={{ fontSize: "0.9rem", color: "#666" }}>
                  {t("book_now.rooms_booked", "الغرف المحجوزة وتفاصيلها:")}
                </span>
                {bookedRooms.map((room, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "0.85rem",
                      padding: "4px 0",
                    }}
                  >
                    <span>
                      {room.type} ({room.count} غرف - {room.guestsCount} أشخاص
                      لكل غرفة)
                    </span>
                    <span>{room.count * (room.price || 0)} $</span>
                  </div>
                ))}
              </div>

              <div className="invoice-row">
                <span>{t("book_now.base_price", "السعر الأساسي:")}</span>
                <strong>{passedData.basePrice || 0} $</strong>
              </div>

              {discountAmount > 0 && (
                <div className="invoice-row" style={{ color: "green" }}>
                  <span>
                    {t("book_now.discount_amount", "قيمة الخصم المستقطع:")}
                  </span>
                  <strong>- {discountAmount} $</strong>
                </div>
              )}

              <div
                className="invoice-row"
                style={{
                  borderTop: "2px solid #452805",
                  paddingTop: "8px",
                  marginTop: "8px",
                }}
              >
                <span>
                  {t("book_now.final_amount", "المبلغ النهائي المستحق:")}
                </span>
                <strong
                  className="price-tag"
                  style={{ fontSize: "1.3rem", color: "#452805" }}
                >
                  {finalPrice} $
                </strong>
              </div>
            </div>

            <div className="invoice-actions">
              <button
                className="invoice-confirm-btn"
                onClick={handleConfirmInvoice}
              >
                {t("book_now.invoice_confirm", "موافق، اعتماد الفاتورة")}
              </button>
              <button
                className="invoice-cancel-btn"
                onClick={() => setShowInvoice(false)}
              >
                {t("book_now.cancel", "إلغاء")}
              </button>
            </div>
          </div>
        </div>
      )}

      {showAuthAlert && (
        <div className="invoice-backdrop">
          <div className="invoice-card animate-popup auth-alert-card">
            <div className="alert-icon-warning">⚠️</div>
            <h3 className="invoice-title">
              {t("book_now.auth_required_title", "يجب تسجيل الدخول أولاً")}
            </h3>
            <p className="auth-alert-text">
              {t(
                "book_now.auth_required_desc",
                "عذراً، لا يمكنك إتمام عملية الحجز المالي دون امتلاك حساب مسجل.",
              )}
            </p>
            <div className="invoice-actions">
              <button className="invoice-confirm-btn auth-btn-color">
                <Link to="/إنشاء-حساب" style={{ color: "#fff" }}>
                  {t("book_now.create_account", "إنشاء حساب جديد")}
                </Link>
              </button>
              <button
                className="invoice-cancel-btn"
                onClick={() => navigate("/")}
              >
                {t("book_now.back_home", "العودة للرئيسية")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BookNow;
