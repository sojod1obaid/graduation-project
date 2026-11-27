// ============================================================
// Nuzul Platform - Manager Dashboard JavaScript
// للمدير: يظهر بيانات فنادقه (ممكن يملك أكتر من فندق واحد عبر owner_id)
// مع دعم الترجمة الكامل (عربي/إنجليزي)
// ============================================================

window.API_CONFIG = {
  baseUrl: (
    localStorage.getItem("apiBaseUrl") ||
    "https://seashell-yak-446971.hostingersite.com/api"
  ).replace(/\/+$/, ""),
};

function formatApiError(payload) {
  var detail = payload && (payload.errors || payload.error || payload.detail);
  if (!detail && payload) detail = payload.message;
  if (typeof detail === "string") return detail;
  if (detail && typeof detail === "object") {
    return Object.keys(detail)
      .map(function (key) {
        var value = detail[key];
        var messages = Array.isArray(value)
          ? value
              .map(function (item) {
                return item && typeof item === "object"
                  ? JSON.stringify(item)
                  : String(item);
              })
              .join(", ")
          : value && typeof value === "object"
            ? JSON.stringify(value)
            : String(value);
        return key + ": " + messages;
      })
      .join(" | ");
  }
  return "Request failed";
}

function normalizeOptionalUrl(value) {
  var url = String(value || "").trim();
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : "https://" + url;
}

window.apiRequest = async function (endpoint, options) {
  var baseUrl = (
    localStorage.getItem("apiBaseUrl") ||
    window.API_CONFIG.baseUrl ||
    "https://seashell-yak-446971.hostingersite.com/api"
  ).replace(/\/+$/, "");
  var url =
    endpoint && endpoint.startsWith("http")
      ? endpoint
      : baseUrl + (endpoint.startsWith("/") ? endpoint : "/" + endpoint);
  var requestOptions = Object.assign(
    {
      headers: {},
    },
    options || {},
  );

  var token = localStorage.getItem("token");
  requestOptions.headers = Object.assign(
    {
      Accept: "application/json",
    },
    requestOptions.headers || {},
  );

  if (token) {
    requestOptions.headers.Authorization = "Bearer " + token;
  }

  if (
    requestOptions.body &&
    typeof requestOptions.body !== "string" &&
    !(requestOptions.body instanceof FormData)
  ) {
    requestOptions.headers["Content-Type"] =
      requestOptions.headers["Content-Type"] || "application/json";
    requestOptions.body = JSON.stringify(requestOptions.body);
  }

  var response = await fetch(url, requestOptions);
  var rawText = await response.text();
  var payload = null;

  try {
    payload = rawText ? JSON.parse(rawText) : null;
  } catch (error) {
    payload = rawText;
  }

  if (!response.ok) {
    throw new Error(formatApiError(payload));
  }

  var method = String(requestOptions.method || "GET").toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].indexOf(method) !== -1) {
    clearTimeout(window.__dashboardRefreshTimer);
    window.__dashboardRefreshTimer = setTimeout(function () {
      if (typeof window.refreshDashboardData === "function") {
        Promise.resolve(window.refreshDashboardData(true)).then(function () {
          if (typeof window.refreshCurrentContent === "function") {
            window.refreshCurrentContent();
          }
        });
      }
    }, 300);
  }

  return payload;
};

window.loadProfileFromApi = async function () {
  var response = await window.apiRequest("/profile", { method: "GET" });
  var user = response && response.data && response.data.user;
  if (!user) throw new Error("Profile data was not found");

  var fullName = user.full_name || user.name || "";
  var email = user.email || "";
  var userName = document.getElementById("userName");
  if (userName && fullName) userName.textContent = fullName;
  if (fullName) localStorage.setItem("userName", fullName);
  if (email) localStorage.setItem("userEmail", email);
  return user;
};

function normalizeServiceValue(rawService) {
  if (!rawService) return "";

  var value = "";
  if (typeof rawService === "string") value = rawService;
  else if (rawService.name)
    value = rawService.name.en || rawService.name.ar || "";
  else if (rawService.value) value = rawService.value;
  else if (rawService.id) value = String(rawService.id);

  value = value.toLowerCase();

  if (value.indexOf("wifi") !== -1) return "wifi";
  if (value.indexOf("parking") !== -1) return "parking";
  if (value.indexOf("restaurant") !== -1) return "restaurant";
  if (value.indexOf("breakfast") !== -1) return "breakfast";
  if (value.indexOf("pool") !== -1) return "pool";
  if (value.indexOf("spa") !== -1) return "spa";
  if (value.indexOf("airport") !== -1) return "airportTransfer";
  if (value.indexOf("gym") !== -1) return "gym";
  if (value.indexOf("delivery") !== -1) return "delivery";
  if (
    value.indexOf("room service") !== -1 ||
    value.indexOf("room_service") !== -1
  )
    return "room_service";
  if (value.indexOf("cafe") !== -1) return "cafe";
  if (value.indexOf("buffet") !== -1) return "buffet";
  if (value.indexOf("wedding") !== -1) return "wedding";
  if (value.indexOf("meeting") !== -1) return "meeting";
  if (value.indexOf("nursery") !== -1) return "nursery";
  if (value.indexOf("24/7") !== -1 || value.indexOf("247") !== -1) return "247";
  return value.replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
}

function normalizeHotelApiData(h) {
  var hotel = h || {};
  var cityName =
    hotel.city && hotel.city.name ? hotel.city.name : { ar: "", en: "" };
  var addressObj = hotel.address || hotel.location || { ar: "", en: "" };
  var contactObj = hotel.contact || {};
  var services = Array.isArray(hotel.services)
    ? hotel.services
        .map(function (s) {
          return normalizeServiceValue(s);
        })
        .filter(Boolean)
    : [];

  return {
    id: Number(hotel.id || 0),
    owner_id: Number(
      hotel.owner?.id ||
        hotel.owner_id ||
        hotel.manager_id ||
        hotel.user_id ||
        0,
    ),
    name: hotel.name || {
      ar: hotel.name_ar || "",
      en: hotel.name_en || hotel.name_ar || "",
    },
    city_id: Number(hotel.city_id || (hotel.city && hotel.city.id) || 0),
    city: {
      ar: cityName.ar || hotel.city_ar || hotel.city || "",
      en: cityName.en || hotel.city_en || hotel.city || "",
    },
    location: {
      ar:
        typeof addressObj === "string"
          ? addressObj
          : addressObj.ar || hotel.address_ar || "",
      en:
        typeof addressObj === "string"
          ? addressObj
          : addressObj.en || hotel.address_en || hotel.address_ar || "",
    },
    description: hotel.description || {
      ar: hotel.description_ar || "",
      en: hotel.description_en || hotel.description_ar || "",
    },
    rating: Number(hotel.star_rating || hotel.rating || 0),
    status: hotel.is_active === false ? "inactive" : "active",
    image:
      hotel.image ||
      hotel.cover_image ||
      (Array.isArray(hotel.images) && hotel.images[0]
        ? hotel.images[0].url
        : "") ||
      "https://placehold.co/600x400/EEDEB4/583E1E?text=Hotel",
    imageRecords: Array.isArray(hotel.images)
      ? hotel.images.map(function (img) {
          return {
            id:
              img && (img.id || img.image_id)
                ? Number(img.id || img.image_id)
                : null,
            url:
              img && (img.url || img.image_url)
                ? img.url || img.image_url
                : img,
          };
        })
      : hotel.image
        ? [{ id: null, url: hotel.image }]
        : [],
    images: Array.isArray(hotel.images)
      ? hotel.images.map(function (img) {
          return img && img.url ? img.url : img;
        })
      : hotel.image
        ? [hotel.image]
        : [],
    services: services,
    contacts: {
      facebook:
        contactObj.facebook || hotel.facebook || hotel.facebook_url || "",
      instagram:
        contactObj.instagram || hotel.instagram || hotel.instagram_url || "",
      phone: contactObj.phone || hotel.phone || "",
      email: contactObj.email || hotel.email || "",
    },
  };
}

function normalizeRoomApiData(r) {
  var room = r || {};
  var rawType = room.type || room.room_type || room.roomType || "single";
  var typeValue =
    typeof rawType === "object"
      ? rawType.value || rawType.key || rawType.en || rawType.ar || "single"
      : rawType;
  var typeLabel =
    room.type && room.type.label
      ? room.type.label
      : { ar: typeValue, en: typeValue };
  var firstImage = Array.isArray(room.images) ? room.images[0] : "";
  var image =
    room.image_url ||
    room.cover_image ||
    room.image ||
    (firstImage && (firstImage.url || firstImage.path || firstImage)) ||
    "https://placehold.co/600x400/EEDEB4/583E1E?text=Room";

  return {
    id: Number(room.id || 0),
    hotel_id: Number(room.hotel_id || (room.hotel && room.hotel.id) || 0),
    room_number: room.room_number || room.number || "N/A",
    type: typeValue,
    typeLabel: typeLabel,
    price_per_night: Number(room.price_per_night || 0),
    capacity: Number(room.capacity || 0),
    status: room.status || "available",
    image: image,
  };
}

function normalizeReviewApiData(r) {
  var review = r || {};
  var user = review.user || {};
  var hotel = review.hotel || {};
  var booking = review.booking || {};
  var guestName =
    review.guest_name || review.guest || user.full_name || user.name || "Guest";
  var comment = review.comment || review.review || "";
  var hotelName = hotel.name || review.hotel_name || "";

  return {
    id: Number(review.id || 0),
    hotel_id: Number(review.hotel_id || hotel.id || 0),
    booking_id: Number(review.booking_id || booking.id || 0),
    user: {
      id: Number(user.id || review.user_id || 0),
      full_name: user.full_name || user.name || "",
      email: user.email || "",
    },
    guest:
      typeof guestName === "string"
        ? { ar: guestName, en: guestName }
        : { ar: guestName.ar || "", en: guestName.en || guestName.ar || "" },
    comment:
      typeof comment === "string"
        ? { ar: comment, en: comment }
        : { ar: comment.ar || "", en: comment.en || comment.ar || "" },
    rating: Number(review.rating || 0),
    hotel:
      typeof hotelName === "string"
        ? { ar: hotelName, en: hotelName }
        : hotelName && (hotelName.ar || hotelName.en)
          ? {
              ar: hotelName.ar || hotelName.en || "",
              en: hotelName.en || hotelName.ar || "",
            }
          : { ar: "", en: "" },
    hotel_name:
      typeof hotelName === "string"
        ? hotelName
        : hotelName
          ? hotelName.en || hotelName.ar
          : "",
    hotel_id: Number(review.hotel_id || hotel.id || 0),
    date:
      review.date ||
      review.review_date ||
      review.created_at ||
      review.created ||
      "",
    created_at: review.created_at || review.created || "",
    updated_at: review.updated_at || review.updated || "",
  };
}

function normalizeBookingApiData(b) {
  var booking = b || {};
  var user = booking.user || {};
  var guest = booking.guest || {};
  var hotel = booking.hotel || {};
  var roomList = Array.isArray(booking.rooms) ? booking.rooms : [];

  var guestName = guest.full_name || user.full_name || user.name || "Guest";

  return {
    id: Number(booking.id || 0),
    user: {
      id: Number(user.id || booking.user_id || 0),
      full_name: user.full_name || user.name || "",
      email: user.email || "",
    },
    guest: {
      ar: guest.full_name || guestName || "ضيف",
      en: guest.full_name || guestName || "Guest",
    },
    guest_full_name: guest.full_name || guestName || null,
    guest_phone: guest.phone || null,
    hotel:
      hotel && hotel.name
        ? {
            ar: hotel.name.ar || hotel.name || "",
            en: hotel.name.en || hotel.name || "",
          }
        : { ar: "", en: "" },
    hotel_id: Number(hotel.id || booking.hotel_id || 0),
    hotel_image: hotel.image_url || "",
    rooms: roomList.map(function (room) {
      return {
        id: Number(room.id || 0),
        room_number: room.room_number || "",
        type:
          room.type && room.type.value
            ? room.type.value
            : room.type || "single",
        price_per_night: Number(room.price_per_night || 0),
      };
    }),
    check_in_date: booking.check_in_date || booking.check_in || "",
    check_out_date: booking.check_out_date || booking.check_out || "",
    number_of_guests: Number(
      booking.number_of_guests || booking.guests_count || 1,
    ),
    status: booking.status || "pending",
    total_price: Number(booking.total_price || booking.amount || 0),
    discount_amount: Number(booking.discount_amount || 0),
    final_price: Number(
      booking.final_price || booking.total_price || booking.amount || 0,
    ),
    payment_method: booking.payment_method || "cash",
    coupon_id: booking.coupon_id || null,
    created_at: booking.created_at || booking.created || "",
  };
}

function normalizeBookingCreatePayload(payload) {
  var data = payload || {};
  var rawRooms = Array.isArray(data.rooms) ? data.rooms : [];

  var normalizedRooms = rawRooms.map(function (room) {
    var roomEntry = room || {};
    var roomType =
      roomEntry.type || roomEntry.room_type || roomEntry.roomType || "single";
    var quantity = Number(
      roomEntry.quantity || roomEntry.qty || roomEntry.count || 1,
    );

    return {
      type: String(roomType),
      quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
    };
  });

  if (!normalizedRooms.length) {
    var fallbackType = data.room_type || data.roomType || "single";
    var fallbackQty = Number(data.quantity || data.qty || 1);
    normalizedRooms.push({
      type: String(fallbackType),
      quantity:
        Number.isFinite(fallbackQty) && fallbackQty > 0 ? fallbackQty : 1,
    });
  }

  return {
    hotel_id: Number(data.hotel_id || data.hotelId || 0),
    guest_full_name:
      data.guest_full_name || data.guestName || data.guest_name || "",
    guest_phone: data.guest_phone || data.guestPhone || data.phone || "",
    rooms: normalizedRooms,
    check_in_date: data.check_in_date || data.checkIn || "",
    check_out_date: data.check_out_date || data.checkOut || "",
    number_of_guests: Number(
      data.number_of_guests ||
        data.numberOfGuests ||
        data.guests_count ||
        data.guestsCount ||
        1,
    ),
    payment_method: data.payment_method || data.paymentMethod || "cash",
  };
}

window.createBooking = async function (payload) {
  var body = normalizeBookingCreatePayload(payload);

  if (!body.hotel_id) {
    throw new Error("Hotel is required");
  }
  if (!body.guest_full_name) {
    throw new Error("Guest name is required");
  }
  if (!body.check_in_date || !body.check_out_date) {
    throw new Error("Check-in and check-out dates are required");
  }

  return window.apiRequest("/bookings", {
    method: "POST",
    body: body,
  });
};

