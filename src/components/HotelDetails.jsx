import { useNavigate, useParams } from "react-router-dom";
import "../assets/styles/HotelDetails.css";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { images } from "../assets/images.js";
import api from "../api.js";
import { isActiveHotel } from "../utils/hotelVisibility.js";

function HotelDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const currentLang = i18n.language || "ar";

  const [hotel, setHotel] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [roomCounts, setRoomCounts] = useState({});
  const [roomGuests, setRoomGuests] = useState({});
  const [loading, setLoading] = useState(true);

  const getRoomMaxCapacity = (room) => {
    if (room.capacity) return room.capacity;
    const typeStr = (room.type?.value || room.type || "").toLowerCase();
    if (typeStr.includes("single") || typeStr.includes("مفردة")) return 1;
    if (typeStr.includes("double") || typeStr.includes("مزدوجة")) return 2;
    if (typeStr.includes("triple") || typeStr.includes("ثلاثية")) return 3;
    if (typeStr.includes("suite") || typeStr.includes("جناح")) return 4;
    return 2;
  };

  const getDefaultRoomImage = (room) => {
    const typeStr = (room.type?.value || room.type || "").toLowerCase();

    if (typeStr.includes("deluxe") || typeStr.includes("ديلوكس")) {
      return images.deluxe || images.sheratonHotel;
    } else if (typeStr.includes("suite") || typeStr.includes("جناح")) {
      return images.suite || images.sheratonHotel;
    } else if (typeStr.includes("single") || typeStr.includes("مفردة")) {
      return images.oneperson || images.sheratonHotel;
    } else if (typeStr.includes("double") || typeStr.includes("مزدوجة")) {
      return images.twopersons || images.sheratonHotel;
    }

    return images.sheratonHotel;
  };

  useEffect(() => {
    const fetchHotelAndRooms = async () => {
      try {
        setLoading(true);
        let rawData = null;
        try {
          const hotelRes = await api.get(`/hotels/${id}`);
          rawData = hotelRes.data.data || hotelRes.data;
        } catch {
          const listRes = await api.get(`/hotels`);
          const hotelsList = listRes.data.data || listRes.data || [];
          rawData = hotelsList.find((h) => String(h.id) === String(id));
        }

        if (!rawData) {
          throw new Error("Hotel not found");
        }

        if (!isActiveHotel(rawData)) {
          navigate("/all-hotels", { replace: true });
          return;
        }

        const addressText =
          (typeof rawData.address === "object"
            ? rawData.address[currentLang] || rawData.address?.ar
            : rawData.address) || "";

        const cityName =
          (typeof rawData.city?.name === "object"
            ? rawData.city.name[currentLang] || rawData.city.name?.ar
            : rawData.city?.name) || "";

        const locationTextStr =
          addressText && cityName
            ? `${addressText}, ${cityName}`
            : addressText || cityName;

        const titleText =
          (typeof rawData.name === "object"
            ? rawData.name[currentLang] || rawData.name?.ar
            : rawData.name) || t("hotelDetails.noName", "اسم غير متوفر");

        const descText =
          (typeof rawData.description === "object"
            ? rawData.description[currentLang] || rawData.description?.ar
            : rawData.description) ||
          t(
            "hotelDetails.noDescription",
            "لا يوجد وصف متوفر حالياً لهذا الفندق.",
          );

        const formattedServices =
          rawData.services && rawData.services.length > 0
            ? rawData.services.map((service) => {
                if (typeof service.name === "object") {
                  return service.name[currentLang] || service.name?.ar || "";
                }
                return service.name || service;
              })
            : [];

        setHotel({
          id: rawData.id,
          title: titleText,
          stars: rawData.star_rating || 5,
          image: rawData.cover_image || rawData.image || images.sheratonHotel,
          services: formattedServices,
          locationText: locationTextStr,
          description: descText,
          rawDataOriginal: rawData,
        });

        try {
          const roomsRes = await api
            .get(`/hotels/${id}/rooms`)
            .catch(() => api.get(`/rooms`));
          const roomsData = roomsRes.data.data || roomsRes.data || [];

          const hotelRooms = Array.isArray(roomsData)
            ? roomsData.filter(
                (room) =>
                  !room.hotel ||
                  room.hotel.id === Number(id) ||
                  room.hotel_id === Number(id),
              )
            : [];

          const groupedRoomsMap = {};

          hotelRooms.forEach((room) => {
            const typeVal = room.type?.value || room.type || "default";
            if (!groupedRoomsMap[typeVal]) {
              groupedRoomsMap[typeVal] = {
                ...room,
                capacity: getRoomMaxCapacity(room),
                available_rooms: 0,
                roomsList: [],
              };
            }

            if (room.status === "available" || !room.status) {
              groupedRoomsMap[typeVal].available_rooms += 1;
              groupedRoomsMap[typeVal].roomsList.push(room.id);
            }
          });

          setRooms(Object.values(groupedRoomsMap));
        } catch (err) {
          console.error("Error fetching rooms:", err);
          setRooms([]);
        }
      } catch (error) {
        console.error("Error fetching hotel details:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchHotelAndRooms();
  }, [id, currentLang, navigate, t]);

  useEffect(() => {
    if (hotel && hotel.rawDataOriginal) {
      const rawData = hotel.rawDataOriginal;
      const titleText =
        rawData.name?.[currentLang] || rawData.name?.ar || hotel.title;
      const addressText =
        rawData.address?.[currentLang] || rawData.address?.ar || "";
      const cityName =
        rawData.city?.name?.[currentLang] || rawData.city?.name?.ar || "";
      const locationTextStr =
        addressText && cityName
          ? `${addressText}, ${cityName}`
          : addressText || cityName;
      const descText =
        rawData.description?.[currentLang] ||
        rawData.description?.ar ||
        hotel.description;
      const formattedServices =
        rawData.services?.map((service) => {
          if (typeof service.name === "object") {
            return service.name[currentLang] || service.name?.ar || "";
          }
          return service.name || service;
        }) || [];

      setHotel((prev) => ({
        ...prev,
        title: titleText,
        locationText: locationTextStr,
        description: descText,
        services: formattedServices,
      }));
    }
  }, [currentLang]);

  const handleRoomCountChange = (room, delta, maxAvailable) => {
    const roomKey = room.id;
    setRoomCounts((prev) => {
      const current = prev[roomKey] || 0;
      let updated = current + delta;

      if (updated < 0) updated = 0;
      const limit = maxAvailable !== undefined ? maxAvailable : 10;
      if (updated > limit) {
        updated = limit;
        alert(
          t(
            "hotelDetails.alerts.maxLimitReached",
            currentLang === "ar"
              ? `عذراً، الحد المتاح لهذه الغرفة هو ${limit} غرف فقط.`
              : `Sorry, the maximum available limit for this room is only ${limit} rooms.`,
          ),
        );
      }

      if (updated > 0) {
        setRoomGuests((gPrev) => ({
          ...gPrev,
          [roomKey]: gPrev[roomKey] || 1,
        }));
      }

      return { ...prev, [roomKey]: updated };
    });
  };

  const handleGuestCountChange = (room, val) => {
    const roomKey = room.id;
    const maxCap = room.capacity || 2;
    let num = parseInt(val) || 1;

    if (num < 1) num = 1;
    if (num > maxCap) {
      num = maxCap;
      alert(
        currentLang === "ar"
          ? `عذراً، هذه الغرفة تسع حتى ${maxCap} أشخاص كحد أقصى.`
          : `Sorry, this room accommodates up to ${maxCap} guests maximum.`,
      );
    }

    setRoomGuests((prev) => ({
      ...prev,
      [roomKey]: num,
    }));
  };

  const handleBookingRedirect = (e) => {
    e.preventDefault();

    const selectedRooms = [];
    let totalPrice = 0;

    rooms.forEach((room) => {
      const roomKey = room.id;
      const count = roomCounts[roomKey] || 0;

      if (count > 0) {
        const roomTypeName =
          room.type?.label?.[currentLang] ||
          room.type?.label?.ar ||
          room.type?.value ||
          (currentLang === "ar" ? "غرفة" : "Room");
        const roomPrice = parseFloat(room.price_per_night || 0);
        const guestsPerRoom = roomGuests[roomKey] || 1;

        selectedRooms.push({
          roomId: room.id,
          roomsList: room.roomsList || [],
          roomNumber: room.room_number,
          type: roomTypeName,
          count: count,
          guestsCount: guestsPerRoom,
          price: roomPrice,
        });
        totalPrice += count * roomPrice;
      }
    });

    if (selectedRooms.length === 0) {
      alert(
        t(
          "hotelDetails.alerts.selectRoom",
          currentLang === "ar"
            ? "يرجى اختيار غرفة واحدة على الأقل قبل المتابعة للحجز."
            : "Please select at least one room before proceeding to booking.",
        ),
      );
      return;
    }

    navigate(`/hotel/${id}/book-now`, {
      state: {
        hotelId: id,
        hotelTitle: hotel.title,
        rooms: selectedRooms,
        basePrice: totalPrice,
      },
    });
  };

  if (loading || !hotel) {
    return (
      <div style={{ textAlign: "center", padding: "50px", fontSize: "1.2rem" }}>
        {t(
          "hotelDetails.loading",
          currentLang === "ar"
            ? "جاري تحميل تفاصيل الفندق..."
            : "Loading hotel details...",
        )}
      </div>
    );
  }

  const { title, image, stars, services, locationText, description } = hotel;
  const contact = hotel.rawDataOriginal?.contact || {};
  const phone = contact.phone || "";
  const phoneHref = phone.replace(/[^\d+]/g, "");
  const email = contact.email || "";
  const facebook = contact.facebook || "";
  const instagram = contact.instagram || "";

  return (
    <div
      className="hotel-page-wrapper"
      dir={currentLang === "ar" ? "rtl" : "ltr"}
    >
      <div className="hotel-main-grid">
        {/* العمود الأول (الأيمن): شبكة الغرف */}
        <div className="rooms-section-column">
          <div className="rooms-grid-layout">
            {rooms.length > 0 ? (
              rooms.map((room) => {
                const roomName =
                  room.type?.label?.[currentLang] ||
                  room.type?.label?.ar ||
                  room.type?.value ||
                  (currentLang === "ar" ? "غرفة" : "Room");
                const roomPrice = room.price_per_night || "0";
                const currentCount = roomCounts[room.id] || 0;
                const currentGuests = roomGuests[room.id] || 1;
                const maxAvailableRooms = room.available_rooms;

                const roomImageSrc =
                  room.cover_image || room.image || getDefaultRoomImage(room);

                return (
                  <div className="room-card-item" key={room.id}>
                    <img
                      src={roomImageSrc}
                      alt={roomName}
                      className="room-card-img"
                    />
                    <div className="room-card-body">
                      <div className="room-card-header">
                        <span className="room-card-title">{roomName}</span>
                        <span className="room-card-price" dir="ltr">
                          {roomPrice} <span>$</span>
                        </span>
                      </div>

                      <div className="room-counter-wrapper">
                        <span className="counter-label">
                          {t(
                            "hotelDetails.rooms.count",
                            currentLang === "ar"
                              ? "عدد الغرف المستأجرة:"
                              : "Rented Rooms Count:",
                          )}
                        </span>
                        <div className="counter-action-row">
                          <button
                            type="button"
                            onClick={() =>
                              handleRoomCountChange(room, -1, maxAvailableRooms)
                            }
                          >
                            -
                          </button>
                          <input type="text" readOnly value={currentCount} />
                          <button
                            type="button"
                            onClick={() =>
                              handleRoomCountChange(room, 1, maxAvailableRooms)
                            }
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {currentCount > 0 && (
                        <div
                          className="room-counter-wrapper"
                          style={{ marginTop: "6px" }}
                        >
                          <span className="counter-label">
                            {t(
                              "hotelDetails.rooms.guestsPerRoom",
                              currentLang === "ar"
                                ? "عدد الأشخاص لكل غرفة:"
                                : "Guests per Room:",
                            )}
                          </span>
                          <div className="counter-action-row">
                            <button
                              type="button"
                              onClick={() =>
                                handleGuestCountChange(room, currentGuests - 1)
                              }
                            >
                              -
                            </button>
                            <input type="text" readOnly value={currentGuests} />
                            <button
                              type="button"
                              onClick={() =>
                                handleGuestCountChange(room, currentGuests + 1)
                              }
                            >
                              +
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <p>
                {t(
                  "hotelDetails.noRooms",
                  currentLang === "ar"
                    ? "لا توجد غرف متاحة حالياً."
                    : "No rooms available currently.",
                )}
              </p>
            )}
          </div>

          {rooms.length > 0 && (
            <div className="booking-action-container">
              <button
                type="button"
                className="final-book-btn"
                onClick={handleBookingRedirect}
              >
                {t(
                  "hotelDetails.proceedToBooking",
                  currentLang === "ar" ? "احجز الآن" : "Book Now",
                )}
              </button>
              <button
                type="button"
                className="final-back-btn"
                onClick={() => navigate(-1)}
              >
                {t("hotelDetails.back", currentLang === "ar" ? "عودة" : "Back")}
              </button>
            </div>
          )}
        </div>

        {/* الفاصل العمودي */}
        <div className="vertical-grid-divider"></div>

        {/* العمود الثاني (الأوسط): الخدمات، الموقع، ووسائل التواصل */}
        <div className="details-info-column">
          <div className="services-list-container">
            <h3>
              {t(
                "hotelDetails.servicesTitle",
                currentLang === "ar"
                  ? "الخدمات المتوفرة :"
                  : "Available Services:",
              )}
            </h3>
            {services && services.length > 0 ? (
              <ul>
                {services.map((service, index) => (
                  <li key={index}>{service}</li>
                ))}
              </ul>
            ) : (
              <p>
                {t(
                  "hotelDetails.noServices",
                  currentLang === "ar"
                    ? "لا توجد خدمات متوفرة."
                    : "No services available.",
                )}
              </p>
            )}
          </div>

          <div className="horizontal-section-divider"></div>

          <div className="location-info-container">
            <h3>
              {t(
                "hotelDetails.locationTitle",
                currentLang === "ar" ? "الموقع :" : "Location:",
              )}
            </h3>
            <p>{locationText}</p>
          </div>

          <div className="social-media-channels">
            <a
              href={facebook || undefined}
              className="social-channel-link"
              target={facebook ? "_blank" : undefined}
              rel={facebook ? "noreferrer" : undefined}
              aria-label={facebook || "Facebook"}
            >
              <span>Facebook</span>
              <div
                className="channel-icon-circle"
                style={{ backgroundColor: "#1877f2" }}
              >
                f
              </div>
            </a>
            <a
              href={instagram || undefined}
              className="social-channel-link"
              target={instagram ? "_blank" : undefined}
              rel={instagram ? "noreferrer" : undefined}
              aria-label={instagram || "Instagram"}
            >
              <span>Instagram</span>
              <div
                className="channel-icon-circle"
                style={{
                  background:
                    "radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285AEB 90%)",
                }}
              >
                ◎
              </div>
            </a>
            <a
              href={email ? `mailto:${email}` : undefined}
              className="social-channel-link"
              aria-label={email || "Email"}
            >
              <span>{email || "Email"}</span>
              <div
                className="channel-icon-circle"
                style={{ backgroundColor: "#d44638" }}
              >
                @
              </div>
            </a>
            <a
              href={phone ? `tel:${phoneHref}` : undefined}
              className="social-channel-link phone-channel-link"
              aria-label={phone || "Phone"}
            >
              <span>{phone || "Phone"}</span>
              <div
                className="channel-icon-circle"
                style={{ backgroundColor: "#11a12b" }}
              >
                +
              </div>
            </a>
          </div>
        </div>

        {/* الفاصل العمودي */}
        <div className="vertical-grid-divider"></div>

        {/* العمود الثالث (الأيسر): الواجهة التعريفية للفندق */}
        <div className="hotel-showcase-column">
          <div className="main-image-wrapper" style={{ position: "relative" }}>
            <img src={image} alt={title} className="showcase-img" />

            {/* شارة النجمة ورقم التقييم المطابقة للصورة */}
            <div className="rating-star-badge-svg">
              <svg viewBox="0 0 24 24" fill="#FFC107">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
              <span>{stars}</span>
            </div>
          </div>

          <div className="showcase-text-content">
            <h2 className="showcase-tagline">{title}</h2>
            <p className="showcase-description">{description}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default HotelDetails;