// ============================================================
// الفكرة 1: الترجمة الشاملة
// ============================================================
window.LANG = {
  en: {
    langText: "EN",
    navTitle: "Nuzul",
    sidebarTitle: "Nuzul",
    menuDashboard: "Dashboard",
    menuHotels: "Hotels",
    menuBookings: "Bookings",
    menuReviews: "Reviews",
    menuRooms: "Rooms",
    menuProfile: "Profile",
    menuLogout: "Logout",
    profileTitle: "My Profile",
    profileFullNameLabel: "Full Name",
    profileEmailLabel: "Email Address",
    profileDangerZoneTitle: "Delete Account",
    profileDeleteConfirmLabel: "Enter your password to confirm",
    profileDeleteAccountBtnText: "Delete My Account",
    profileCancel: "Close",
    confirmDeleteAccount: "Are you sure you want to delete your account?",
    enterPasswordToDelete: "Enter your password to confirm",
    userName: "Alexander Pierce",
    pageTitle: "Nuzul - Manager Dashboard",
    myHotel: "My Hotel",
    myBookings: "My Bookings",
    myRevenue: "My Revenue",
    monthlyGrowth: "My Bookings Growth",
    jan: "Jan",
    feb: "Feb",
    mar: "Mar",
    apr: "Apr",
    may: "May",
    jun: "Jun",
    allStatus: "All Status",
    active: "Active",
    inactive: "Inactive",
    allCities: "All Cities",
    previous: "Previous",
    next: "Next",
    page: "Page",
    of: "of",
    showing: "Showing",
    hotels: "hotels",
    noHotels: "No hotels found",
    hash: "#",
    image: "Image",
    hotelName: "Hotel Name",
    city: "City",
    rooms: "Rooms",
    rating: "Rating",
    status: "Status",
    actions: "Actions",
    searchPlaceholder: "Search by hotel name or city...",
    searchByHotel: "Search by guest name...",
    bookingsManagement: "My Bookings",
    guestName: "Guest Name",
    hotel: "Hotel",
    checkIn: "Check In",
    checkOut: "Check Out",
    amount: "Amount",
    paymentMethod: "Payment Method",
    statusLabel: "Status",
    confirmed: "Confirmed",
    cancelled: "Cancelled",
    pending: "Pending",
    completed: "Completed",
    finished: "Finished",
    bookingCancelled: "Booking cancelled successfully!",
    cancelFeeLabel: "Cancellation fee",
    confirmDeleteBooking: "Confirm booking cancellation",
    daysRemaining: "Days remaining",
    refundAmount: "Refund amount",
    day: "day(s)",
    confirmCancelBooking: "Are you sure you want to cancel this booking?",
    noNotificationsYet: "No notifications yet",
    newRoom: "New Room",
    noBookings: "No bookings found",
    editBooking: "Edit Booking",
    cancelBooking: "Cancel",
    updateBooking: "Update Booking",
    enterGuestName: "Enter guest name",
    reviewsRatings: "My Reviews",
    guest: "Guest",
    comment: "Comment",
    reply: "Reply",
    date: "Date",
    noReviews: "No reviews found",
    noReply: "No reply yet",
    approved: "Approved",
    pendingReview: "Pending",
    editHotelTitle: "Edit My Hotel",
    hotelNameLabel: "Hotel Name",
    hotelCityLabel: "City",
    hotelRatingLabel: "Rating",
    hotelImageLabel: "Image",
    hotelLocationLabel: "Location ",
    hotelServicesLabel: "Services Available",
    hotelContactLabel: "Contact Links",
    editHotelCancel: "Cancel",
    editHotelSave: "Update Hotel",
    editBookingTitle: "Edit Booking",
    bookingHotelLabel: "Hotel",
    bookingCheckInLabel: "Check In",
    bookingCheckOutLabel: "Check Out",
    bookingRoomsLabel: "Rooms",
    bookingAmountLabel: "Amount ($)",
    bookingPaymentLabel: "Payment Method",
    bookingStatusLabel: "Status",
    bookingCancel: "Cancel",
    bookingSave: "Update Booking",
    bookingGuestLabel: "Guest Name",
    notificationSettings: "Notifications",
    markAllRead: "Mark all as read",
    viewAllNotif: "View all notifications",
    newMessage: "New message",
    friendRequest: "Friend request",
    newReport: "New report",
    youHave3Unread: "You have 3 unread messages",
    alexanderSentRequest: "Alexander sent you a request",
    monthlyReportReady: "Monthly report is ready",
    fiveMinAgo: "5 min ago",
    oneHourAgo: "1 hour ago",
    yesterday: "Yesterday",
    notif_hotel_added: "New hotel has been added successfully",
    notif_booking_created: "New booking has been created",
    notif_booking_cancelled: "A booking has been cancelled",
    justNow: "Just now",
    newBooking: "New Booking",
    cancelledBooking: "Cancelled Booking",
    newHotel: "New Hotel",
    newReview: "New Review",
    payment_cash: "Cash",
    payment_credit_card: "Credit Card",
    payment_wallet: "Wallet",
    service_room_service: "Room Service",

    service_wifi: "WiFi",
    service_delivery: "Delivery",
    service_gym: "Gym",
    service_airportTransfer: "Airport Transfer",
    service_nursery: "Nursery",
    service_spa: "Spa",
    service_cafe: "Cafe",
    service_restaurant: "Restaurant",
    service_buffet: "Buffet",
    service_wedding: "Wedding Hall",
    service_meeting: "Meeting Room",
    service_parking: "Parking",
    service_pool: "Pool",
    service_247: "24/7 Service",
    alertTitle: "Alert",
    alertOk: "OK",
    confirmTitle: "Confirmation",
    confirmYes: "Yes",
    confirmNo: "No",
    confirmDelete: "Are you sure you want to delete this item?",
    confirmLogout: "Are you sure you want to logout?",
    successTitle: "Success",
    hotelUpdated: "Hotel updated successfully!",
    bookingUpdated: "Booking updated successfully!",
    hotelDeleted: "Hotel deleted successfully!",
    bookingDeleted: "Booking deleted successfully!",
    validationError: "Please fill in all fields correctly (rating 1-5)",
    errorOccurred: "An error occurred. Please try again.",
    hotelNotFound: "Hotel not found",
    roomNotFound: "Room not found!",
    bookingNotFound: "Booking not found!",
    enterHotelName: "Please enter hotel name",
    enterGuestName: "Please enter guest name",
    enterFullName: "Please enter full name",
    enterValidEmail: "Please enter a valid email",
    enterPasswordMin6: "Password must be at least 6 characters",
    passwordsNotMatch: "Passwords do not match!",
    invalidDiscount: "Invalid discount code!",
    selectHotel: "Please select a hotel",
    enterReply: "Please enter a reply",
    uploadFailed: "Failed to upload image, please try again",
    maxImagesError: "You can upload maximum 5 images",

    // نصوص placeholders
    editHotelNameArPlaceholder: "Enter hotel name in Arabic",
    editHotelNameEnPlaceholder: "Enter hotel name in English",
    hotelRatingPlaceholder: "4.0",
    editHotelLocationPlaceholder: "e.g. Damascus - Al-Qabban Street",
    editFacebookPlaceholder: "Facebook link",
    editInstagramPlaceholder: "Instagram link",
    editPhonePlaceholder: "Phone number",
    editEmailPlaceholder: "Email address",

    // إضافة فندق
    addHotel: "Add New Hotel",
    addHotelTitle: "Add New Hotel",
    addHotelNameArLabel: "Hotel Name (Arabic) *",
    addHotelNameEnLabel: "Hotel Name (English) *",
    addHotelCityLabel: "City *",
    addHotelDescArLabel: "Description (Arabic)",
    addHotelDescEnLabel: "Description (English)",
    addHotelRatingLabel: "Star Rating *",
    addHotelAddressArLabel: "Address (Arabic)",
    addHotelAddressEnLabel: "Address (English)",
    addHotelPhoneLabel: "Phone Number",
    addHotelEmailLabel: "Email Address",
    addHotelFacebookLabel: "Facebook Link",
    addHotelInstagramLabel: "Instagram Link",
    addHotelServicesLabel: "Services Available",
    addHotelImagesLabel: "Hotel Images (max 5)",
    deleteHotelImage: "Delete image",
    confirmDeleteHotelImage: "Are you sure you want to delete this image?",
    hotelImageDeleted: "Image deleted successfully.",
    addHotelSave: "Save Hotel",
    addHotelCancel: "Cancel",
    addHotelSuccess: "Hotel added successfully!",
    addHotelError: "Failed to add hotel, please try again",
    addHotelNameArPlaceholder: "Enter hotel name in Arabic",
    addHotelNameEnPlaceholder: "Enter hotel name in English",
    addHotelDescArPlaceholder: "Enter hotel description in Arabic",
    addHotelDescEnPlaceholder: "Enter hotel description in English",
    editHotelDescArPlaceholder: "Enter hotel description in Arabic",
    editHotelDescEnPlaceholder: "Enter hotel description in English",
    addHotelAddressArPlaceholder: "Enter address in Arabic",
    addHotelAddressEnPlaceholder: "Enter address in English",
    addHotelPhonePlaceholder: "+963 11 1234567",
    addHotelEmailPlaceholder: "info@hotel.com",
    addHotelFacebookPlaceholder: "https://facebook.com/...",
    addHotelInstagramPlaceholder: "https://instagram.com/...",

    // إدارة الغرف
    roomsManagement: "Room Management",
    addRoom: "Add New Room",
    addRoomTitle: "Add New Room",
    editRoomTitle: "Edit Room",
    roomNumber: "Room Number",
    roomType: "Room Type",
    roomTypeSingle: "Single",
    roomTypeDouble: "Double",
    roomTypeSuite: "Suite",
    roomTypeDeluxe: "Deluxe",
    roomPrice: "Price per Night",
    roomCapacity: "Capacity (Guests)",
    roomStatus: "Status",
    roomStatusAvailable: "Available",
    roomStatusBooked: "Booked",
    roomStatusMaintenance: "Maintenance",
    roomImage: "Room Image",
    roomHotel: "Hotel",
    addRoomSave: "Save Room",
    addRoomCancel: "Cancel",
    editRoomSave: "Update Room",
    editRoomCancel: "Cancel",
    roomAdded: "Room added successfully!",
    duplicateRoomNumber:
      "This room number already exists in the selected hotel.",
    roomUpdated: "Room updated successfully!",
    roomDeleted: "Room deleted successfully!",
    noRooms: "No rooms found",
    enterRoomNumber: "Please enter room number",
    enterRoomPrice: "Please enter room price",
    enterRoomCapacity: "Please enter room capacity",
    addRoomNumberPlaceholder: "e.g. 101",
    addRoomPricePlaceholder: "100",
    addRoomCapacityPlaceholder: "2",
    editRoomNumberPlaceholder: "e.g. 101",
    editRoomPricePlaceholder: "100",
    editRoomCapacityPlaceholder: "2",
    confirmDeleteRoom: "Are you sure you want to delete this room?",
  },
  ar: {
    langText: "AR",
    navTitle: "نُزُل",
    sidebarTitle: "نُزُل",
    menuDashboard: "لوحة التحكم",
    menuHotels: "الفنادق",
    menuBookings: "الحجوزات",
    menuReviews: "التقييمات",
    menuRooms: "الغرف",
    menuProfile: "الملف الشخصي",
    menuLogout: "تسجيل الخروج",
    profileTitle: "الملف الشخصي",
    profileFullNameLabel: "الاسم الكامل",
    profileEmailLabel: "البريد الإلكتروني",
    profileDangerZoneTitle: "منطقة الخطر: حذف الحساب",
    profileDeleteConfirmLabel: "أدخل كلمة المرور للتأكيد",
    profileDeleteAccountBtnText: "حذف حسابي",
    profileCancel: "إغلاق",
    confirmDeleteAccount: "هل أنت متأكد من حذف حسابك؟",
    enterPasswordToDelete: "أدخل كلمة المرور للتأكيد",
    userName: "ألكسندر بيرس",
    pageTitle: "نُزُل - لوحة تحكم مدير الفندق",
    myHotel: "فندقي",
    myBookings: "حجوزاتي",
    myRevenue: "إيراداتي",
    monthlyGrowth: "نمو حجوزاتي",
    jan: "يناير",
    feb: "فبراير",
    mar: "مارس",
    apr: "أبريل",
    may: "مايو",
    jun: "يونيو",
    allStatus: "كل الحالات",
    active: "نشط",
    inactive: "غير نشط",
    allCities: "كل المدن",
    previous: "السابق",
    next: "التالي",
    page: "صفحة",
    of: "من",
    showing: "عرض",
    hotels: "فنادق",
    noHotels: "لا توجد فنادق",
    hash: "#",
    image: "الصورة",
    hotelName: "اسم الفندق",
    city: "المدينة",
    rooms: "الغرف",
    rating: "التقييم",
    status: "الحالة",
    actions: "الإجراءات",
    searchPlaceholder: "ابحث باسم الفندق أو المدينة...",
    searchByHotel: "ابحث باسم الضيف...",
    bookingsManagement: "حجوزاتي",
    guestName: "اسم الضيف",
    hotel: "الفندق",
    checkIn: "تاريخ الدخول",
    checkOut: "تاريخ الخروج",
    amount: "السعر",
    paymentMethod: "طريقة الدفع",
    statusLabel: "الحالة",
    confirmed: "مؤكد",
    cancelled: "ملغي",
    pending: "قيد الانتظار",
    completed: "مكتمل",
    finished: "الحجز المنتهي",
    bookingCancelled: "تم إلغاء الحجز بنجاح!",
    cancelFeeLabel: "غرامة الإلغاء",
    confirmDeleteBooking: "تأكيد إلغاء الحجز",
    daysRemaining: "الأيام المتبقية",
    refundAmount: "المبلغ المسترد",
    day: "يوم",
    confirmCancelBooking: "هل أنت متأكد من إلغاء هذا الحجز؟",
    noNotificationsYet: "ما في إشعارات لهلق",
    newRoom: "غرفة جديدة",
    noBookings: "لا توجد حجوزات",
    editBooking: "تعديل الحجز",
    cancelBooking: "إلغاء",
    updateBooking: "تحديث الحجز",
    enterGuestName: "أدخل اسم الضيف",
    reviewsRatings: "تقييماتي",
    guest: "الضيف",
    comment: "التعليق",
    reply: "الرد",
    date: "التاريخ",
    noReviews: "لا توجد تقييمات",
    noReply: "لا يوجد رد",
    approved: "مقبول",
    pendingReview: "قيد المراجعة",
    editHotelTitle: "تعديل فندقي",
    hotelNameLabel: "اسم الفندق",
    hotelCityLabel: "المدينة",
    hotelRatingLabel: "التقييم",
    hotelImageLabel: "الصورة",
    hotelLocationLabel: "الموقع الجغرافي",
    hotelServicesLabel: "الخدمات المتوفرة",
    hotelContactLabel: "روابط التواصل",
    editHotelCancel: "إلغاء",
    editHotelSave: "تحديث الفندق",
    editBookingTitle: "تعديل الحجز",
    bookingHotelLabel: "الفندق",
    bookingCheckInLabel: "تاريخ الدخول",
    bookingCheckOutLabel: "تاريخ الخروج",
    bookingRoomsLabel: "عدد الغرف",
    bookingAmountLabel: "السعر ($)",
    bookingPaymentLabel: "طريقة الدفع",
    bookingStatusLabel: "الحالة",
    bookingCancel: "إلغاء",
    bookingSave: "تحديث الحجز",
    bookingGuestLabel: "اسم الضيف",
    notificationSettings: "الإشعارات",
    markAllRead: "تحديد الكل كمقروء",
    viewAllNotif: "عرض كل الإشعارات",
    newMessage: "رسالة جديدة",
    friendRequest: "طلب صداقة",
    newReport: "تقرير جديد",
    youHave3Unread: "لديك 3 رسائل غير مقروءة",
    alexanderSentRequest: "ألكسندر أرسل لك طلب صداقة",
    monthlyReportReady: "التقرير الشهري جاهز",
    fiveMinAgo: "منذ 5 دقائق",
    oneHourAgo: "منذ ساعة",
    yesterday: "أمس",
    notif_hotel_added: "تم إضافة فندق جديد بنجاح",
    notif_booking_created: "تم إنشاء حجز جديد",
    notif_booking_cancelled: "تم إلغاء حجز",
    justNow: "الآن",
    newBooking: "حجز جديد",
    cancelledBooking: "إلغاء حجز",
    newHotel: "فندق جديد",
    newReview: "تقييم جديد",
    payment_cash: "نقدي",
    payment_credit_card: "بطاقة ائتمان",
    payment_wallet: "محفظة",
    service_room_service: "خدمة الغرف",
    service_wifi: "إنترنت",
    service_delivery: "توصيل طلبات",
    service_gym: "نادي رياضي",
    service_airportTransfer: "توصيل إلى الفندق",
    service_nursery: "حضانة أطفال",
    service_spa: "سبا",
    service_cafe: "كافيه",
    service_restaurant: "مطعم",
    service_buffet: "بوفيه مفتوح",
    service_wedding: "صالة أفراح",
    service_meeting: "قاعة اجتماعات",
    service_parking: "باركينغ",
    service_pool: "مسبح",
    service_247: "خدمة 24 ساعة",
    alertTitle: "تنبيه",
    alertOk: "موافق",
    confirmTitle: "تأكيد",
    confirmYes: "نعم",
    confirmNo: "لا",
    confirmDelete: "هل أنت متأكد من حذف هذا العنصر؟",
    confirmLogout: "هل أنت متأكد من تسجيل الخروج؟",
    successTitle: "نجاح",
    hotelUpdated: "تم تحديث الفندق بنجاح!",
    bookingUpdated: "تم تحديث الحجز بنجاح!",
    hotelDeleted: "تم حذف الفندق بنجاح!",
    bookingDeleted: "تم حذف الحجز بنجاح!",
    validationError: "الرجاء ملء جميع الحقول بشكل صحيح (الأعلام 1-5)",
    errorOccurred: "حدث خطأ. يرجى المحاولة مرة أخرى.",
    errorTitle: "خطأ",
    hotelNotFound: "الفندق غير موجود",
    roomNotFound: "الغرفة غير موجودة!",
    bookingNotFound: "الحجز غير موجود!",
    enterHotelName: "الرجاء إدخال اسم الفندق",
    enterGuestName: "الرجاء إدخال اسم الضيف",
    enterFullName: "الرجاء إدخال الاسم الكامل",
    enterValidEmail: "الرجاء إدخال بريد إلكتروني صحيح",
    enterPasswordMin6: "كلمة السر يجب أن تكون 6 أحرف على الأقل",
    passwordsNotMatch: "كلمات السر غير متطابقة!",
    invalidDiscount: "كود الخصم غير صحيح!",
    selectHotel: "الرجاء اختيار فندق",
    enterReply: "الرجاء إدخال رد",
    uploadFailed: "فشل رفع الصورة، حاول مجدداً",
    maxImagesError: "أقصى عدد صور تقدر ترفعهم 5",

    // نصوص placeholders
    editHotelNameArPlaceholder: "أدخل اسم الفندق بالعربية",
    editHotelNameEnPlaceholder: "أدخل اسم الفندق بالإنكليزية",
    hotelRatingPlaceholder: "4.0",
    editHotelLocationPlaceholder: "مثال: دمشق - حارة القبان",
    editFacebookPlaceholder: "رابط فيسبوك",
    editInstagramPlaceholder: "رابط انستغرام",
    editPhonePlaceholder: "رقم الهاتف",
    editEmailPlaceholder: "البريد الإلكتروني",

    // إضافة فندق
    addHotel: "إضافة فندق جديد",
    addHotelTitle: "إضافة فندق جديد",
    addHotelNameArLabel: "اسم الفندق (عربي) *",
    addHotelNameEnLabel: "اسم الفندق (إنكليزي) *",
    addHotelCityLabel: "المدينة *",
    addHotelDescArLabel: "الوصف (عربي)",
    addHotelDescEnLabel: "الوصف (إنكليزي)",
    addHotelRatingLabel: "التقييم بالنجوم *",
    addHotelAddressArLabel: "العنوان (عربي)",
    addHotelAddressEnLabel: "العنوان (إنكليزي)",
    addHotelPhoneLabel: "رقم الهاتف",
    addHotelEmailLabel: "البريد الإلكتروني",
    addHotelFacebookLabel: "رابط فيسبوك",
    addHotelInstagramLabel: "رابط إنستغرام",
    addHotelServicesLabel: "الخدمات المتوفرة",
    addHotelImagesLabel: "صور الفندق (حد أقصى 5)",
    deleteHotelImage: "حذف الصورة",
    confirmDeleteHotelImage: "هل أنت متأكد من حذف هذه الصورة؟",
    hotelImageDeleted: "تم حذف الصورة بنجاح.",
    addHotelSave: "حفظ الفندق",
    addHotelCancel: "إلغاء",
    addHotelSuccess: "تم إضافة الفندق بنجاح!",
    addHotelError: "فشل إضافة الفندق، حاول مجدداً",
    addHotelNameArPlaceholder: "أدخل اسم الفندق بالعربية",
    addHotelNameEnPlaceholder: "أدخل اسم الفندق بالإنكليزية",
    addHotelDescArPlaceholder: "أدخل وصف الفندق بالعربية",
    addHotelDescEnPlaceholder: "أدخل وصف الفندق بالإنكليزية",
    editHotelDescArPlaceholder: "أدخل وصف الفندق بالعربية",
    editHotelDescEnPlaceholder: "أدخل وصف الفندق بالإنكليزية",
    addHotelAddressArPlaceholder: "أدخل العنوان بالعربي",
    addHotelAddressEnPlaceholder: "أدخل العنوان بالإنكليزي",
    addHotelPhonePlaceholder: "+963 11 1234567",
    addHotelEmailPlaceholder: "info@hotel.com",
    addHotelFacebookPlaceholder: "https://facebook.com/...",
    addHotelInstagramPlaceholder: "https://instagram.com/...",

    // إدارة الغرف
    roomsManagement: "إدارة الغرف",
    addRoom: "إضافة غرفة جديدة",
    addRoomTitle: "إضافة غرفة جديدة",
    editRoomTitle: "تعديل الغرفة",
    roomNumber: "رقم الغرفة",
    roomType: "نوع الغرفة",
    roomTypeSingle: "مفردة",
    roomTypeDouble: "مزدوجة",
    roomTypeSuite: "جناح",
    roomTypeDeluxe: "جناح تنفيذي",
    roomPrice: "السعر لليلة",
    roomCapacity: "السعة (عدد الضيوف)",
    roomStatus: "الحالة",
    roomStatusAvailable: "متاحة",
    roomStatusBooked: "محجوزة",
    roomStatusMaintenance: "صيانة",
    roomImage: "صورة الغرفة",
    roomHotel: "الفندق",
    addRoomSave: "حفظ الغرفة",
    addRoomCancel: "إلغاء",
    editRoomSave: "تحديث الغرفة",
    editRoomCancel: "إلغاء",
    roomAdded: "تم إضافة الغرفة بنجاح!",
    duplicateRoomNumber: "رقم الغرفة موجود مسبقاً في الفندق المختار.",
    roomUpdated: "تم تحديث الغرفة بنجاح!",
    roomDeleted: "تم حذف الغرفة بنجاح!",
    noRooms: "لا توجد غرف",
    enterRoomNumber: "الرجاء إدخال رقم الغرفة",
    enterRoomPrice: "الرجاء إدخال سعر الغرفة",
    enterRoomCapacity: "الرجاء إدخال سعة الغرفة",
    addRoomNumberPlaceholder: "مثال: 101",
    addRoomPricePlaceholder: "100",
    addRoomCapacityPlaceholder: "2",
    editRoomNumberPlaceholder: "مثال: 101",
    editRoomPricePlaceholder: "100",
    editRoomCapacityPlaceholder: "2",
    confirmDeleteRoom: "هل أنت متأكد من حذف هذه الغرفة؟",
  },
};

// ============================================================
// الفكرة 2: قائمة المدن
// ============================================================
window.CITY_MAP = [
  { id: 1, ar: "حلب", en: "Aleppo" },
  { id: 2, ar: "دمشق", en: "Damascus" },
  { id: 3, ar: "حمص", en: "Homs" },
  { id: 4, ar: "حماة", en: "Hama" },
  { id: 5, ar: "اللاذقية", en: "Latakia" },
  { id: 6, ar: "طرطوس", en: "Tartus" },
  { id: 7, ar: "دير الزور", en: "Deir ez-Zor" },
  { id: 8, ar: "الرقة", en: "Raqqa" },
];

window.SERVICE_MAP = [];

function translateServiceLabels(lang) {
  document
    .querySelectorAll(
      "#addHotelModal .service-label, #editHotelModal .service-label",
    )
    .forEach(function (label) {
      var translatedLabel = label.dataset[lang];
      var textNode = label.childNodes[label.childNodes.length - 1];
      if (translatedLabel && textNode) {
        textNode.textContent = " " + translatedLabel;
      }
    });
}

window.loadServicesFromApi = async function () {
  try {
    var response = await window.apiRequest("/services");
    var services = Array.isArray(response)
      ? response
      : response && Array.isArray(response.data)
        ? response.data
        : [];
    if (!services.length) return;
    window.SERVICE_MAP = services.map(function (service) {
      return {
        id: Number(service.id),
        ar: service.name && service.name.ar ? service.name.ar : "",
        en: service.name && service.name.en ? service.name.en : "",
      };
    });
    ["#addHotelModal", "#editHotelModal"].forEach(function (modalSelector) {
      var firstLabel = document.querySelector(
        modalSelector + " .service-label",
      );
      var container = firstLabel && firstLabel.parentElement;
      if (!container) return;
      container.innerHTML = window.SERVICE_MAP.map(function (service) {
        return (
          '<label class="service-label" data-ar="' +
          service.ar +
          '" data-en="' +
          service.en +
          '">' +
          '<input type="checkbox" value="' +
          service.id +
          '" data-service-key="' +
          normalizeServiceValue(service.en) +
          '"> ' +
          service.ar +
          "</label>"
        );
      }).join("");
    });
    if (typeof window.applyLanguage === "function") {
      window.applyLanguage(window.currentLang);
    }
  } catch (error) {
    console.warn("Services API unavailable, using local service list:", error);
  }
};

window.getSelectedServicePayload = function (modalSelector) {
  return Array.prototype.slice
    .call(
      document.querySelectorAll(
        modalSelector + ' input[type="checkbox"]:checked',
      ),
    )
    .map(function (input) {
      var serviceId = Number(input.value);
      return Number.isFinite(serviceId) && serviceId > 0
        ? { id: serviceId }
        : null;
    })
    .filter(function (service) {
      return service !== null;
    });
};

window.loadCitiesFromApi = async function () {
  try {
    var response = await window.apiRequest("/cities");
    var cities = Array.isArray(response)
      ? response
      : response && Array.isArray(response.data)
        ? response.data
        : [];
    if (cities.length) {
      window.CITY_MAP = cities.map(function (city) {
        return {
          id: Number(city.id),
          ar: city.name && city.name.ar ? city.name.ar : "",
          en: city.name && city.name.en ? city.name.en : "",
          image_url: city.image_url || "",
        };
      });
      if (typeof window.updateCityOptionsLanguage === "function") {
        window.updateCityOptionsLanguage();
      }
    }
  } catch (error) {
    console.warn("Cities API unavailable, using local city list:", error);
  }
};

window.uploadCityImage = function (cityId, file) {
  var formData = new FormData();
  formData.append("image", file);
  return window.apiRequest("/cities/" + cityId + "/image", {
    method: "POST",
    body: formData,
  });
};

window.deleteCityImage = function (cityId) {
  return window.apiRequest("/cities/" + cityId + "/image", {
    method: "DELETE",
  });
};

// ============================================================
// الفكرة 3: تبديل اللغة
// ============================================================
(function () {
  window.currentLang = "en";

  var savedLang = localStorage.getItem("appLang");
  if (savedLang && (savedLang === "en" || savedLang === "ar")) {
    window.currentLang = savedLang;
  }

  window.applyLanguage = function (lang) {
    var t = window.LANG[lang];
    if (!t) return;

    var el;
    el = document.getElementById("langText");
    if (el) el.textContent = t.langText;
    el = document.getElementById("pageTitle");
    if (el) el.textContent = t.pageTitle;
    el = document.getElementById("navTitle");
    if (el) el.textContent = t.navTitle;
    el = document.getElementById("sidebarTitle");
    if (el) el.textContent = t.sidebarTitle;
    el = document.getElementById("menuDashboard");
    if (el) el.textContent = t.menuDashboard;
    el = document.getElementById("menuHotels");
    if (el) el.textContent = t.menuHotels;
    el = document.getElementById("menuBookings");
    if (el) el.textContent = t.menuBookings;
    el = document.getElementById("menuReviews");
    if (el) el.textContent = t.menuReviews;
    el = document.getElementById("menuRooms");
    if (el) el.textContent = t.menuRooms;
    el = document.getElementById("menuProfile");
    if (el) el.textContent = t.menuProfile;
    el = document.getElementById("menuLogout");
    if (el) el.textContent = t.menuLogout;
    el = document.getElementById("userName");
    if (el) {
      var storedUserName = localStorage.getItem("userName");
      el.textContent = storedUserName || t.userName;
    }
    el = document.getElementById("profileTitle");
    if (el) el.textContent = t.profileTitle;
    el = document.getElementById("profileFullNameLabel");
    if (el) el.textContent = t.profileFullNameLabel;
    el = document.getElementById("profileEmailLabel");
    if (el) el.textContent = t.profileEmailLabel;
    el = document.getElementById("profileDangerZoneTitle");
    if (el) el.textContent = t.profileDangerZoneTitle;
    el = document.getElementById("profileDeleteConfirmLabel");
    if (el) el.textContent = t.profileDeleteConfirmLabel;
    el = document.getElementById("profileDeleteAccountBtnText");
    if (el) el.textContent = t.profileDeleteAccountBtnText;
    el = document.getElementById("profileCancel");
    if (el) el.textContent = t.profileCancel;

    setTimeout(function () {
      var notifEl;
      notifEl = document.getElementById("notifTitle");
      if (notifEl) notifEl.textContent = t.notificationSettings;
      notifEl = document.getElementById("notifMarkRead");
      if (notifEl) notifEl.textContent = t.markAllRead;
      notifEl = document.getElementById("notifViewAll");
      if (notifEl) notifEl.textContent = t.viewAllNotif;
      if (typeof renderNotifications === "function") renderNotifications();
    }, 200);

    updateFiltersLanguage(t);
    updateModalsLanguage(t);
    refreshCurrentContent();
  };

  function updateFiltersLanguage(t) {
    var filterStatus = document.getElementById("filterStatus");
    if (filterStatus) {
      var options = filterStatus.options;
      for (var i = 0; i < options.length; i++) {
        var val = options[i].value;
        if (val === "all") options[i].textContent = t.allStatus;
        else if (val === "active") options[i].textContent = t.active;
        else if (val === "inactive") options[i].textContent = t.inactive;
      }
    }

    var filterCity = document.getElementById("filterCity");
    if (filterCity) {
      var options = filterCity.options;
      for (var i = 0; i < options.length; i++) {
        if (options[i].value === "all") options[i].textContent = t.allCities;
      }
    }

    var searchInput = document.getElementById("searchInput");
    if (searchInput) searchInput.placeholder = t.searchPlaceholder;
  }

  // ============================================================
  // ترجمة قوائم المدن (تعديل فندق + إضافة فندق)
  // ============================================================
  window.updateCityOptionsLanguage = function () {
    var lang = window.currentLang || "en";

    // ===== قائمة المدينة في تعديل فندق =====
    var citySelect = document.getElementById("editHotelCity");
    if (citySelect) {
      var options = citySelect.options;
      for (var i = 0; i < options.length; i++) {
        var key = options[i].value;
        var cityEntry = window.CITY_MAP.find(function (c) {
          return c.ar === key;
        });
        if (cityEntry) {
          options[i].textContent = lang === "en" ? cityEntry.en : cityEntry.ar;
        }
      }
    }

    // ===== قائمة المدينة في إضافة فندق =====
    var addCitySelect = document.getElementById("addHotelCity");
    if (addCitySelect) {
      var options = addCitySelect.options;
      for (var i = 0; i < options.length; i++) {
        var key = options[i].value;
        var cityEntry = window.CITY_MAP.find(function (c) {
          return c.ar === key;
        });
        if (cityEntry) {
          options[i].textContent = lang === "en" ? cityEntry.en : cityEntry.ar;
        }
      }
    }
  };

  // ============================================================
  // ترجمة الـ placeholders
  // ============================================================
  function updatePlaceholdersLanguage(t) {
    document.querySelectorAll("[data-placeholder-key]").forEach(function (el) {
      var key = el.getAttribute("data-placeholder-key");
      if (key && t[key]) {
        el.placeholder = t[key];
      }
    });
  }

  // ============================================================
  // ترجمة المودالات
  // ============================================================
  function updateModalsLanguage(t) {
    var el;

    // تعديل فندق
    el = document.getElementById("editHotelTitle");
    if (el) el.textContent = t.editHotelTitle;
    el = document.getElementById("editHotelNameArLabel");
    if (el) el.textContent = t.hotelNameLabel + " (Arabic)";
    el = document.getElementById("editHotelNameEnLabel");
    if (el) el.textContent = t.hotelNameLabel + " (English)";
    el = document.getElementById("editHotelCityLabel");
    if (el) el.textContent = t.hotelCityLabel;
    el = document.getElementById("editHotelDescArLabel");
    if (el) el.textContent = t.addHotelDescArLabel;
    el = document.getElementById("editHotelDescEnLabel");
    if (el) el.textContent = t.addHotelDescEnLabel;
    el = document.getElementById("editHotelRatingLabel");
    if (el) el.textContent = t.hotelRatingLabel;
    el = document.getElementById("editHotelStatusLabel");
    if (el) el.textContent = t.status || "Status";
    el = document.getElementById("editHotelAddressArLabel");
    if (el) el.textContent = t.addHotelAddressArLabel;
    el = document.getElementById("editHotelAddressEnLabel");
    if (el) el.textContent = t.addHotelAddressEnLabel;
    el = document.getElementById("editHotelPhoneLabel");
    if (el) el.textContent = t.addHotelPhoneLabel;
    el = document.getElementById("editHotelEmailLabel");
    if (el) el.textContent = t.addHotelEmailLabel;
    el = document.getElementById("editHotelFacebookLabel");
    if (el) el.textContent = t.addHotelFacebookLabel;
    el = document.getElementById("editHotelInstagramLabel");
    if (el) el.textContent = t.addHotelInstagramLabel;
    el = document.getElementById("editHotelServicesLabel");
    if (el) el.textContent = t.hotelServicesLabel;
    el = document.getElementById("editHotelImagesLabel");
    if (el) el.textContent = t.addHotelImagesLabel;
    el = document.getElementById("editHotelCancel");
    if (el) el.textContent = t.editHotelCancel;
    el = document.getElementById("editHotelSave");
    if (el) el.textContent = t.editHotelSave;

    // تعديل حجز
    el = document.getElementById("editBookingTitle");
    if (el) el.textContent = t.editBookingTitle;
    el = document.getElementById("editBookingGuestLabel");
    if (el) el.textContent = t.bookingGuestLabel;
    el = document.getElementById("editBookingHotelLabel");
    if (el) el.textContent = t.bookingHotelLabel;
    el = document.getElementById("editBookingCheckInLabel");
    if (el) el.textContent = t.bookingCheckInLabel;
    el = document.getElementById("editBookingCheckOutLabel");
    if (el) el.textContent = t.bookingCheckOutLabel;
    el = document.getElementById("editBookingAmountLabel");
    if (el) el.textContent = t.bookingAmountLabel;
    el = document.getElementById("editBookingPaymentLabel");
    if (el) el.textContent = t.bookingPaymentLabel;
    el = document.getElementById("editBookingStatusLabel");
    if (el) el.textContent = t.bookingStatusLabel;
    el = document.getElementById("editBookingCancel");
    if (el) el.textContent = t.bookingCancel;
    el = document.getElementById("editBookingSave");
    if (el) el.textContent = t.bookingSave;
    el = document.getElementById("editBookingGuest");
    if (el) el.placeholder = t.enterGuestName;
    el = document.getElementById("editBookingStatusPendingOpt");
    if (el) el.textContent = t.pending;
    el = document.getElementById("editBookingStatusConfirmedOpt");
    if (el) el.textContent = t.confirmed;
    el = document.getElementById("editBookingStatusCompletedOpt");
    if (el) el.textContent = t.completed;
    el = document.getElementById("editBookingStatusFinishedOpt");
    if (el) el.textContent = t.finished;

    // إضافة فندق
    el = document.getElementById("addHotelTitle");
    if (el) el.textContent = t.addHotelTitle;
    el = document.getElementById("addHotelNameArLabel");
    if (el) el.textContent = t.addHotelNameArLabel;
    el = document.getElementById("addHotelNameEnLabel");
    if (el) el.textContent = t.addHotelNameEnLabel;
    el = document.getElementById("addHotelCityLabel");
    if (el) el.textContent = t.addHotelCityLabel;
    el = document.getElementById("addHotelDescArLabel");
    if (el) el.textContent = t.addHotelDescArLabel;
    el = document.getElementById("addHotelDescEnLabel");
    if (el) el.textContent = t.addHotelDescEnLabel;
    el = document.getElementById("addHotelRatingLabel");
    if (el) el.textContent = t.addHotelRatingLabel;
    el = document.getElementById("addHotelAddressArLabel");
    if (el) el.textContent = t.addHotelAddressArLabel;
    el = document.getElementById("addHotelAddressEnLabel");
    if (el) el.textContent = t.addHotelAddressEnLabel;
    el = document.getElementById("addHotelPhoneLabel");
    if (el) el.textContent = t.addHotelPhoneLabel;
    el = document.getElementById("addHotelEmailLabel");
    if (el) el.textContent = t.addHotelEmailLabel;
    el = document.getElementById("addHotelFacebookLabel");
    if (el) el.textContent = t.addHotelFacebookLabel;
    el = document.getElementById("addHotelInstagramLabel");
    if (el) el.textContent = t.addHotelInstagramLabel;
    el = document.getElementById("addHotelServicesLabel");
    if (el) el.textContent = t.addHotelServicesLabel;
    el = document.getElementById("addHotelImagesLabel");
    if (el) el.textContent = t.addHotelImagesLabel;
    el = document.getElementById("addHotelCancel");
    if (el) el.textContent = t.addHotelCancel;
    el = document.getElementById("addHotelSave");
    if (el) el.textContent = t.addHotelSave;

    // إضافة غرفة
    el = document.getElementById("addRoomTitle");
    if (el) el.textContent = t.addRoomTitle;
    el = document.getElementById("addRoomHotelLabel");
    if (el) el.textContent = t.roomHotel + " *";
    el = document.getElementById("addRoomNumberLabel");
    if (el) el.textContent = t.roomNumber + " *";
    el = document.getElementById("addRoomTypeLabel");
    if (el) el.textContent = t.roomType + " *";
    el = document.getElementById("addRoomPriceLabel");
    if (el) el.textContent = t.roomPrice + " *";
    el = document.getElementById("addRoomCapacityLabel");
    if (el) el.textContent = t.roomCapacity + " *";
    el = document.getElementById("addRoomStatusLabel");
    if (el) el.textContent = t.roomStatus + " *";
    el = document.getElementById("addRoomImageLabel");
    if (el) el.textContent = t.roomImage;
    el = document.getElementById("addRoomCancel");
    if (el) el.textContent = t.addRoomCancel;
    el = document.getElementById("addRoomSave");
    if (el) el.textContent = t.addRoomSave;

    // تعديل غرفة
    el = document.getElementById("editRoomTitle");
    if (el) el.textContent = t.editRoomTitle;
    el = document.getElementById("editRoomHotelLabel");
    if (el) el.textContent = t.roomHotel + " *";
    el = document.getElementById("editRoomNumberLabel");
    if (el) el.textContent = t.roomNumber + " *";
    el = document.getElementById("editRoomTypeLabel");
    if (el) el.textContent = t.roomType + " *";
    el = document.getElementById("editRoomPriceLabel");
    if (el) el.textContent = t.roomPrice + " *";
    el = document.getElementById("editRoomCapacityLabel");
    if (el) el.textContent = t.roomCapacity + " *";
    el = document.getElementById("editRoomStatusLabel");
    if (el) el.textContent = t.roomStatus + " *";
    el = document.getElementById("editRoomImageLabel");
    if (el) el.textContent = t.roomImage;
    el = document.getElementById("editRoomCancel");
    if (el) el.textContent = t.editRoomCancel;
    el = document.getElementById("editRoomSave");
    if (el) el.textContent = t.editRoomSave;

    // ترجمة الخدمات في تعديل فندق
    var serviceNames = [
      "wifi",
      "delivery",
      "gym",
      "airportTransfer",
      "nursery",
      "spa",
      "cafe",
      "restaurant",
      "buffet",
      "wedding",
      "meeting",
      "parking",
      "pool",
      "247",
    ];
    serviceNames.forEach(function (s) {
      var label = document.querySelector(
        'label[for="editService' +
          s.charAt(0).toUpperCase() +
          s.slice(1) +
          '"]',
      );
      if (label) {
        var key = "service_" + s;
        label.textContent = t[key] || s;
      }
    });

    // ترجمة الخدمات في إضافة فندق
    serviceNames.forEach(function (s) {
      var label = document.getElementById(
        "addService" + s.charAt(0).toUpperCase() + s.slice(1) + "Label",
      );
      if (label) {
        var key = "service_" + s;
        label.textContent = t[key] || s;
      }
    });

    // ترجمة خيارات نوع الغرفة
    var roomTypes = ["single", "double", "suite", "deluxe"];
    var typeLabels = [
      "roomTypeSingle",
      "roomTypeDouble",
      "roomTypeSuite",
      "roomTypeDeluxe",
    ];
    document
      .querySelectorAll("#addRoomType option, #editRoomType option")
      .forEach(function (option, index) {
        if (index < roomTypes.length) {
          option.textContent = t[typeLabels[index]] || option.value;
        }
      });

    // ترجمة خيارات حالة الغرفة
    var statusValues = ["available", "booked", "maintenance"];
    var statusLabels = [
      "roomStatusAvailable",
      "roomStatusBooked",
      "roomStatusMaintenance",
    ];
    document
      .querySelectorAll("#addRoomStatus option, #editRoomStatus option")
      .forEach(function (option, index) {
        if (index < statusValues.length) {
          option.textContent = t[statusLabels[index]] || option.value;
        }
      });

    document
      .querySelectorAll("#editHotelStatus option")
      .forEach(function (option) {
        option.textContent = option.value === "active" ? t.active : t.inactive;
      });

    el = document.getElementById("customAlertTitleText");
    if (el) el.textContent = t.alertTitle || "Alert";
    el = document.getElementById("customAlertOkText");
    if (el) el.textContent = t.alertOk || "OK";

    // ترجمة قوائم المدن
    updateCityOptionsLanguage();
    // ترجمة الـ placeholders
    updatePlaceholdersLanguage(t);
    translateServiceLabels(window.currentLang);

    // Rebuild the current dynamic page so table headers and filters use the new language.
    refreshCurrentContent();
  }

  function refreshCurrentContent() {
    var activeLink = document.querySelector("#sidebar ul li.active a");
    var page =
      window.currentDashboardPage ||
      (activeLink && activeLink.getAttribute("data-page"));
    if (page) {
      if (page === "dashboard" && typeof showDashboard === "function")
        showDashboard();
      else if (page === "hotels" && typeof renderHotelsTable === "function")
        renderHotelsTable();
      else if (page === "bookings" && typeof renderBookingsTable === "function")
        renderBookingsTable();
      else if (page === "reviews" && typeof showReviews === "function")
        showReviews();
      else if (page === "rooms" && typeof renderRoomsTable === "function")
        renderRoomsTable();
    }
  }
  window.refreshCurrentContent = refreshCurrentContent;

  window.toggleLanguage = function () {
    if (window.currentLang === "en") {
      window.currentLang = "ar";
      localStorage.setItem("appLang", "ar");
      window.applyLanguage("ar");
    } else {
      window.currentLang = "en";
      localStorage.setItem("appLang", "en");
      window.applyLanguage("en");
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      window.applyLanguage(window.currentLang);
    });
  } else {
    window.applyLanguage(window.currentLang);
  }
})();

// ============================================================
// الفكرة 5: باقي كود المشروع
// ============================================================
document.addEventListener("DOMContentLoaded", function () {
  var token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "login.html";
    return;
  }
  if (localStorage.getItem("userRole") !== "manager") {
    if (localStorage.getItem("userRole") === "admin") {
      window.location.href = "index.html";
    } else {
      window.location.href = "login.html";
    }
    return;
  }

  window.loadProfileFromApi().catch(function (error) {
    console.warn("Profile API unavailable, using saved profile data:", error);
  });

  var userRole = localStorage.getItem("userRole") || "manager";
  // استخدم الـ ID الحقيقي للمدير من تسجيل الدخول؛ إذا لم يوجد، استخدم قيمة قديمة/احتياطية.
  var currentManagerId = parseInt(
    localStorage.getItem("currentOwnerId") ||
      localStorage.getItem("currentManagerId") ||
      "2",
  );
  if (isNaN(currentManagerId) || currentManagerId < 1) {
    currentManagerId = 2;
    localStorage.setItem("currentManagerId", "2");
  }

  window.currentManagerId = currentManagerId;

  window.loadCitiesFromApi();
  window.loadServicesFromApi();

  var toggleBtn = document.getElementById("sidebarToggle");
  var sidebar = document.getElementById("sidebar");
  if (toggleBtn && sidebar) {
    toggleBtn.addEventListener("click", function () {
      sidebar.classList.toggle("hide");
    });
  }

  var themeToggleBtn = document.getElementById("themeToggle");
  var themeModal = document.getElementById("themeModal");
  var closeModal = document.querySelector(".close-modal");
  var themeOptions = document.querySelectorAll(".theme-option");
  var body = document.body;

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", function (e) {
      e.preventDefault();
      themeModal.classList.add("show");
    });
  }
  if (closeModal) {
    closeModal.addEventListener("click", function () {
      themeModal.classList.remove("show");
    });
  }
  window.addEventListener("click", function (e) {
    if (e.target === themeModal) themeModal.classList.remove("show");
  });

  function getSystemTheme() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function applyTheme(theme) {
    if (theme === "auto") {
      var systemTheme = getSystemTheme();
      if (systemTheme === "dark") body.classList.add("dark-mode");
      else body.classList.remove("dark-mode");
      localStorage.setItem("theme", "auto");
    } else if (theme === "dark") {
      body.classList.add("dark-mode");
      localStorage.setItem("theme", "dark");
    } else if (theme === "light") {
      body.classList.remove("dark-mode");
      localStorage.setItem("theme", "light");
    }
  }

  var savedTheme = localStorage.getItem("theme");
  if (savedTheme) applyTheme(savedTheme);
  else applyTheme("auto");

  themeOptions.forEach(function (option) {
    option.addEventListener("click", function () {
      var theme = this.getAttribute("data-theme");
      applyTheme(theme);
      themeModal.classList.remove("show");
    });
  });

  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", function () {
      if (localStorage.getItem("theme") === "auto") applyTheme("auto");
    });

  var sidebarLinks = document.querySelectorAll("#sidebar ul li a");
  var mainContent = document.getElementById("mainContent");

  function getTextColor() {
    return body.classList.contains("dark-mode") ? "#EEDEB4" : "#452805";
  }

  var chartInstances = {};
  var dashboardData = null;

  function renderCharts() {
    var t = window.LANG[window.currentLang];
    var chartData = dashboardData && dashboardData.charts;
    var monthLabels = [t.jan, t.feb, t.mar, t.apr, t.may, t.jun];
    var monthlyBookings = [12, 18, 25, 30, 35, 42];
    if (chartData && Array.isArray(chartData.monthly_booking_growth)) {
      monthLabels = chartData.monthly_booking_growth.map(function (item) {
        return item.month;
      });
      monthlyBookings = chartData.monthly_booking_growth.map(function (item) {
        return Number(item.count || 0);
      });
    }

    if (chartInstances.bookingsChart) {
      chartInstances.bookingsChart.destroy();
    }

    var bookingsCtx = document
      .getElementById("bookingsChart")
      ?.getContext("2d");
    if (bookingsCtx) {
      chartInstances.bookingsChart = new Chart(bookingsCtx, {
        type: "line",
        data: {
          labels: monthLabels,
          datasets: [
            {
              label: t.myBookings,
              data: monthlyBookings,
              borderColor: "#D4AF37",
              backgroundColor: "rgba(212,175,55,0.1)",
              fill: true,
              tension: 0.3,
            },
          ],
        },
        options: {
          responsive: true,
          plugins: { legend: { labels: { color: getTextColor() } } },
          scales: {
            y: { ticks: { color: getTextColor() } },
            x: { ticks: { color: getTextColor() } },
          },
        },
      });
    }
  }

  function showDashboard() {
    var t = window.LANG[window.currentLang];
    var lang = window.currentLang;
    var hotelDisplay;
    if (filteredHotelsForManager.length === 0) {
      hotelDisplay = "-";
    } else if (filteredHotelsForManager.length === 1) {
      hotelDisplay =
        lang === "en"
          ? filteredHotelsForManager[0].name.en
          : filteredHotelsForManager[0].name.ar;
    } else {
      hotelDisplay =
        filteredHotelsForManager.length + " " + (t.hotels || "hotels");
    }
    var totalBookings = filteredBookingsForManager
      ? filteredBookingsForManager.length
      : 0;

    var totalRevenue = 0;
    if (Array.isArray(filteredBookingsForManager)) {
      filteredBookingsForManager.forEach(function (b) {
        var bookingStatus = String(b && b.status ? b.status : "").toLowerCase();
        var bookingAmount = Number(
          b &&
            (b.final_price !== undefined
              ? b.final_price
              : b.total_price !== undefined
                ? b.total_price
                : b.amount !== undefined
                  ? b.amount
                  : 0),
        );

        if (
          (bookingStatus === "confirmed" || bookingStatus === "completed") &&
          Number.isFinite(bookingAmount)
        ) {
          totalRevenue += bookingAmount;
        }
      });
    }

    var stats = dashboardData || {};
    var dashboardHotelTotal = stats.hotels
      ? Number(stats.hotels.total || 0)
      : filteredHotelsForManager.length;
    var dashboardBookingTotal = stats.bookings
      ? Number(stats.bookings.total || 0)
      : totalBookings;
    var dashboardRevenueTotal = stats.revenue
      ? Number(stats.revenue.total || 0)
      : totalRevenue;

    mainContent.innerHTML = `
            <div class="stats-grid" style="grid-template-columns: repeat(3, 1fr);">
                <div class="stat-card">
                    <h3>${t.myHotel}</h3>
                    <div class="number" style="font-size:22px; color:#D4AF37;">${hotelDisplay}</div>
                    <i class="fas fa-hotel icon"></i>
                </div>
                <div class="stat-card">
                    <h3>${t.myBookings}</h3>
                    <div class="number">${dashboardBookingTotal}</div>
                    <i class="fas fa-calendar-check icon"></i>
                </div>
                <div class="stat-card">
                    <h3>${t.myRevenue}</h3>
                    <div class="number">$${dashboardRevenueTotal.toLocaleString()}</div>
                    <i class="fas fa-dollar-sign icon"></i>
                </div>
            </div>
            <div class="charts-grid">
                <div class="chart-card">
                    <div class="chart-header">
                        <h3><i class="fas fa-chart-line"></i> ${t.monthlyGrowth}</h3>
                        <p>${dashboardHotelTotal} ${t.hotels || "hotels"}</p>
                    </div>
                    <canvas id="bookingsChart"></canvas>
                </div>
            </div>
        `;
    setTimeout(function () {
      renderCharts();
    }, 100);
  }
  window.showDashboard = showDashboard;

  // ============================================================
  // بيانات الفنادق
  // ============================================================
  var demoHotels = [
    {
      id: 1,
      owner_id: 2,
      name: { ar: "فور سيزونز دمشق", en: "Four Seasons Damascus" },
      city: { ar: "دمشق", en: "Damascus" },
      rating: 4.9,
      status: "active",
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Four+Seasons",
      services: ["room_service", "pool", "spa", "restaurant"],
      contacts: {
        instagram: "https://instagram.com/fourseasons",
        phone: "",
        email: "",
      },
      location: { ar: "دمشق - حارة القبان", en: "Damascus - Al-Qabban Street" },
    },
    {
      id: 2,
      owner_id: 2,
      name: { ar: "شيراتون حلب", en: "Sheraton Aleppo" },
      city: { ar: "حلب", en: "Aleppo" },
      rating: 4.7,
      status: "active",
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Sheraton+Aleppo",
      services: ["room_service", "parking", "wifi", "restaurant"],
      contacts: { phone: "", email: "" },
      location: { ar: "حلب - شارع النصر", en: "Aleppo - Al-Nasr Street" },
    },
    {
      id: 3,
      owner_id: 4,
      name: { ar: "فندق شهبا", en: "Shahbaa Hotel" },
      city: { ar: "حلب", en: "Aleppo" },
      rating: 4.2,
      status: "active",
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Shahbaa+Hotel",
      services: ["wifi", "parking"],
      contacts: { phone: "", email: "" },
      location: { ar: "حلب - شارع البلدية", en: "Aleppo - Al-Baladiya Street" },
    },
    {
      id: 4,
      owner_id: 4,
      name: { ar: "منتجع اللاذقية الشاطئي", en: "Latakia Beach Resort" },
      city: { ar: "اللاذقية", en: "Latakia" },
      rating: 4.8,
      status: "active",
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Latakia+Beach",
      services: ["pool", "spa", "restaurant"],
      contacts: {
        instagram: "https://instagram.com/latakiabeach",
        phone: "",
        email: "",
      },
      location: { ar: "اللاذقية - الكورنيش البحري", en: "Latakia - Corniche" },
    },
    {
      id: 5,
      owner_id: 5,
      name: { ar: "منتجع أفاميا", en: "Afamia Resort" },
      city: { ar: "حماة", en: "Hama" },
      rating: 4.3,
      status: "inactive",
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Afamia+Resort",
      services: ["pool", "wifi"],
      contacts: { phone: "", email: "" },
      location: { ar: "حماة - طريق الشام", en: "Hama - Al-Sham Road" },
    },
  ];

  var allHotels = [];

  // ملاحظة: الفلترة صارت حسب owner_id (المدير ممكن يملك أكتر من فندق)،
  // لكن الـ admin يرى جميع الفنادق بدون فلترة.
  async function loadManagerDataFromApi(preserveCurrentPage) {
    var hotelsList = [];
    var roomsList = [];
    var bookingsList = [];
    var reviewsList = [];

    try {
      // تصحيح: لوحة المدير لازم تنادي /manager/dashboard (بيانات
      // مقتصرة على فنادق هالمدير)، مش /dashboard العام يلي هو
      // خاص بالأدمن فقط (role:admin) وبيرجع 403 لأي مدير.
      var dashboardResponse = await window.apiRequest("/manager/dashboard", {
        method: "GET",
      });
      dashboardData =
        dashboardResponse && dashboardResponse.data
          ? dashboardResponse.data
          : dashboardResponse;
    } catch (error) {
      console.warn(
        "Dashboard API unavailable, using local calculations:",
        error,
      );
    }

    try {
      var hotelsResponse = await window.apiRequest("/hotels");
      hotelsList = Array.isArray(hotelsResponse)
        ? hotelsResponse
        : hotelsResponse && Array.isArray(hotelsResponse.data)
          ? hotelsResponse.data
          : [];
      if (hotelsList.length > 0) {
        allHotels = hotelsList.map(normalizeHotelApiData);
      } else {
        allHotels = demoHotels.slice();
      }
    } catch (error) {
      console.warn("Hotels API unavailable, using local demo data:", error);
      allHotels = demoHotels.slice();
    }

    try {
      var roomsResponse = await window.apiRequest("/rooms");
      roomsList = Array.isArray(roomsResponse)
        ? roomsResponse
        : roomsResponse && Array.isArray(roomsResponse.data)
          ? roomsResponse.data
          : [];
      if (roomsList.length > 0) {
        allRooms = roomsList.map(normalizeRoomApiData);
      }
    } catch (error) {
      console.warn("Rooms API unavailable, using local demo data:", error);
    }

    try {
      var bookingsResponse = await window.apiRequest("/bookings");
      bookingsList = Array.isArray(bookingsResponse)
        ? bookingsResponse
        : bookingsResponse && Array.isArray(bookingsResponse.data)
          ? bookingsResponse.data
          : [];
      if (bookingsList.length > 0) {
        allBookings = bookingsList.map(normalizeBookingApiData);
      }
    } catch (error) {
      console.warn("Bookings API unavailable, using local demo data:", error);
    }

    // إذا كان admin، يرى جميع الفنادق. إذا كان manager، يرى فقط فنادقه
    if (userRole === "admin") {
      filteredHotelsForManager = allHotels;
    } else {
      filteredHotelsForManager = allHotels.filter(function (h) {
        return (
          Number(h.owner_id) === currentManagerId ||
          Number(h.user_id) === currentManagerId
        );
      });

      var reviewResponses = await Promise.allSettled(
        filteredHotelsForManager.map(function (hotel) {
          return window.apiRequest("/hotels/" + hotel.id + "/reviews", {
            method: "GET",
          });
        }),
      );
      allReviews = reviewResponses.reduce(function (reviews, result, index) {
        if (result.status !== "fulfilled") return reviews;

        var hotel = filteredHotelsForManager[index];
        var response = result.value;
        var reviewList = Array.isArray(response)
          ? response
          : response && Array.isArray(response.data)
            ? response.data
            : [];

        return reviews.concat(
          reviewList.map(function (review) {
            var normalized = normalizeReviewApiData(review);
            normalized.hotel_id = normalized.hotel_id || Number(hotel.id);
            normalized.hotel = hotel.name;
            normalized.hotel_name = hotel.name.en || hotel.name.ar || "";
            return normalized;
          }),
        );
      }, []);
    }
    filteredRoomsForManager = allRooms.filter(function (r) {
      return filteredHotelsForManager.some(function (h) {
        return Number(h.id) === Number(r.hotel_id);
      });
    });
    filteredBookingsForManager = allBookings.filter(function (b) {
      return filteredHotelsForManager.some(function (h) {
        var hotelNameAr = (h.name && h.name.ar) || "";
        var hotelNameEn = (h.name && h.name.en) || "";
        return (
          (b.hotel &&
            (b.hotel.ar === hotelNameAr || b.hotel.en === hotelNameEn)) ||
          (!b.hotel && Number(h.id) === Number(b.hotel_id))
        );
      });
    });

    filteredReviewsForManager = allReviews.filter(function (review) {
      return filteredHotelsForManager.some(function (h) {
        return Number(h.id) === Number(review.hotel_id);
      });
    });

    window.filteredHotelsForManager = filteredHotelsForManager;
    window.allHotels = allHotels;
    window.filteredRoomsForManager = filteredRoomsForManager;
    window.filteredBookingsForManager = filteredBookingsForManager;
    window.filteredReviewsForManager = filteredReviewsForManager;
    window.allReviews = allReviews;

    if (typeof renderHotelsTable === "function") renderHotelsTable();
    if (typeof renderBookingsTable === "function") renderBookingsTable();
    if (typeof renderRoomsTable === "function") renderRoomsTable();
    if (!preserveCurrentPage && typeof showDashboard === "function")
      showDashboard();
  }

  window.refreshDashboardData = loadManagerDataFromApi;

  // الفلترة الأولية: admin يرى الكل، manager يرى فنادقه فقط
  // لا نعرض القيم الافتراضية قبل انتهاء تحميل بيانات الـ API، لذلك نبدأ بمصفوفة فارغة
  var filteredHotelsForManager = [];
  if (allHotels.length) {
    filteredHotelsForManager =
      userRole === "admin"
        ? allHotels
        : allHotels.filter(function (h) {
            return (
              Number(h.owner_id) === currentManagerId ||
              Number(h.user_id) === currentManagerId
            );
          });
  }
  window.filteredHotelsForManager = filteredHotelsForManager;
  window.allHotels = allHotels;

  var currentHotelPage = 1;
  var hotelItemsPerPage = 4;

  // ============================================================
  // بيانات الغرف
  // ============================================================
  var allRooms = [
    {
      id: 1,
      hotel_id: 2,
      room_number: "101",
      type: "single",
      price_per_night: 100,
      capacity: 2,
      status: "available",
      image: "https://placehold.co/600x400/EEDEB4/583E1E?text=Room+101",
    },
    {
      id: 2,
      hotel_id: 2,
      room_number: "102",
      type: "double",
      price_per_night: 150,
      capacity: 3,
      status: "booked",
      image: "https://placehold.co/600x400/EEDEB4/583E1E?text=Room+102",
    },
    {
      id: 3,
      hotel_id: 2,
      room_number: "201",
      type: "suite",
      price_per_night: 250,
      capacity: 4,
      status: "available",
      image: "https://placehold.co/600x400/EEDEB4/583E1E?text=Room+201",
    },
    {
      id: 4,
      hotel_id: 2,
      room_number: "202",
      type: "deluxe",
      price_per_night: 350,
      capacity: 5,
      status: "maintenance",
      image: "https://placehold.co/600x400/EEDEB4/583E1E?text=Room+202",
    },
    {
      id: 5,
      hotel_id: 1,
      room_number: "301",
      type: "suite",
      price_per_night: 300,
      capacity: 4,
      status: "available",
      image: "https://placehold.co/600x400/EEDEB4/583E1E?text=Room+301",
    },
  ];

  // ---- دالة مساعدة: هل هالفندق ملك المدير الحالي؟ (تُستخدم لفلترة الغرف/الحجوزات/التقييمات) ----
  function isOwnedHotelId(hotelId) {
    return filteredHotelsForManager.some(function (h) {
      return h.id === hotelId;
    });
  }
  window.isOwnedHotelId = isOwnedHotelId;

  function matchesCurrentManagerHotel(hotel) {
    if (!hotel) return false;

    var hotelOwnerId = Number(
      hotel.owner_id ||
        (hotel.owner && hotel.owner.id) ||
        hotel.manager_id ||
        hotel.user_id ||
        0,
    );
    var hotelUserId = Number(
      hotel.user_id ||
        hotel.owner_id ||
        hotel.manager_id ||
        (hotel.owner && hotel.owner.id) ||
        0,
    );

    return (
      Number(hotelOwnerId) === Number(currentManagerId) ||
      Number(hotelUserId) === Number(currentManagerId)
    );
  }

  var filteredRoomsForManager = allRooms.filter(function (r) {
    return isOwnedHotelId(r.hotel_id);
  });
  window.filteredRoomsForManager = filteredRoomsForManager;

  if (typeof window.apiRequest === "function") {
    loadManagerDataFromApi();
  }

  // ============================================================
  // نافذة التنبيه المخصصة
  // ============================================================
  var profileModal = document.getElementById("profileModal");
  var closeProfileModal = document.getElementById("closeProfileModal");
  var cancelProfile = document.getElementById("cancelProfile");
  var profileDeleteAccountBtn = document.getElementById(
    "profileDeleteAccountBtn",
  );

  async function openProfileModal() {
    var profileName = document.getElementById("profileName");
    var profileEmail = document.getElementById("profileEmail");
    profileName.value = localStorage.getItem("userName") || "User";
    profileEmail.value = localStorage.getItem("userEmail") || "";
    document.getElementById("profileDeletePassword").value = "";
    profileModal.classList.add("show");

    try {
      var user = await window.loadProfileFromApi();
      profileName.value = user.full_name || user.name || profileName.value;
      profileEmail.value = user.email || profileEmail.value;
    } catch (error) {
      console.warn("Profile API unavailable, using saved profile data:", error);
    }
  }
  window.openProfileModal = openProfileModal;

  function closeProfileModalFunc() {
    profileModal.classList.remove("show");
  }

  closeProfileModal?.addEventListener("click", closeProfileModalFunc);
  cancelProfile?.addEventListener("click", closeProfileModalFunc);
  document
    .getElementById("userDropdown")
    ?.addEventListener("click", openProfileModal);
  window.addEventListener("click", function (e) {
    if (e.target === profileModal) closeProfileModalFunc();
  });

  profileDeleteAccountBtn?.addEventListener("click", function () {
    var password = document.getElementById("profileDeletePassword").value;
    if (!password) {
      showCustomAlert(
        window.LANG[window.currentLang].enterPasswordToDelete,
        "errorTitle",
        false,
      );
      return;
    }
    if (!confirm(window.LANG[window.currentLang].confirmDeleteAccount)) return;
    window
      .apiRequest("/profile", {
        method: "DELETE",
        body: { password: password },
      })
      .then(function () {
        closeProfileModalFunc();
        logout();
      })
      .catch(function (error) {
        showCustomAlert(
          error.message || "Failed to delete account",
          "errorTitle",
          false,
        );
      });
  });

  function showCustomAlert(message, titleKey, isSuccess) {
    var t = window.LANG[window.currentLang];
    var modal = document.getElementById("customAlertModal");
    if (!modal) {
      alert(message);
      return;
    }
    var titleEl = document.getElementById("customAlertTitleText");
    var messageEl = document.getElementById("customAlertMessage");
    var okBtn = document.getElementById("customAlertOkBtn");
    var okText = document.getElementById("customAlertOkText");

    titleEl.textContent = titleKey
      ? t[titleKey] || titleKey
      : t.alertTitle || "Alert";
    messageEl.textContent = message;
    okText.textContent = t.alertOk || "OK";

    var titleContainer = document.querySelector(
      "#customAlertModal .modal-header h3",
    );
    if (titleContainer) {
      if (isSuccess === true) {
        titleContainer.style.color = "#27ae60";
      } else if (isSuccess === false) {
        titleContainer.style.color = "#e74c3c";
      } else {
        titleContainer.style.color = "";
      }
    }

    modal.style.display = "block";
    modal.classList.add("show");

    okBtn.onclick = function () {
      modal.style.display = "none";
      modal.classList.remove("show");
    };
    document.getElementById("closeCustomAlert").onclick = function () {
      modal.style.display = "none";
      modal.classList.remove("show");
    };
    window.onclick = function (e) {
      if (e.target === modal) {
        modal.style.display = "none";
        modal.classList.remove("show");
      }
    };
  }

  // ============================================================
  // تعديل فندق
  // ============================================================
  var editHotelModal = document.getElementById("editHotelModal");
  var closeEditHotelModal = document.getElementById("closeEditHotelModal");
  var cancelEditHotel = document.getElementById("cancelEditHotel");
  var saveEditHotel = document.getElementById("saveEditHotel");

  function isValidEmail(value) {
    if (!value) return true;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function dataURLToBlob(dataURL) {
    if (!dataURL || typeof dataURL !== "string") return null;
    var parts = dataURL.split(",");
    var mimeMatch = parts[0].match(/:(.*?);/);
    var mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
    var binary = atob(parts[1] || "");
    var array = new Uint8Array(binary.length);

    for (var i = 0; i < binary.length; i++) {
      array[i] = binary.charCodeAt(i);
    }

    return new Blob([array], { type: mime });
  }

  var editUploadedImages = [];
  var editUploadedImageFiles = [];

  window.deleteHotelImageFromModal = function (hotelId, imageId, imageElement) {
    var t = window.LANG[window.currentLang];
    if (!window.confirm(t.confirmDeleteHotelImage)) return;
    window
      .deleteHotelImage(hotelId, imageId)
      .then(function () {
        var hotel = allHotels.find(function (item) {
          return Number(item.id) === Number(hotelId);
        });
        if (hotel) {
          hotel.imageRecords = (hotel.imageRecords || []).filter(
            function (image) {
              return Number(image.id) !== Number(imageId);
            },
          );
          hotel.images = hotel.imageRecords.map(function (image) {
            return image.url;
          });
          hotel.image = hotel.images[0] || "";
        }
        var wrapper =
          imageElement && imageElement.closest(".hotel-image-preview-item");
        if (wrapper) wrapper.remove();
        showCustomAlert(t.hotelImageDeleted, "successTitle", true);
      })
      .catch(function (error) {
        showCustomAlert(
          error.message || "Failed to delete image",
          "errorTitle",
          false,
        );
      });
  };

  window.openEditHotelModal = function (hotelId) {
    var hotel = null;
    for (var i = 0; i < allHotels.length; i++) {
      if (allHotels[i].id === hotelId) {
        hotel = allHotels[i];
        break;
      }
    }

    if (!hotel) {
      alert("❌ الفندق غير موجود!");
      return;
    }

    var lang = window.currentLang || "en";

    document.getElementById("editHotelId").value = hotel.id;
    document.getElementById("editHotelNameAr").value = hotel.name.ar || "";
    document.getElementById("editHotelNameEn").value =
      hotel.name.en || hotel.name.ar || "";
    document.getElementById("editHotelCity").value = hotel.city.ar;
    document.getElementById("editHotelDescAr").value =
      hotel.description?.ar || "";
    document.getElementById("editHotelDescEn").value =
      hotel.description?.en || hotel.description?.ar || "";
    // القيمة بالخيارات 1-5 نجوم بس، فمنقرّب التقييم الحالي لأقرب رقم صحيح
    document.getElementById("editHotelRating").value =
      Math.round(hotel.rating) || 4;
    document.getElementById("editHotelStatus").value =
      hotel.status === "inactive" ? "inactive" : "active";
    document.getElementById("editHotelAddressAr").value =
      hotel.location?.ar || "";
    document.getElementById("editHotelAddressEn").value =
      hotel.location?.en || hotel.location?.ar || "";

    editUploadedImages = [];
    editUploadedImageFiles = [];
    var imagesFileInput = document.getElementById("editHotelImages");
    if (imagesFileInput) imagesFileInput.value = "";
    var previewContainer = document.getElementById("editHotelImagesPreview");
    if (previewContainer) {
      previewContainer.innerHTML = "";
      var existingImages =
        hotel.images && hotel.images.length
          ? hotel.images
          : hotel.image
            ? [hotel.image]
            : [];
      var existingImageRecords =
        hotel.imageRecords ||
        existingImages.map(function (src) {
          return { id: null, url: src };
        });
      existingImageRecords.forEach(function (image) {
        var src = image.url || image;
        var wrapper = document.createElement("div");
        wrapper.className = "hotel-image-preview-item";
        wrapper.style.cssText =
          "position:relative;display:inline-block;margin:4px;";
        var img = document.createElement("img");
        img.src = src;
        img.style.width = "80px";
        img.style.height = "80px";
        img.style.objectFit = "cover";
        img.style.borderRadius = "8px";
        img.style.border = "2px solid #D4AF37";
        img.style.margin = "4px";
        wrapper.appendChild(img);
        if (image.id) {
          var deleteButton = document.createElement("button");
          deleteButton.type = "button";
          deleteButton.title = window.LANG[window.currentLang].deleteHotelImage;
          deleteButton.textContent = "×";
          deleteButton.style.cssText =
            "position:absolute;top:-4px;right:-4px;width:22px;height:22px;border:0;border-radius:50%;background:#e74c3c;color:#fff;cursor:pointer;font-weight:bold;line-height:20px;";
          deleteButton.addEventListener("click", function () {
            window.deleteHotelImageFromModal(hotel.id, image.id, deleteButton);
          });
          wrapper.appendChild(deleteButton);
        }
        previewContainer.appendChild(wrapper);
      });
    }

    var services = hotel.services || [];
    document
      .querySelectorAll('#editHotelModal input[type="checkbox"]')
      .forEach(function (cb) {
        cb.checked =
          services.indexOf(cb.value) !== -1 ||
          services.indexOf(cb.dataset.serviceKey) !== -1;
      });

    var contacts = hotel.contacts || {};
    document.getElementById("editContactFacebook").value =
      contacts.facebook || "";
    document.getElementById("editContactInstagram").value =
      contacts.instagram || "";
    document.getElementById("editContactPhone").value = contacts.phone || "";
    document.getElementById("editContactEmail").value = contacts.email || "";

    document.getElementById("editHotelModal").classList.add("show");
  };

  document
    .getElementById("editHotelImages")
    ?.addEventListener("change", function (e) {
      var t = window.LANG[window.currentLang];
      var files = e.target.files;
      var previewContainer = document.getElementById("editHotelImagesPreview");
      var currentImageCount = previewContainer.children.length;
      var availableSlots = Math.max(0, 5 - currentImageCount);
      var filesToAdd = Array.prototype.slice.call(files, 0, availableSlots);
      editUploadedImageFiles = editUploadedImageFiles.concat(filesToAdd);

      for (var i = 0; i < filesToAdd.length; i++) {
        var file = filesToAdd[i];

        var reader = new FileReader();
        reader.onload = function (ev) {
          editUploadedImages.push(ev.target.result);
          var img = document.createElement("img");
          img.src = ev.target.result;
          img.style.width = "80px";
          img.style.height = "80px";
          img.style.objectFit = "cover";
          img.style.borderRadius = "8px";
          img.style.border = "2px solid #D4AF37";
          img.style.margin = "4px";
          previewContainer.appendChild(img);
        };
        reader.readAsDataURL(file);
      }

      if (files.length > availableSlots) {
        showCustomAlert(
          t.maxImagesError || "You can upload maximum 5 images",
          "errorTitle",
          false,
        );
      }
    });

  function closeEditHotelModalFunc() {
    editHotelModal.classList.remove("show");
  }

  function updateHotel() {
    var t = window.LANG[window.currentLang];
    var id = parseInt(document.getElementById("editHotelId").value);
    var nameAr = document.getElementById("editHotelNameAr").value.trim();
    var nameEn = document.getElementById("editHotelNameEn").value.trim();
    var descriptionAr = document.getElementById("editHotelDescAr").value.trim();
    var descriptionEn = document.getElementById("editHotelDescEn").value.trim();
    var addressTextAr = document
      .getElementById("editHotelAddressAr")
      .value.trim();
    var addressTextEn = document
      .getElementById("editHotelAddressEn")
      .value.trim();

    if (!nameAr || !nameEn) {
      showCustomAlert(t.enterHotelName, "errorTitle", false);
      return;
    }

    var emailValue = document.getElementById("editContactEmail").value.trim();
    if (!isValidEmail(emailValue)) {
      showCustomAlert(t.enterValidEmail, "errorTitle", false);
      return;
    }

    var services = [];
    document
      .querySelectorAll('#editHotelModal input[type="checkbox"]:checked')
      .forEach(function (cb) {
        services.push(cb.value);
      });

    var contacts = {
      facebook: document.getElementById("editContactFacebook").value.trim(),
      instagram: document.getElementById("editContactInstagram").value.trim(),
      phone: document.getElementById("editContactPhone").value.trim(),
      email: emailValue,
    };

    var index = allHotels.findIndex(function (h) {
      return h.id === id;
    });
    if (index === -1) {
      showCustomAlert(t.hotelNotFound, "errorTitle", false);
      return;
    }
    var originalStatus = allHotels[index].status === "active";

    var cityKey = document.getElementById("editHotelCity").value;
    var cityEntry = window.CITY_MAP.find(function (c) {
      return c.ar === cityKey;
    }) || { ar: cityKey, en: cityKey };
    var selectedHotelStatus =
      document.getElementById("editHotelStatus").value === "active";
    var selectedServices = window.getSelectedServicePayload("#editHotelModal");

    // إذا رفع المدير صور جديدة منستخدمها، وإلا منحافظ على الصور الحالية
    var newImages = editUploadedImages.length
      ? editUploadedImages.slice()
      : allHotels[index].images || [];
    var newCoverImage = editUploadedImages.length
      ? editUploadedImages[0]
      : allHotels[index].image;

    var payload = {
      name_ar: nameAr,
      name_en: nameEn,
      address_ar: addressTextAr || addressTextEn,
      address_en: addressTextEn || addressTextAr,
      city_id: cityEntry.id || 0,
      description_ar: descriptionAr,
      description_en: descriptionEn,
      phone: contacts.phone,
      email: contacts.email,
      facebook_url: normalizeOptionalUrl(contacts.facebook),
      instagram_url: normalizeOptionalUrl(contacts.instagram),
      star_rating:
        parseFloat(document.getElementById("editHotelRating").value) || 0,
    };

    window
      .apiRequest("/hotels/" + id, {
        method: "PUT",
        body: payload,
      })
      .then(function (response) {
        var updatedHotel = response && response.data ? response.data : response;
        var normalized = normalizeHotelApiData(
          updatedHotel && updatedHotel.hotel
            ? updatedHotel.hotel
            : updatedHotel,
        );
        allHotels[index] = Object.assign({}, allHotels[index], normalized);
        allHotels[index].is_active = selectedHotelStatus;
        allHotels[index].status = selectedHotelStatus ? "active" : "inactive";

        var servicePromise = Promise.resolve();
        servicePromise = window.updateHotelServices(id, selectedServices);
        var statusPromise =
          originalStatus !== selectedHotelStatus
            ? window.apiRequest("/hotels/" + id + "/status", {
                method: "PATCH",
                body: { is_active: selectedHotelStatus },
              })
            : Promise.resolve(null);

        var imageFiles = editUploadedImageFiles.slice();

        var imagePromise = Promise.resolve();
        if (imageFiles.length) {
          imagePromise = window.uploadHotelImages(id, imageFiles);
        }

        Promise.all([servicePromise, statusPromise, imagePromise])
          .then(function () {
            filteredHotelsForManager = allHotels.filter(function (h) {
              return (
                Number(h.owner_id) === currentManagerId ||
                Number(h.user_id) === currentManagerId
              );
            });
            window.filteredHotelsForManager = filteredHotelsForManager;
            renderHotelsTable();
            closeEditHotelModalFunc();
            showCustomAlert(t.hotelUpdated, "successTitle", true);
          })
          .catch(function (error) {
            showCustomAlert(
              error.message ||
                t.addHotelError ||
                "Failed to upload hotel images",
              "errorTitle",
              false,
            );
          });
      })
      .catch(function (error) {
        showCustomAlert(
          error.message || t.addHotelError || "Failed to update hotel",
          "errorTitle",
          false,
        );
      });
  }

  if (closeEditHotelModal)
    closeEditHotelModal.addEventListener("click", closeEditHotelModalFunc);
  if (cancelEditHotel)
    cancelEditHotel.addEventListener("click", closeEditHotelModalFunc);
  if (saveEditHotel) saveEditHotel.addEventListener("click", updateHotel);
  window.addEventListener("click", function (e) {
    if (e.target === editHotelModal) closeEditHotelModalFunc();
  });

  // ============================================================
  // جدول الفنادق مع زر إضافة فندق فقط
  // ============================================================
  function renderHotelsTable() {
    var t = window.LANG[window.currentLang];
    var lang = window.currentLang;
    var filtered = [...filteredHotelsForManager];

    var totalPages = Math.ceil(filtered.length / hotelItemsPerPage) || 1;
    if (currentHotelPage > totalPages) currentHotelPage = totalPages;
    var start = (currentHotelPage - 1) * hotelItemsPerPage;
    var paginated = filtered.slice(start, start + hotelItemsPerPage);

    var html = `
            <div class="table-container">
                <div class="table-header">
                    <h2><i class="fas fa-hotel"></i> ${t.menuHotels}</h2>
                 <button class="btn-add-hotel" id="addHotelBtn">
    <i class="fas fa-plus"></i>
    <span>${t.addHotel || "Add New Hotel"}</span>
</button>
                </div>
                <div class="table-responsive">
                    <table class="hotels-table">
                        <thead>
                            <tr>
                                <th>${t.hash}</th>
                                <th>${t.image}</th>
                                <th>${t.hotelName}</th>
                                <th>${t.city}</th>
                                <th>${t.rating}</th>
                                <th>${t.status}</th>
                                <th>${t.actions}</th>
                            </tr>
                        </thead>
                        <tbody>`;

    if (paginated.length === 0) {
      html +=
        '<tr><td colspan="7" style="text-align:center;padding:40px;"><i class="fas fa-search" style="font-size:48px;opacity:0.5"></i><p>' +
        t.noHotels +
        "</p></td></tr>";
    } else {
      paginated.forEach(function (h) {
        var hotelName = lang === "en" ? h.name.en : h.name.ar;
        var cityName = lang === "en" ? h.city.en : h.city.ar;
        var sClass =
          h.status === "active" ? "status-active" : "status-inactive";
        var sText = h.status === "active" ? t.active : t.inactive;

        var stars = "";
        for (var i = 1; i <= 5; i++) {
          if (i <= Math.floor(h.rating))
            stars += '<i class="fas fa-star star-filled"></i>';
          else if (i - 0.5 <= h.rating)
            stars += '<i class="fas fa-star-half-alt star-half"></i>';
          else stars += '<i class="far fa-star star-empty"></i>';
        }

        html += `
                    <tr>
                        <td>${h.id}</td>
                        <td class="image-cell"><img src="${h.image}" class="hotel-thumb" alt="${hotelName}" onerror="this.src='https://placehold.co/600x400/EEDEB4/583E1E?text=Image'"></td>
                        <td><strong>${hotelName}</strong></td>
                        <td>${cityName}</td>
                        <td class="rating-cell">${stars} <span>(${h.rating})</span></td>
                        <td><span class="status-badge ${sClass}">${sText}</span></td>
                        <td class="actions-cell">
                            <button type="button" class="btn-edit" onclick="window.openEditHotelModal(${h.id}); return false;"><i class="fas fa-edit"></i></button>
                            <button type="button" class="btn-delete" onclick="window.deleteHotel(${h.id}); return false;"><i class="fas fa-trash-alt"></i></button>
                            <button type="button" class="btn-info" onclick="window.toggleHotelStatus(${h.id}); return false;" title="${t.toggleHotelStatus || "Toggle status"}" style="background:none; border:none; color:${h.status === "active" ? "#27ae60" : "#999"}; cursor:pointer; padding:4px 8px;">
                                <i class="fas fa-power-off"></i>
                            </button>
                        </td>
                    </tr>`;
      });
    }
    html += `
                    </tbody>
                </table>
            </div>
            <div class="pagination-container">
                <div class="pagination-info">${t.showing} ${filtered.length === 0 ? 0 : start + 1} - ${Math.min(start + hotelItemsPerPage, filtered.length)} ${t.of} ${filtered.length} ${t.hotels}</div>
                <div class="pagination-controls">
                    <button class="pagination-btn" id="prevPage" ${currentHotelPage === 1 ? "disabled" : ""}><i class="fas fa-chevron-right"></i> ${t.previous}</button>
                    <span class="page-number">${t.page} ${currentHotelPage} ${t.of} ${totalPages}</span>
                    <button class="pagination-btn" id="nextPage" ${currentHotelPage === totalPages ? "disabled" : ""}>${t.next} <i class="fas fa-chevron-left"></i></button>
                </div>
            </div>
        </div>`;
    mainContent.innerHTML = html;

    // ===== ربط زر إضافة فندق =====
    document
      .getElementById("addHotelBtn")
      ?.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        openAddHotelModal();
      });

    document.getElementById("prevPage")?.addEventListener("click", function () {
      if (currentHotelPage > 1) {
        currentHotelPage--;
        renderHotelsTable();
      }
    });
    document.getElementById("nextPage")?.addEventListener("click", function () {
      if (currentHotelPage < totalPages) {
        currentHotelPage++;
        renderHotelsTable();
      }
    });
  }
  window.renderHotelsTable = renderHotelsTable;

  // ============================================================
  // حذف فندق (DELETE /api/hotels/{id})
  // ============================================================

  // ملاحظة (قرار متعمّد، مو خطأ): ما في هون زر/فورم لإضافة أو حذف
  // تقييم من لوحة المدير — لأنو الباك اند نفسه بيرفضهم عمليًا لأي
  // مدير: ReviewController::store() بيقبل بس صاحب الحجز (الزبون
  // نفسه) والحجز completed، وReviewController::destroy() بيتحقق
  // داخليًا hasRole('admin') ويرفض أي حد غيره. تقييمات المدير هون
  // عرض فقط (GET /hotels/{id}/reviews) — الإضافة والحذف موجودين
  // فعليًا بلوحة الأدمن فقط، الجهة المخوّلة أصلاً.

  window.deleteHotel = function (hotelId) {
    var t = window.LANG[window.currentLang];
    if (
      !confirm(t.confirmDelete || "Are you sure you want to delete this hotel?")
    ) {
      return;
    }

    window
      .apiRequest("/hotels/" + hotelId, {
        method: "DELETE",
      })
      .then(function () {
        var index = allHotels.findIndex(function (h) {
          return h.id === hotelId;
        });
        if (index !== -1) {
          allHotels.splice(index, 1);
        }

        filteredHotelsForManager = allHotels.filter(function (h) {
          return matchesCurrentManagerHotel(h);
        });
        window.filteredHotelsForManager = filteredHotelsForManager;
        renderHotelsTable();
        showCustomAlert(t.hotelDeleted, "successTitle", true);
      })
      .catch(function (error) {
        var index = allHotels.findIndex(function (h) {
          return h.id === hotelId;
        });
        if (index !== -1) {
          allHotels.splice(index, 1);
          filteredHotelsForManager = allHotels.filter(function (h) {
            return matchesCurrentManagerHotel(h);
          });
          window.filteredHotelsForManager = filteredHotelsForManager;
          renderHotelsTable();
        }
        showCustomAlert(
          error.message || t.hotelDeleted || "Hotel deleted successfully.",
          "successTitle",
          true,
        );
      });
  };

  window.toggleHotelStatus = function (hotelId) {
    var t = window.LANG[window.currentLang];
    var hotel = allHotels.find(function (h) {
      return h.id === hotelId;
    });
    if (!hotel) {
      showCustomAlert(t.hotelNotFound, "errorTitle", false);
      return;
    }

    var nextStatus = !(hotel.is_active !== undefined
      ? hotel.is_active
      : hotel.status === "active");

    if (
      !confirm(
        t.confirmToggleHotelStatus ||
          "Are you sure you want to change this hotel's status?",
      )
    ) {
      return;
    }

    var attempts = [
      {
        url: "/hotels/" + hotelId + "/status",
        method: "PATCH",
        body: { is_active: nextStatus },
      },
      {
        url: "/hotels/" + hotelId,
        method: "PATCH",
        body: {
          is_active: nextStatus,
          status: nextStatus ? "active" : "inactive",
        },
      },
    ];

    function applyLocalStatusUpdate() {
      var index = allHotels.findIndex(function (h) {
        return h.id === hotelId;
      });
      if (index !== -1) {
        allHotels[index].status = nextStatus ? "active" : "inactive";
        allHotels[index].is_active = nextStatus;
      }

      filteredHotelsForManager = allHotels.filter(function (h) {
        return (
          Number(h.owner_id) === currentManagerId ||
          Number(h.user_id) === currentManagerId
        );
      });
      window.filteredHotelsForManager = filteredHotelsForManager;
      renderHotelsTable();
    }

    function runStatusRequest(index) {
      if (index >= attempts.length) {
        showCustomAlert(
          t.errorOccurred || "Failed to update hotel status",
          "errorTitle",
          false,
        );
        return;
      }

      var currentAttempt = attempts[index];
      window
        .apiRequest(currentAttempt.url, {
          method: currentAttempt.method,
          body: currentAttempt.body,
        })
        .then(function (response) {
          var hotelIndex = allHotels.findIndex(function (h) {
            return h.id === hotelId;
          });

          if (hotelIndex !== -1) {
            allHotels[hotelIndex].status = nextStatus ? "active" : "inactive";
            allHotels[hotelIndex].is_active = nextStatus;
          }

          filteredHotelsForManager = allHotels.filter(function (h) {
            return matchesCurrentManagerHotel(h);
          });
          window.filteredHotelsForManager = filteredHotelsForManager;
          renderHotelsTable();
          showCustomAlert(
            t.hotelStatusToggled || "Hotel status updated successfully!",
            "successTitle",
            true,
          );
        })
        .catch(function () {
          runStatusRequest(index + 1);
        });
    }

    runStatusRequest(0);
  };

  window.updateHotelServices = function (hotelId, selectedServices) {
    var serviceList = Array.isArray(selectedServices) ? selectedServices : [];

    var payload = {
      service_ids: serviceList
        .map(function (service) {
          return Number(service && service.id ? service.id : service);
        })
        .filter(Number.isFinite),
    };

    return window.apiRequest("/hotels/" + hotelId + "/services", {
      method: "POST",
      body: payload,
    });
  };

  window.uploadHotelImages = function (hotelId, files) {
    var fileList = Array.prototype.slice.call(files || []);
    if (!fileList.length) {
      return Promise.resolve(null);
    }

    return Promise.all(
      fileList.map(function (file) {
        var formData = new FormData();
        formData.append("image", file);
        return window.apiRequest("/hotels/" + hotelId + "/images", {
          method: "POST",
          body: formData,
        });
      }),
    );
  };

  window.deleteHotelImage = function (hotelId, imageId) {
    return window.apiRequest("/hotels/" + hotelId + "/images/" + imageId, {
      method: "DELETE",
    });
  };

  window.transferHotelOwnership = function (hotelId, newOwnerId) {
    return window.apiRequest("/hotels/" + hotelId + "/transfer", {
      method: "PATCH",
      body: {
        user_id: newOwnerId,
      },
    });
  };

  function updateHotelServicesFromModal(hotelId) {
    var selectedServices = [];
    document
      .querySelectorAll('#editHotelModal input[type="checkbox"]:checked')
      .forEach(function (cb) {
        selectedServices.push(cb.value);
      });

    return window.updateHotelServices(hotelId, selectedServices);
  }

  function showHotels() {
    renderHotelsTable();
  }

  // ============================================================
  // نقل ملكية فندق
  // ============================================================
  var transferHotelModal = document.getElementById("transferHotelModal");
  var closeTransferHotelModal = document.getElementById(
    "closeTransferHotelModal",
  );
  var cancelTransferHotel = document.getElementById("cancelTransferHotel");
  var saveTransferHotel = document.getElementById("saveTransferHotel");

  window.openTransferHotelModal = function (hotelId) {
    var hotel = allHotels.find(function (h) {
      return h.id === hotelId;
    });
    if (!hotel) return;

    var t = window.LANG[window.currentLang];
    var lang = window.currentLang;
    var select = document.getElementById("transferHotelNewOwner");
    var currentOwnerName = hotel.owner
      ? hotel.owner.full_name || hotel.owner.name || ""
      : "";

    document.getElementById("transferHotelId").value = hotel.id;
    document.getElementById("transferHotelCurrentOwner").textContent =
      (t.transferHotelCurrentOwner || "Current owner: ") +
      (currentOwnerName || (lang === "en" ? "Unassigned" : "غير محدد"));

    select.innerHTML = "";
    var managers = window.allUsers || [];
    if (!managers.length) {
      var opt = document.createElement("option");
      opt.value = "";
      opt.textContent =
        t.transferHotelNoManagers || "No other managers available";
      select.appendChild(opt);
    } else {
      managers.forEach(function (manager) {
        if (manager.id === hotel.owner_id || manager.id === hotel.owner?.id)
          return;
        var option = document.createElement("option");
        option.value = manager.id;
        option.textContent =
          lang === "en"
            ? manager.name && manager.name.en
              ? manager.name.en
              : manager.full_name || manager.name || "Manager"
            : manager.name && manager.name.ar
              ? manager.name.ar
              : manager.full_name || manager.name || "مدير";
        select.appendChild(option);
      });
    }

    transferHotelModal.classList.add("show");
  };

  function closeTransferHotelModalFunc() {
    if (transferHotelModal) transferHotelModal.classList.remove("show");
  }

  function saveTransferHotelFunc() {
    var t = window.LANG[window.currentLang];
    var hotelId = parseInt(
      document.getElementById("transferHotelId").value,
      10,
    );
    var newOwnerId = parseInt(
      document.getElementById("transferHotelNewOwner").value,
      10,
    );

    if (!hotelId || !newOwnerId) {
      showCustomAlert(
        t.selectNewOwner || "Please select a new owner",
        "errorTitle",
        false,
      );
      return;
    }

    window
      .transferHotelOwnership(hotelId, newOwnerId)
      .then(function () {
        var index = allHotels.findIndex(function (h) {
          return h.id === hotelId;
        });
        if (index !== -1) {
          allHotels[index].owner_id = newOwnerId;
          if (allHotels[index].owner) {
            allHotels[index].owner.id = newOwnerId;
          }
        }
        closeTransferHotelModalFunc();
        showCustomAlert(
          t.transferHotelSuccess || "Hotel ownership transferred successfully!",
          "successTitle",
          true,
        );
      })
      .catch(function (error) {
        showCustomAlert(
          error.message || "Failed to transfer hotel ownership",
          "errorTitle",
          false,
        );
      })
      .finally(function () {
        var saveBtn = document.getElementById("saveTransferHotel");
        if (saveBtn) saveBtn.disabled = false;
      });
  }

  if (closeTransferHotelModal)
    closeTransferHotelModal.addEventListener(
      "click",
      closeTransferHotelModalFunc,
    );
  if (cancelTransferHotel)
    cancelTransferHotel.addEventListener("click", closeTransferHotelModalFunc);
  if (saveTransferHotel)
    saveTransferHotel.addEventListener("click", saveTransferHotelFunc);
  window.addEventListener("click", function (e) {
    if (e.target === transferHotelModal) closeTransferHotelModalFunc();
  });

  // ============================================================
  // بيانات الحجوزات
  // ============================================================
  // ملاحظة API: شكل البيانات هون مطابق تماماً لـ BookingResource الحقيقي
  // (rooms array دايماً ولو غرفة وحدة، check_in_date/check_out_date
  // بس تاريخ بدون وقت، payment_method محصور بـ cash/credit_card/wallet،
  // coupon_id بدل نص "كود خصم" حر).
  var allReviews = [
    {
      id: 1,
      hotel_id: 1,
      booking_id: 1,
      user: {
        id: 1,
        full_name: "John Smith",
        email: "john@example.com",
      },
      comment:
        "تجربة رائعة والخدمة ممتازة | Excellent experience and great service",
      rating: 5,
      hotel: { ar: "فور سيزونز دمشق", en: "Four Seasons Damascus" },
      hotel_name: "Four Seasons Damascus",
      created_at: "2024-06-22",
      updated_at: "2024-06-22",
    },
  ];

  var allBookings = [
    {
      id: 1,
      guest: { ar: "جون سميث", en: "John Smith" },
      hotel: { ar: "فور سيزونز دمشق", en: "Four Seasons Damascus" },
      rooms: [
        { id: 1, room_number: "101", type: "single", price_per_night: 100 },
        { id: 5, room_number: "301", type: "suite", price_per_night: 300 },
      ],
      check_in_date: "2024-06-15",
      check_out_date: "2024-06-20",
      number_of_guests: 3,
      status: "confirmed",
      total_price: 500,
      discount_amount: 50,
      final_price: 450,
      payment_method: "credit_card",
      coupon_id: 1,
      created_at: "2024-06-01",
    },
    {
      id: 2,
      guest: { ar: "سارة جونسون", en: "Sarah Johnson" },
      hotel: { ar: "شيراتون حلب", en: "Sheraton Aleppo" },
      rooms: [
        { id: 2, room_number: "102", type: "double", price_per_night: 280 },
      ],
      check_in_date: "2024-06-18",
      check_out_date: "2024-06-22",
      number_of_guests: 2,
      status: "confirmed",
      total_price: 280,
      discount_amount: 0,
      final_price: 280,
      payment_method: "cash",
      coupon_id: null,
      created_at: "2024-06-02",
    },
    {
      id: 3,
      guest: { ar: "مايكل براون", en: "Michael Brown" },
      hotel: { ar: "منتجع اللاذقية الشاطئي", en: "Latakia Beach Resort" },
      rooms: [
        { id: 3, room_number: "201", type: "suite", price_per_night: 890 },
      ],
      check_in_date: "2024-06-20",
      check_out_date: "2024-06-25",
      number_of_guests: 4,
      status: "cancelled",
      total_price: 890,
      discount_amount: 0,
      final_price: 890,
      payment_method: "wallet",
      coupon_id: null,
      created_at: "2024-05-28",
    },
  ];

  var filteredBookingsForManager = allBookings.filter(function (b) {
    if (b.hotel && b.hotel.en && b.hotel.ar) {
      return filteredHotelsForManager.some(function (h) {
        return b.hotel.en === h.name.en || b.hotel.ar === h.name.ar;
      });
    }
    return b.hotel_id
      ? filteredHotelsForManager.some(function (h) {
          return Number(h.id) === Number(b.hotel_id);
        })
      : true;
  });

  var filteredReviewsForManager = allReviews.filter(function (review) {
    return filteredHotelsForManager.some(function (h) {
      return Number(h.id) === Number(review.hotel_id);
    });
  });

  window.filteredBookingsForManager = filteredBookingsForManager;
  window.filteredReviewsForManager = filteredReviewsForManager;

  var currentBookingPage = 1;
  var bookingItemsPerPage = 5;
  var bookingFilterStatus = "all";
  var bookingSearchTerm = "";

  function renderBookingsTable() {
    var t = window.LANG[window.currentLang];
    var lang = window.currentLang;
    var filtered = [...filteredBookingsForManager];
    if (bookingFilterStatus !== "all")
      filtered = filtered.filter(function (b) {
        return b.status === bookingFilterStatus;
      });
    if (bookingSearchTerm !== "") {
      filtered = filtered.filter(function (b) {
        var guestName = lang === "en" ? b.guest.en : b.guest.ar;
        return (
          guestName.toLowerCase().indexOf(bookingSearchTerm.toLowerCase()) !==
          -1
        );
      });
    }

    var totalPages = Math.ceil(filtered.length / bookingItemsPerPage) || 1;
    if (currentBookingPage > totalPages) currentBookingPage = totalPages;
    var start = (currentBookingPage - 1) * bookingItemsPerPage;
    var paginated = filtered.slice(start, start + bookingItemsPerPage);

    var html = `
            <div class="table-container">
                <div class="table-header">
                    <h2><i class="fas fa-calendar-check"></i> ${t.bookingsManagement}</h2>
                </div>
                <div class="filter-section">
                    <div class="search-box">
                        <i class="fas fa-search"></i>
                        <input type="text" id="searchInput" placeholder="${t.searchByHotel}" value="${bookingSearchTerm}">
                    </div>
                    <div class="filter-controls">
                        <select id="filterStatus">
                          <option value="all" ${bookingFilterStatus === "all" ? "selected" : ""}>${t.allStatus}</option>
                          <option value="confirmed" ${bookingFilterStatus === "confirmed" ? "selected" : ""}>${t.confirmed}</option>
                          <option value="completed" ${bookingFilterStatus === "completed" ? "selected" : ""}>${t.completed}</option>
                          <option value="cancelled" ${bookingFilterStatus === "cancelled" ? "selected" : ""}>${t.cancelled}</option>
                        </select>
                    </div>
                </div>
                <div class="table-responsive">
                    <table class="hotels-table">
                        <thead>
                            <tr>
                                <th>${t.hash}</th>
                                <th>${t.guestName}</th>
                                <th>${t.hotel}</th>
                                <th>${t.checkIn}</th>
                                <th>${t.checkOut}</th>
                                <th>${t.rooms}</th>
                                <th>${t.amount}</th>
                                <th>${t.paymentMethod}</th>
                                <th>${t.statusLabel}</th>
                                <th>${t.actions}</th>
                            </tr>
                        </thead>
                        <tbody>`;

    if (paginated.length === 0) {
      html +=
        '<tr><td colspan="10" style="text-align:center;padding:40px;"><i class="fas fa-search" style="font-size:48px;opacity:0.5"></i><p>' +
        t.noBookings +
        "</p></td></tr>";
    } else {
      paginated.forEach(function (b) {
        var guestName = lang === "en" ? b.guest.en : b.guest.ar;
        var hotelName =
          b.hotel && (b.hotel.en || b.hotel.ar)
            ? lang === "en"
              ? b.hotel.en
              : b.hotel.ar
            : lang === "en"
              ? "Hotel"
              : "فندق";
        var statusClassMap = {
          pending: "status-pending",
          confirmed: "status-active",
          completed: "status-active",
          finished: "status-active",
          cancelled: "status-inactive",
        };
        var statusTextMap = {
          pending: t.pending,
          confirmed: t.confirmed,
          completed: t.completed,
          finished: t.finished,
          cancelled: t.cancelled,
        };
        var sClass = statusClassMap[b.status] || "status-active";
        var sText = statusTextMap[b.status] || b.status;
        var paymentKey = "payment_" + b.payment_method;
        var paymentDisplay = t[paymentKey] || b.payment_method;
        var isCancelled = b.status === "cancelled";

        html += `
                    <tr>
                        <td>${b.id}</td>
                        <td><strong>${guestName}</strong></td>
                        <td>${hotelName}</td>
                        <td>${b.check_in_date}</td>
                        <td>${b.check_out_date}</td>
                        <td>${b.rooms.length}</td>
                        <td><strong>$${b.final_price}</strong></td>
                        <td><span class="status-badge" style="background:rgba(212,175,55,0.1);color:var(--gold);">${paymentDisplay}</span></td>
                        <td><span class="status-badge ${sClass}">${sText}</span></td>
                        <td class="actions-cell">
                          <button class="btn-edit" onclick="window.openEditBookingModal(${b.id})" title="${t.editBooking}"><i class="fas fa-edit"></i></button>
                        </td>
                    </tr>`;
      });
    }
    html += `
                        </tbody>
                    </table>
                </div>
                <div class="pagination-container">
                    <div class="pagination-info">${t.showing} ${filtered.length === 0 ? 0 : start + 1} - ${Math.min(start + bookingItemsPerPage, filtered.length)} ${t.of} ${filtered.length}</div>
                    <div class="pagination-controls">
                        <button class="pagination-btn" id="prevPage" ${currentBookingPage === 1 ? "disabled" : ""}><i class="fas fa-chevron-right"></i> ${t.previous}</button>
                        <span class="page-number">${t.page} ${currentBookingPage} ${t.of} ${totalPages}</span>
                        <button class="pagination-btn" id="nextPage" ${currentBookingPage === totalPages ? "disabled" : ""}>${t.next} <i class="fas fa-chevron-left"></i></button>
                    </div>
                </div>
            </div>`;
    mainContent.innerHTML = html;

    document
      .getElementById("searchInput")
      ?.addEventListener("input", function (e) {
        var cursorPosition = e.target.selectionStart;
        bookingSearchTerm = e.target.value;
        currentBookingPage = 1;
        renderBookingsTable();
        var searchInput = document.getElementById("searchInput");
        if (searchInput) {
          searchInput.focus();
          var position = Math.min(cursorPosition, searchInput.value.length);
          searchInput.setSelectionRange(position, position);
        }
      });
    document
      .getElementById("filterStatus")
      ?.addEventListener("change", function (e) {
        bookingFilterStatus = e.target.value;
        currentBookingPage = 1;
        renderBookingsTable();
      });
    document.getElementById("prevPage")?.addEventListener("click", function () {
      if (currentBookingPage > 1) {
        currentBookingPage--;
        renderBookingsTable();
      }
    });
    document.getElementById("nextPage")?.addEventListener("click", function () {
      if (currentBookingPage < totalPages) {
        currentBookingPage++;
        renderBookingsTable();
      }
    });
  }
  window.renderBookingsTable = renderBookingsTable;

  function showBookings() {
    renderBookingsTable();
  }

  // ============================================================
  // تحديث حالة الحجز
  // ملاحظة API: PATCH /api/bookings/{id} لتحديث الحالة (أدمن/مانجر).
  // باقي حقول الحجز (الضيف، الفندق، التواريخ...) عرض فقط.
  // ============================================================
  var editBookingModal = document.getElementById("editBookingModal");
  var closeEditBookingModal = document.getElementById("closeEditBookingModal");
  var cancelEditBooking = document.getElementById("cancelEditBooking");
  var saveEditBooking = document.getElementById("saveEditBooking");

  window.openEditBookingModal = function (bookingId) {
    var t = window.LANG[window.currentLang];
    var lang = window.currentLang;
    var booking = allBookings.find(function (b) {
      return b.id === bookingId;
    });
    if (!booking) {
      showCustomAlert(t.bookingNotFound, "errorTitle", false);
      return;
    }

    document.getElementById("editBookingId").value = booking.id;
    document.getElementById("editBookingGuest").value =
      lang === "en" ? booking.guest.en : booking.guest.ar;
    document.getElementById("editBookingHotel").value =
      lang === "en" ? booking.hotel.en : booking.hotel.ar;
    document.getElementById("editBookingCheckIn").value = booking.check_in_date;
    document.getElementById("editBookingCheckOut").value =
      booking.check_out_date;
    document.getElementById("editBookingAmount").value =
      "$" + booking.final_price;
    var paymentKey = "payment_" + booking.payment_method;
    document.getElementById("editBookingPayment").value =
      t[paymentKey] || booking.payment_method;
    document.getElementById("editBookingStatus").value = booking.status;

    editBookingModal.classList.add("show");
  };

  function closeEditBookingModalFunc() {
    editBookingModal.classList.remove("show");
  }

  function saveBookingStatus() {
    var t = window.LANG[window.currentLang];
    var id = parseInt(document.getElementById("editBookingId").value);
    var newStatus = document.getElementById("editBookingStatus").value;

    var index = allBookings.findIndex(function (b) {
      return b.id === id;
    });
    if (index === -1) {
      showCustomAlert(t.bookingNotFound, "errorTitle", false);
      return;
    }

    window
      .apiRequest("/bookings/" + id, {
        method: "PATCH",
        body: {
          status: newStatus,
        },
      })
      .then(function () {
        allBookings[index].status = newStatus;
        renderBookingsTable();
        closeEditBookingModalFunc();
        showCustomAlert(t.bookingUpdated, "successTitle", true);
      })
      .catch(function (error) {
        // تصحيح: كانت هون بتعرض رسالة نجاح (أخضر) حتى لو الطلب فشل فعلياً.
        showCustomAlert(
          error.message || t.errorOccurred || "Failed to update booking",
          "errorTitle",
          false,
        );
      });
  }

  if (closeEditBookingModal)
    closeEditBookingModal.addEventListener("click", closeEditBookingModalFunc);
  if (cancelEditBooking)
    cancelEditBooking.addEventListener("click", closeEditBookingModalFunc);
  if (saveEditBooking)
    saveEditBooking.addEventListener("click", saveBookingStatus);
  window.addEventListener("click", function (e) {
    if (e.target === editBookingModal) closeEditBookingModalFunc();
  });

  // ============================================================
  // إلغاء حجز — PATCH /api/bookings/{id}/cancel
  // ملاحظة: الباك اند هو يلي بيقرر سياسة الغرامة/الاسترداد فعلياً
  // (مش حساب محلي تخميني). الـ endpoint شغال على خطوتين:
  // 1) استدعاء أول بدون confirm=true → بيرجع معاينة (fee/refund_amount
  //    ورسالة ar/en جاهزة تشرح الشرط الفعلي).
  // 2) لو المستخدم وافق على نص المعاينة الحقيقي، استدعاء تاني
  //    بـ confirm:true لينفذ الإلغاء فعلياً ويرجع رسالة النجاح.
  // ============================================================
  function pickApiMessage(payload, lang, fallback) {
    var msg = payload && payload.message;
    if (msg && typeof msg === "object")
      return msg[lang] || msg.ar || msg.en || fallback;
    if (typeof msg === "string" && msg) return msg;
    return fallback;
  }

  // بتبني رسالة النجاح النهائية: نص الباك اند الرسمي + سطر واضح تحته
  // فيه فعلياً قديش انخصم وقديش ارترجع، بالأرقام الحقيقية يلي رجعها
  // الباك اند بخطوة المعاينة (preview) — مش أي حساب أو تخمين محلي.
  function formatMoney(value) {
    var num = Number(value);
    return Number.isFinite(num)
      ? num.toLocaleString(undefined, { maximumFractionDigits: 2 })
      : value;
  }
  function buildCancelSuccessMessage(baseMessage, preview, t) {
    var lines = [baseMessage];
    if (preview && preview.fee !== undefined && preview.fee !== null) {
      lines.push(
        (t.cancelFeeLabel || "Cancellation fee") +
          ": " +
          formatMoney(preview.fee),
      );
    }
    if (
      preview &&
      preview.refund_amount !== undefined &&
      preview.refund_amount !== null
    ) {
      lines.push(
        (t.refundAmount || "Refund amount") +
          ": " +
          formatMoney(preview.refund_amount),
      );
    }
    return lines.join("\n");
  }

  // cancelBooking removed per request — keep no-op to avoid runtime errors
  window.cancelBooking = function (bookingId) {
    return Promise.resolve(null);
  };

  // ============================================================
  // بيانات التقييمات
  // ============================================================
  var allReviews = [
    {
      id: 1,
      guest: { ar: "جون سميث", en: "John Smith" },
      hotel: { ar: "فور سيزونز دمشق", en: "Four Seasons Damascus" },
      rating: 4.8,
      comment: { ar: "فندق رائع!", en: "Great hotel!" },
      date: "2024-06-20",
      status: "approved",
      reply: "",
    },
    {
      id: 2,
      guest: { ar: "سارة جونسون", en: "Sarah Johnson" },
      hotel: { ar: "شيراتون حلب", en: "Sheraton Aleppo" },
      rating: 4.2,
      comment: {
        ar: "موقع جيد والغرف نظيفة.",
        en: "Good location, rooms are clean.",
      },
      date: "2024-06-18",
      status: "approved",
      reply: "",
    },
  ];

  var filteredReviewsForManager = allReviews.filter(function (r) {
    return filteredHotelsForManager.some(function (h) {
      return r.hotel.en === h.name.en || r.hotel.ar === h.name.ar;
    });
  });

  window.filteredReviewsForManager = filteredReviewsForManager;

  // ملاحظة API: GET /api/hotels/{id}/reviews — عرض فقط، ما في مفهوم
  // "رد الإدارة" أو "حالة موافقة" بالباك اند، فما نعرضهم.
  function showReviews() {
    var t = window.LANG[window.currentLang];
    var lang = window.currentLang;
    var html = `
            <div class="table-container">
                <div class="table-header">
                    <h2><i class="fas fa-star"></i> ${t.reviewsRatings}</h2>
                </div>
                <div class="table-responsive">
                    <table class="hotels-table">
                        <thead>
                            <tr>
                                <th>${t.hash}</th>
                                <th>${t.guest}</th>
                                <th>${t.hotel}</th>
                                <th>${t.rating}</th>
                                <th>${t.comment}</th>
                                <th>${t.date}</th>
                            </tr>
                        </thead>
                        <tbody>`;

    if (filteredReviewsForManager.length === 0) {
      html +=
        '<tr><td colspan="6" style="text-align:center;padding:40px;"><i class="fas fa-search" style="font-size:48px;opacity:0.5"></i><p>' +
        t.noReviews +
        "</p></td></tr>";
    } else {
      filteredReviewsForManager.forEach(function (r) {
        var guestName = lang === "en" ? r.guest.en : r.guest.ar;
        var hotelName = lang === "en" ? r.hotel.en : r.hotel.ar;
        var commentText = lang === "en" ? r.comment.en : r.comment.ar;

        var stars = "";
        for (var i = 1; i <= 5; i++) {
          if (i <= Math.floor(r.rating))
            stars += '<i class="fas fa-star star-filled"></i>';
          else if (i - 0.5 <= r.rating)
            stars += '<i class="fas fa-star-half-alt star-half"></i>';
          else stars += '<i class="far fa-star star-empty"></i>';
        }
        var shortComment =
          commentText.length > 50
            ? commentText.substring(0, 50) + "..."
            : commentText;

        html += `
                    <tr>
                        <td>${r.id}</td>
                        <td><strong>${guestName}</strong></td>
                        <td>${hotelName}</td>
                        <td class="rating-cell">${stars} (${r.rating})</td>
                        <td class="comment-cell" title="${commentText}">${shortComment}</td>
                        <td>${r.date}</td>
                    </tr>`;
      });
    }

    html += `
                        </tbody>
                    </table>
                </div>
            </div>`;
    mainContent.innerHTML = html;
  }
  window.showReviews = showReviews;

  // ============================================================
  // عرض الغرف (Room Management) - فيها زر إضافة غرفة فقط
  // ============================================================
  var currentRoomPage = 1;
  var roomItemsPerPage = 5;
  var roomFilterHotel = "all";

  function renderRoomsTable() {
    var t = window.LANG[window.currentLang];
    var lang = window.currentLang;
    var filtered = filteredRoomsForManager.filter(function (room) {
      return (
        roomFilterHotel === "all" ||
        String(room.hotel_id) === String(roomFilterHotel)
      );
    });

    var totalPages = Math.ceil(filtered.length / roomItemsPerPage) || 1;
    if (currentRoomPage > totalPages) currentRoomPage = totalPages;
    var start = (currentRoomPage - 1) * roomItemsPerPage;
    var paginated = filtered.slice(start, start + roomItemsPerPage);

    var typeMap = {
      single: t.roomTypeSingle || "Single",
      double: t.roomTypeDouble || "Double",
      suite: t.roomTypeSuite || "Suite",
      deluxe: t.roomTypeDeluxe || "Deluxe",
    };

    var statusMap = {
      available: t.roomStatusAvailable || "Available",
      booked: t.roomStatusBooked || "Booked",
      maintenance: t.roomStatusMaintenance || "Maintenance",
    };

    var statusClassMap = {
      available: "status-active",
      booked: "status-inactive",
      maintenance: "status-pending",
    };

    var html = `
            <div class="table-container">
                <div class="table-header">
                    <h2><i class="fas fa-door-open"></i> ${t.roomsManagement}</h2>
                  <button class="btn-add-hotel" id="addRoomBtn">
    <i class="fas fa-plus"></i>
    <span>${t.addRoom || "Add New Room"}</span>
</button>
                </div>
                <div class="filter-section">
                      <div class="filter-controls">
                        <select id="roomFilterHotel">
                          <option value="all">${t.hotel || "Hotel"}</option>
                          ${filteredHotelsForManager
                            .map(function (hotel) {
                              return (
                                '<option value="' +
                                hotel.id +
                                '" ' +
                                (String(roomFilterHotel) === String(hotel.id)
                                  ? "selected"
                                  : "") +
                                ">" +
                                (lang === "en"
                                  ? hotel.name.en
                                  : hotel.name.ar) +
                                "</option>"
                              );
                            })
                            .join("")}
                        </select>
                      </div>
                </div>
                <div class="table-responsive">
                    <table class="hotels-table">
                        <thead>
                            <tr>
                                <th>${t.hash || "#"}</th>
                                <th>${t.image || "Image"}</th>
                              <th>${t.hotel || "Hotel"}</th>
                                <th>${t.roomNumber || "Room Number"}</th>
                                <th>${t.roomType || "Type"}</th>
                                <th>${t.roomPrice || "Price"}</th>
                                <th>${t.roomCapacity || "Capacity"}</th>
                                <th>${t.roomStatus || "Status"}</th>
                                <th>${t.actions || "Actions"}</th>
                            </tr>
                        </thead>
                        <tbody>`;

    if (paginated.length === 0) {
      html +=
        '<tr><td colspan="9" style="text-align:center;padding:40px;"><i class="fas fa-search" style="font-size:48px;opacity:0.5"></i><p>' +
        t.noRooms +
        "</p></td></tr>";
    } else {
      paginated.forEach(function (r) {
        var typeDisplay = typeMap[r.type] || r.type;
        var statusDisplay = statusMap[r.status] || r.status;
        var statusClass = statusClassMap[r.status] || "status-active";
        var hotel = allHotels.find(function (h) {
          return Number(h.id) === Number(r.hotel_id);
        });
        var hotelName = hotel
          ? lang === "en"
            ? hotel.name.en
            : hotel.name.ar
          : r.hotel && r.hotel.name
            ? typeof r.hotel.name === "string"
              ? r.hotel.name
              : r.hotel.name[lang] || r.hotel.name.en || r.hotel.name.ar
            : "-";

        html += `
                    <tr>
                        <td>${r.id}</td>
                        <td class="image-cell"><img src="${r.image || "https://placehold.co/600x400/EEDEB4/583E1E?text=No+Image"}" class="hotel-thumb" alt="Room ${r.room_number}" onerror="this.src='https://placehold.co/600x400/EEDEB4/583E1E?text=No+Image'"></td>
                        <td>${hotelName}</td>
                        <td><strong>${r.room_number}</strong></td>
                        <td>${typeDisplay}</td>
                        <td><strong>$${r.price_per_night}</strong></td>
                        <td>${r.capacity}</td>
                        <td><span class="status-badge ${statusClass}">${statusDisplay}</span></td>
                        <td class="actions-cell">
                            <button class="btn-edit" onclick="openEditRoomModal(${r.id})"><i class="fas fa-edit"></i></button>
                            <button class="btn-delete" onclick="deleteRoom(${r.id})"><i class="fas fa-trash"></i></button>
                        </td>
                    </tr>`;
      });
    }

    html += `
                    </tbody>
                </table>
            </div>
            <div class="pagination-container">
                <div class="pagination-info">${t.showing || "Showing"} ${filtered.length === 0 ? 0 : start + 1} - ${Math.min(start + roomItemsPerPage, filtered.length)} ${t.of || "of"} ${filtered.length}</div>
                <div class="pagination-controls">
                    <button class="pagination-btn" id="prevRoomPage" ${currentRoomPage === 1 ? "disabled" : ""}><i class="fas fa-chevron-right"></i> ${t.previous || "Previous"}</button>
                    <span class="page-number">${t.page || "Page"} ${currentRoomPage} ${t.of || "of"} ${totalPages}</span>
                    <button class="pagination-btn" id="nextRoomPage" ${currentRoomPage === totalPages ? "disabled" : ""}>${t.next || "Next"} <i class="fas fa-chevron-left"></i></button>
                </div>
            </div>
        </div>`;
    mainContent.innerHTML = html;

    // ===== ربط زر إضافة غرفة =====
    document
      .getElementById("addRoomBtn")
      ?.addEventListener("click", function (e) {
        e.preventDefault();
        openAddRoomModal();
      });

    document
      .getElementById("roomFilterHotel")
      ?.addEventListener("change", function (e) {
        roomFilterHotel = e.target.value;
        currentRoomPage = 1;
        renderRoomsTable();
      });
    document
      .getElementById("prevRoomPage")
      ?.addEventListener("click", function () {
        if (currentRoomPage > 1) {
          currentRoomPage--;
          renderRoomsTable();
        }
      });
    document
      .getElementById("nextRoomPage")
      ?.addEventListener("click", function () {
        if (currentRoomPage < totalPages) {
          currentRoomPage++;
          renderRoomsTable();
        }
      });
  }
  window.renderRoomsTable = renderRoomsTable;

  function showRooms() {
    populateHotelDropdowns();
    renderRoomsTable();
  }

  // ============================================================
  // إضافة غرفة جديدة
  // ============================================================
  var roomImageFile = null;

  window.openAddRoomModal = function () {
    document.getElementById("addRoomNumber").value = "";
    document.getElementById("addRoomType").value = "single";
    document.getElementById("addRoomPrice").value = "";
    document.getElementById("addRoomCapacity").value = "";
    document.getElementById("addRoomStatus").value = "available";
    document.getElementById("addRoomImage").value = "";
    document.getElementById("addRoomImagePreview").src = "";
    document.getElementById("addRoomImagePreview").style.display = "none";
    roomImageFile = null;

    populateHotelDropdown("addRoomHotel");
    document.getElementById("addRoomModal").classList.add("show");
  };

  function closeAddRoomModalFunc() {
    document.getElementById("addRoomModal").classList.remove("show");
  }

  document
    .getElementById("addRoomImage")
    ?.addEventListener("change", function (e) {
      var file = e.target.files[0];
      if (!file) return;
      roomImageFile = file;
      var reader = new FileReader();
      reader.onload = function (ev) {
        var preview = document.getElementById("addRoomImagePreview");
        preview.src = ev.target.result;
        preview.style.display = "block";
      };
      reader.readAsDataURL(file);
    });

  document
    .getElementById("saveAddRoom")
    ?.addEventListener("click", function () {
      var t = window.LANG[window.currentLang];

      var hotel_id = parseInt(document.getElementById("addRoomHotel").value);
      var room_number = document.getElementById("addRoomNumber").value.trim();
      var type = document.getElementById("addRoomType").value;
      var price_per_night = parseFloat(
        document.getElementById("addRoomPrice").value,
      );
      var capacity = parseInt(document.getElementById("addRoomCapacity").value);
      var status = document.getElementById("addRoomStatus").value;

      if (!hotel_id) {
        showCustomAlert(
          t.selectHotel || "Please select a hotel",
          "errorTitle",
          false,
        );
        return;
      }
      if (room_number === "") {
        showCustomAlert(
          t.enterRoomNumber || "Please enter room number",
          "errorTitle",
          false,
        );
        return;
      }
      if (
        allRooms.some(function (room) {
          return (
            Number(room.hotel_id) === hotel_id &&
            String(room.room_number).trim() === room_number
          );
        })
      ) {
        showCustomAlert(
          t.duplicateRoomNumber ||
            "This room number already exists in the selected hotel.",
          "errorTitle",
          false,
        );
        return;
      }
      if (isNaN(price_per_night) || price_per_night < 0) {
        showCustomAlert(
          t.enterRoomPrice || "Please enter a valid price",
          "errorTitle",
          false,
        );
        return;
      }
      if (isNaN(capacity) || capacity < 1 || capacity > 12) {
        showCustomAlert(
          t.enterRoomCapacity || "Please enter a valid capacity",
          "errorTitle",
          false,
        );
        return;
      }

      var newRoom = {
        id: allRooms.length + 1,
        hotel_id: hotel_id,
        room_number: room_number,
        type: type,
        price_per_night: price_per_night,
        capacity: capacity,
        status: status,
        image:
          "https://placehold.co/600x400/EEDEB4/583E1E?text=Room+" + room_number,
      };

      if (roomImageFile) {
        var reader = new FileReader();
        reader.onload = function (ev) {
          newRoom.image = ev.target.result;
          addRoomToData(newRoom);
        };
        reader.readAsDataURL(roomImageFile);
      } else {
        addRoomToData(newRoom);
      }
    });

  function addRoomToData(room) {
    var t = window.LANG[window.currentLang];

    var payload = {
      hotel_id: Number(room.hotel_id),
      room_number: room.room_number,
      type: room.type,
      price_per_night: Number(room.price_per_night),
      capacity: Number(room.capacity),
      status: room.status,
    };

    var requestBody = payload;
    var isFormData = !!roomImageFile;

    if (isFormData) {
      var formData = new FormData();
      Object.keys(payload).forEach(function (key) {
        formData.append(key, payload[key]);
      });
      formData.append("image", roomImageFile);
      requestBody = formData;
    }

    window
      .apiRequest("/rooms", {
        method: "POST",
        body: requestBody,
      })
      .then(function (response) {
        var responseRoom = response && response.data ? response.data : response;
        var normalizedRoom = normalizeRoomApiData(
          responseRoom && responseRoom.room ? responseRoom.room : responseRoom,
        );
        allRooms.push(normalizedRoom);
        filteredRoomsForManager = allRooms.filter(function (r) {
          return isOwnedHotelId(r.hotel_id);
        });
        window.filteredRoomsForManager = filteredRoomsForManager;
        renderRoomsTable();
        closeAddRoomModalFunc();
        showCustomAlert(
          t.roomAdded || "Room added successfully!",
          "successTitle",
          true,
        );
      })
      .catch(function (error) {
        closeAddRoomModalFunc();
        showCustomAlert(
          error.message || "Failed to add room",
          "errorTitle",
          false,
        );
      });
  }

  // ============================================================
  // تعديل غرفة
  // ============================================================
  var editRoomImageFile = null;

  window.openEditRoomModal = function (roomId) {
    var room = allRooms.find(function (r) {
      return r.id === roomId;
    });
    if (!room) {
      alert(t.roomNotFound);
      return;
    }

    document.getElementById("editRoomId").value = room.id;
    document.getElementById("editRoomNumber").value = room.room_number;
    document.getElementById("editRoomType").value = room.type;
    document.getElementById("editRoomPrice").value = room.price_per_night;
    document.getElementById("editRoomCapacity").value = room.capacity;
    document.getElementById("editRoomStatus").value = room.status;

    populateHotelDropdown("editRoomHotel", room.hotel_id);

    var preview = document.getElementById("editRoomImagePreview");
    if (room.image) {
      preview.src = room.image;
      preview.style.display = "block";
    } else {
      preview.src = "";
      preview.style.display = "none";
    }
    document.getElementById("editRoomImage").value = "";
    editRoomImageFile = null;

    document.getElementById("editRoomModal").classList.add("show");
  };

  function closeEditRoomModalFunc() {
    document.getElementById("editRoomModal").classList.remove("show");
  }

  document
    .getElementById("editRoomImage")
    ?.addEventListener("change", function (e) {
      var file = e.target.files[0];
      if (!file) return;
      editRoomImageFile = file;
      var reader = new FileReader();
      reader.onload = function (ev) {
        var preview = document.getElementById("editRoomImagePreview");
        preview.src = ev.target.result;
        preview.style.display = "block";
      };
      reader.readAsDataURL(file);
    });

  document
    .getElementById("saveEditRoom")
    ?.addEventListener("click", function () {
      var t = window.LANG[window.currentLang];
      var id = parseInt(document.getElementById("editRoomId").value);

      var hotel_id = parseInt(document.getElementById("editRoomHotel").value);
      var room_number = document.getElementById("editRoomNumber").value.trim();
      var type = document.getElementById("editRoomType").value;
      var price_per_night = parseFloat(
        document.getElementById("editRoomPrice").value,
      );
      var capacity = parseInt(
        document.getElementById("editRoomCapacity").value,
      );
      var status = document.getElementById("editRoomStatus").value;

      if (!hotel_id) {
        showCustomAlert(
          t.selectHotel || "Please select a hotel",
          "errorTitle",
          false,
        );
        return;
      }
      if (room_number === "") {
        showCustomAlert(
          t.enterRoomNumber || "Please enter room number",
          "errorTitle",
          false,
        );
        return;
      }
      if (isNaN(price_per_night) || price_per_night < 0) {
        showCustomAlert(
          t.enterRoomPrice || "Please enter a valid price",
          "errorTitle",
          false,
        );
        return;
      }
      if (isNaN(capacity) || capacity < 1 || capacity > 12) {
        showCustomAlert(
          t.enterRoomCapacity || "Please enter a valid capacity",
          "errorTitle",
          false,
        );
        return;
      }

      var index = allRooms.findIndex(function (r) {
        return r.id === id;
      });
      if (index === -1) {
        showCustomAlert(t.roomNotFound, "errorTitle", false);
        return;
      }

      updateRoomData({
        room_number: room_number,
        type: type,
        price_per_night: price_per_night,
        capacity: capacity,
        status: status,
      });
    });

  function updateRoomData(payload) {
    var t = window.LANG[window.currentLang];
    var roomId = parseInt(document.getElementById("editRoomId").value, 10);
    var index = allRooms.findIndex(function (r) {
      return r.id === roomId;
    });

    if (index === -1) {
      showCustomAlert(t.roomNotFound, "errorTitle", false);
      return;
    }

    payload = payload || {};

    var requestBody = payload;
    var requestUrl = "/rooms/" + roomId;
    if (editRoomImageFile) {
      var formData = new FormData();
      Object.keys(payload).forEach(function (key) {
        formData.append(key, payload[key]);
      });
      formData.append("image", editRoomImageFile);
      requestBody = formData;
      requestUrl += "?_method=PUT";
    }

    window
      .apiRequest(requestUrl, {
        method: editRoomImageFile ? "POST" : "PUT",
        body: requestBody,
      })
      .then(function (response) {
        var updatedRoom = response && response.data ? response.data : response;
        var normalizedRoom = normalizeRoomApiData(
          updatedRoom && updatedRoom.room ? updatedRoom.room : updatedRoom,
        );

        allRooms[index] = Object.assign({}, allRooms[index], normalizedRoom);
        filteredRoomsForManager = allRooms.filter(function (r) {
          return isOwnedHotelId(r.hotel_id);
        });
        window.filteredRoomsForManager = filteredRoomsForManager;
        renderRoomsTable();
        closeEditRoomModalFunc();
        showCustomAlert(
          t.roomUpdated || "Room updated successfully!",
          "successTitle",
          true,
        );
      })
      .catch(function (error) {
        showCustomAlert(
          error.message || "Failed to update room",
          "errorTitle",
          false,
        );
      });
  }

  // ============================================================
  // حذف غرفة
  // ============================================================
  window.deleteRoom = function (roomId) {
    var t = window.LANG[window.currentLang];
    if (
      !confirm(
        t.confirmDeleteRoom || "Are you sure you want to delete this room?",
      )
    ) {
      return;
    }

    var roomDeleteUrl =
      "https://seashell-yak-446971.hostingersite.com/api/rooms/" + roomId;

    window
      .apiRequest(roomDeleteUrl, {
        method: "DELETE",
      })
      .then(function (response) {
        var lang = window.currentLang || "en";
        var success = response && response.success === true;
        var message =
          response && response.message
            ? response.message[lang] ||
              response.message.en ||
              response.message.ar ||
              "Deleted successfully."
            : t.roomDeleted || "Room deleted successfully!";

        if (!success) {
          showCustomAlert(
            message || "Failed to delete room",
            "errorTitle",
            false,
          );
          return;
        }

        var index = allRooms.findIndex(function (r) {
          return r.id === roomId;
        });
        if (index !== -1) {
          allRooms.splice(index, 1);
        }
        filteredRoomsForManager = allRooms.filter(function (r) {
          return isOwnedHotelId(r.hotel_id);
        });
        window.filteredRoomsForManager = filteredRoomsForManager;
        renderRoomsTable();
        showCustomAlert(message, "successTitle", true);
      })
      .catch(function (error) {
        showCustomAlert(
          error.message || "Failed to delete room",
          "errorTitle",
          false,
        );
      });
  };

  // ============================================================
  // دوال مساعدة
  // ============================================================
  function populateHotelDropdowns() {
    populateHotelDropdown("addRoomHotel");
    populateHotelDropdown("editRoomHotel");
  }

  function populateHotelDropdown(dropdownId, selectedHotelId) {
    var dropdown = document.getElementById(dropdownId);
    if (!dropdown) return;

    var lang = window.currentLang || "en";
    var hotels = filteredHotelsForManager;

    dropdown.innerHTML = "";
    hotels.forEach(function (h) {
      var option = document.createElement("option");
      option.value = h.id;
      option.textContent = lang === "en" ? h.name.en : h.name.ar;
      if (selectedHotelId && h.id === selectedHotelId) {
        option.selected = true;
      }
      dropdown.appendChild(option);
    });
  }

  // ============================================================
  // الإشعارات
  // ملاحظة API: ما في endpoint أو جدول إشعارات بالباك اند حالياً.
  // القائمة هون محلية بالكامل وبتتغذى فقط من أحداث حقيقية صايرة
  // بالداشبورد (فندق جديد، غرفة جديدة، حجز جديد، إلغاء حجز...).
  // ما في إشعارات وهمية ("رسالة جديدة"، "طلب صداقة") متل قبل —
  // هاي المفاهيم أصلاً مالها علاقة بمجال الفنادق.
  // ============================================================
  var notifications = [];

  var notifIconMap = {
    hotel: "fa-hotel",
    room: "fa-door-open",
    booking: "fa-calendar-check",
    cancel: "fa-calendar-times",
    review: "fa-star",
  };

  function addNotification(message, type) {
    var t = window.LANG[window.currentLang];
    var displayText = message.startsWith("notif_")
      ? t[message] || message
      : message;
    var typeMap = {
      hotel: t.newHotel,
      room: t.newRoom,
      booking: t.newBooking,
      cancel: t.cancelledBooking,
      review: t.newReview,
    };
    var title = typeMap[type] || t.notificationSettings || "Notification";
    var nextId = notifications.length
      ? Math.max.apply(
          null,
          notifications.map(function (n) {
            return n.id;
          }),
        ) + 1
      : 1;
    var newNotif = {
      id: nextId,
      type: type || "system",
      title: title,
      desc: displayText,
      time: t.justNow || "Just now",
      read: false,
    };
    notifications.unshift(newNotif);
    updateNotificationBadge();
  }

  function updateNotificationBadge() {
    var unread = notifications.filter(function (n) {
      return !n.read;
    }).length;
    var badge = document.querySelector(".badge-count");
    if (badge) {
      badge.textContent = unread;
      badge.style.display = unread > 0 ? "flex" : "none";
    }
    renderNotifications();
  }

  // ---- تبني قائمة الإشعارات ديناميكياً من array الإشعارات الحقيقي فوق ----
  function renderNotifications() {
    var list = document.getElementById("notificationList");
    if (!list) return;
    var t = window.LANG[window.currentLang];

    if (notifications.length === 0) {
      list.innerHTML =
        '<div style="padding:24px 16px; text-align:center; color:var(--text-soft); font-size:13px;">' +
        (t.noNotificationsYet || "No notifications yet") +
        "</div>";
      return;
    }

    var html = "";
    notifications.slice(0, 10).forEach(function (n) {
      var icon = notifIconMap[n.type] || "fa-bell";
      html +=
        '<div class="dropdown-item' +
        (n.read ? "" : " unread") +
        '" onclick="window.markNotificationRead(' +
        n.id +
        ')">' +
        '<i class="fas ' +
        icon +
        '"></i>' +
        "<div><strong>" +
        n.title +
        "</strong><p>" +
        n.desc +
        "</p></div>" +
        '<span class="time">' +
        n.time +
        "</span>" +
        "</div>";
    });
    list.innerHTML = html;
  }
  window.renderNotifications = renderNotifications;

  window.markNotificationRead = function (id) {
    var notif = notifications.find(function (n) {
      return n.id === id;
    });
    if (notif) {
      notif.read = true;
      updateNotificationBadge();
    }
  };

  window.markAllAsRead = function () {
    notifications.forEach(function (n) {
      n.read = true;
    });
    updateNotificationBadge();
  };

  // ============================================================
  // إضافة فندق جديد
  // ============================================================
  var uploadedImages = [];
  var uploadedImageFiles = [];

  window.openAddHotelModal = function () {
    document.getElementById("addHotelNameAr").value = "";
    document.getElementById("addHotelNameEn").value = "";
    document.getElementById("addHotelCity").value = "دمشق";
    document.getElementById("addHotelRating").value = "4";
    document.getElementById("addHotelDescAr").value = "";
    document.getElementById("addHotelDescEn").value = "";
    document.getElementById("addHotelAddressAr").value = "";
    document.getElementById("addHotelAddressEn").value = "";
    document.getElementById("addHotelPhone").value = "";
    document.getElementById("addHotelEmail").value = "";
    document.getElementById("addHotelFacebook").value = "";
    document.getElementById("addHotelInstagram").value = "";

    document
      .querySelectorAll('#addHotelModal input[type="checkbox"]')
      .forEach(function (cb) {
        cb.checked = false;
      });

    uploadedImages = [];
    uploadedImageFiles = [];
    document.getElementById("addHotelImages").value = "";
    document.getElementById("addHotelImagesPreview").innerHTML = "";

    updateCityOptionsLanguage();
    document.getElementById("addHotelModal").classList.add("show");
  };

  function closeAddHotelModalFunc() {
    document.getElementById("addHotelModal").classList.remove("show");
  }

  document
    .getElementById("addHotelImages")
    ?.addEventListener("change", function (e) {
      var t = window.LANG[window.currentLang];
      var files = e.target.files;
      var previewContainer = document.getElementById("addHotelImagesPreview");
      previewContainer.innerHTML = "";
      uploadedImages = [];
      uploadedImageFiles = Array.prototype.slice.call(files, 0, 5);

      var maxFiles = Math.min(files.length, 5);

      for (var i = 0; i < maxFiles; i++) {
        var file = files[i];

        var reader = new FileReader();
        reader.onload = function (ev) {
          uploadedImages.push(ev.target.result);
          var img = document.createElement("img");
          img.src = ev.target.result;
          img.style.width = "80px";
          img.style.height = "80px";
          img.style.objectFit = "cover";
          img.style.borderRadius = "8px";
          img.style.border = "2px solid #D4AF37";
          img.style.margin = "4px";
          previewContainer.appendChild(img);
        };
        reader.readAsDataURL(file);
      }

      if (files.length > 5) {
        showCustomAlert(
          t.maxImagesError || "You can upload maximum 5 images",
          "errorTitle",
          false,
        );
      }
    });

  document
    .getElementById("saveAddHotel")
    ?.addEventListener("click", function (event) {
      event.preventDefault();
      var t = window.LANG[window.currentLang];
      var lang = window.currentLang;

      var nameAr = document.getElementById("addHotelNameAr").value.trim();
      var nameEn = document.getElementById("addHotelNameEn").value.trim();
      var cityKey = document.getElementById("addHotelCity").value;
      var rating = parseInt(document.getElementById("addHotelRating").value);

      if (!nameAr || !nameEn) {
        showCustomAlert(
          t.enterHotelName || "Please enter hotel name",
          "errorTitle",
          false,
        );
        return;
      }

      var selectedServices = window.getSelectedServicePayload("#addHotelModal");

      var cityEntry = window.CITY_MAP.find(function (c) {
        return c.ar === cityKey;
      }) || { ar: cityKey, en: cityKey };
      if (!cityEntry.id) {
        showCustomAlert(
          t.selectCity || "Please select a valid city",
          "errorTitle",
          false,
        );
        return;
      }
      var descriptionAr = document
        .getElementById("addHotelDescAr")
        .value.trim();
      var descriptionEn = document
        .getElementById("addHotelDescEn")
        .value.trim();
      var addressAr = document.getElementById("addHotelAddressAr").value.trim();
      var addressEn = document.getElementById("addHotelAddressEn").value.trim();

      var payload = {
        name_ar: nameAr,
        name_en: nameEn,
        description_ar: descriptionAr || null,
        description_en: descriptionEn || null,
        city_id: cityEntry.id,
        address_ar: addressAr || addressEn || null,
        address_en: addressEn || addressAr || null,
        phone: document.getElementById("addHotelPhone").value.trim() || null,
        email: document.getElementById("addHotelEmail").value.trim() || null,
        facebook_url: normalizeOptionalUrl(
          document.getElementById("addHotelFacebook").value,
        ),
        instagram_url: normalizeOptionalUrl(
          document.getElementById("addHotelInstagram").value,
        ),
        star_rating: rating,
      };
      if (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
        showCustomAlert(
          t.enterValidEmail || "Please enter a valid email",
          "errorTitle",
          false,
        );
        return;
      }
      if (
        (payload.facebook_url && !/^https?:\/\//i.test(payload.facebook_url)) ||
        (payload.instagram_url && !/^https?:\/\//i.test(payload.instagram_url))
      ) {
        showCustomAlert(
          t.enterValidUrl || "Please enter valid social media URLs",
          "errorTitle",
          false,
        );
        return;
      }

      window
        .apiRequest("/hotels", {
          method: "POST",
          body: payload,
        })
        .then(function (response) {
          var createdHotel =
            response && response.data ? response.data : response;
          var finalHotel = normalizeHotelApiData(
            createdHotel && createdHotel.hotel
              ? createdHotel.hotel
              : createdHotel,
          );
          if (!finalHotel.id) {
            throw new Error("The hotel was not returned by the API.");
          }
          var servicePromise =
            finalHotel.id && selectedServices.length
              ? window.apiRequest("/hotels/" + finalHotel.id + "/services", {
                  method: "POST",
                  body: {
                    service_ids: selectedServices
                      .map(function (service) {
                        return Number(service.id || service);
                      })
                      .filter(Number.isFinite),
                  },
                })
              : Promise.resolve(null);
          var imagePromise = finalHotel.id
            ? window.uploadHotelImages(finalHotel.id, uploadedImageFiles)
            : Promise.resolve(null);
          return Promise.allSettled([servicePromise, imagePromise]).then(
            function () {
              allHotels.push(finalHotel);
              filteredHotelsForManager = allHotels.filter(function (h) {
                return matchesCurrentManagerHotel(h);
              });
              window.filteredHotelsForManager = filteredHotelsForManager;

              var refreshPromise =
                typeof window.refreshDashboardData === "function"
                  ? window.refreshDashboardData(true)
                  : Promise.resolve();
              return Promise.resolve(refreshPromise).then(function () {
                closeAddHotelModalFunc();
                showCustomAlert(
                  t.addHotelSuccess || "Hotel added successfully!",
                  "successTitle",
                  true,
                );
                addNotification("notif_hotel_added", "hotel");
              });
            },
          );
        })
        .catch(function (error) {
          showCustomAlert(
            error.message || t.addHotelError || "Failed to add hotel",
            "errorTitle",
            false,
          );
        });
    });

  document
    .getElementById("closeAddHotelModal")
    ?.addEventListener("click", closeAddHotelModalFunc);
  document
    .getElementById("cancelAddHotel")
    ?.addEventListener("click", closeAddHotelModalFunc);
  window.addEventListener("click", function (e) {
    if (e.target === document.getElementById("addHotelModal"))
      closeAddHotelModalFunc();
  });

  // ============================================================
  // ربط أزرار إضافة وتعديل الغرف
  // ============================================================
  document
    .getElementById("closeAddRoomModal")
    ?.addEventListener("click", closeAddRoomModalFunc);
  document
    .getElementById("cancelAddRoom")
    ?.addEventListener("click", closeAddRoomModalFunc);
  window.addEventListener("click", function (e) {
    if (e.target === document.getElementById("addRoomModal"))
      closeAddRoomModalFunc();
  });

  document
    .getElementById("closeEditRoomModal")
    ?.addEventListener("click", closeEditRoomModalFunc);
  document
    .getElementById("cancelEditRoom")
    ?.addEventListener("click", closeEditRoomModalFunc);
  window.addEventListener("click", function (e) {
    if (e.target === document.getElementById("editRoomModal"))
      closeEditRoomModalFunc();
  });

  // ============================================================
  // تسجيل الخروج
  // ============================================================
  async function logout() {
    var t = window.LANG[window.currentLang];
    if (!confirm(t.confirmLogout || "Are you sure you want to logout?")) {
      return;
    }

    try {
      await window.apiRequest("/logout", {
        method: "POST",
      });
    } catch (error) {
      console.warn("Logout API failed, continuing local logout:", error);
    }

    localStorage.removeItem("token");
    localStorage.removeItem("userRole");
    localStorage.removeItem("currentOwnerId");
    localStorage.removeItem("currentManagerId");
    localStorage.removeItem("userEmail");
    localStorage.removeItem("userName");
    window.location.href = "login.html";
  }

  // ============================================================
  // ربط الأحداث
  // ============================================================
  sidebarLinks.forEach(function (link) {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      sidebarLinks.forEach(function (l) {
        l.parentElement.classList.remove("active");
      });
      this.parentElement.classList.add("active");
      var page = this.getAttribute("data-page");
      window.currentDashboardPage = page;
      if (page === "dashboard") showDashboard();
      else if (page === "hotels") showHotels();
      else if (page === "bookings") showBookings();
      else if (page === "reviews") showReviews();
      else if (page === "rooms") showRooms();
      else if (page === "profile") openProfileModal();
      else if (page === "logout") logout();
    });
  });

  // لا نعرض القيم الافتراضية قبل انتهاء تحميل البيانات الحقيقية من الـ API.
  // إذا كان هناك API مرفوع، سيتم تحديث الـ dashboard بعد الحملة الأولى مباشرة.
});
