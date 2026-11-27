// ============================================================
// الفكرة 1: الترجمة الشاملة لكل الصفحات والنوافذ المنبثقة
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
  if (payload && payload.data && typeof payload.data === "object") {
    return formatApiError(payload.data);
  }
  return "Request failed";
}

function restoreInputFocus(inputId, cursorPosition) {
  var input = document.getElementById(inputId);
  if (!input) return;
  input.focus();
  var position = Math.min(cursorPosition, input.value.length);
  input.setSelectionRange(position, position);
}

function normalizeOptionalUrl(value) {
  var url = String(value || "").trim();
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : "https://" + url;
}

window.apiRequest = async function (endpoint, options) {
  var baseUrl = (
    localStorage.getItem("apiBaseUrl") || window.API_CONFIG.baseUrl
  ).replace(/\/+$/, "");
  var url = endpoint.startsWith("http")
    ? endpoint
    : baseUrl + (endpoint.startsWith("/") ? endpoint : "/" + endpoint);
  var requestOptions = Object.assign({ headers: {} }, options || {});
  requestOptions.headers = Object.assign(
    { Accept: "application/json" },
    requestOptions.headers || {},
  );
  var token = localStorage.getItem("token");
  if (token) requestOptions.headers.Authorization = "Bearer " + token;
  if (
    requestOptions.body &&
    typeof requestOptions.body !== "string" &&
    !(requestOptions.body instanceof FormData)
  ) {
    requestOptions.headers["Content-Type"] = "application/json";
    requestOptions.body = JSON.stringify(requestOptions.body);
  }
  var response = await fetch(url, requestOptions);
  var rawText = await response.text();
  var payload;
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

function serviceKey(name) {
  var value = String(name || "").toLowerCase();
  if (value.indexOf("wifi") !== -1) return "wifi";
  if (value.indexOf("parking") !== -1) return "parking";
  if (value.indexOf("restaurant") !== -1) return "restaurant";
  if (value.indexOf("breakfast") !== -1) return "breakfast";
  if (value.indexOf("pool") !== -1) return "pool";
  if (value.indexOf("gym") !== -1) return "gym";
  if (value.indexOf("cafe") !== -1) return "cafe";
  if (value.indexOf("buffet") !== -1) return "buffet";
  if (value.indexOf("wedding") !== -1) return "wedding";
  if (value.indexOf("child") !== -1 || value.indexOf("kids") !== -1)
    return "childcare";
  return value.replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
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
          serviceKey(service.en) +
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

window.createService = function (nameAr, nameEn) {
  return window.apiRequest("/services", {
    method: "POST",
    body: { name_ar: nameAr, name_en: nameEn },
  });
};

window.updateService = function (serviceId, nameAr, nameEn) {
  return window.apiRequest("/services/" + serviceId, {
    method: "PUT",
    body: { name_ar: nameAr, name_en: nameEn },
  });
};

window.deleteService = function (serviceId) {
  return window.apiRequest("/services/" + serviceId, { method: "DELETE" });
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
      if (typeof window.applyLanguage === "function") {
        window.applyLanguage(window.currentLang);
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

window.uploadHotelImages = function (hotelId, files) {
  var fileList = Array.prototype.slice.call(files || []);
  if (!fileList.length) return Promise.resolve(null);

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

function normalizeAdminHotel(hotel) {
  var source = hotel || {};
  var city = source.city && source.city.name ? source.city.name : {};
  var address = source.address || source.location || {};
  var contact = source.contact || {};
  return Object.assign({}, source, {
    id: Number(source.id || 0),
    owner_id: Number(
      source.owner_id ||
        source.manager_id ||
        (source.owner && source.owner.id) ||
        source.user_id ||
        0,
    ),
    name: source.name || {
      ar: source.name_ar || "",
      en: source.name_en || source.name_ar || "",
    },
    city_id: Number(source.city_id || (source.city && source.city.id) || 0),
    city: {
      ar: city.ar || source.city_ar || source.city || "",
      en: city.en || source.city_en || source.city || "",
    },
    description: source.description || {
      ar: source.description_ar || "",
      en: source.description_en || source.description_ar || "",
    },
    location:
      typeof address === "string"
        ? { ar: address, en: address }
        : {
            ar: address.ar || source.address_ar || "",
            en: address.en || source.address_en || source.address_ar || "",
          },
    rating: Number(source.star_rating || source.rating || 0),
    status: source.is_active === false ? "inactive" : "active",
    image:
      source.image ||
      source.cover_image ||
      (source.images && source.images[0] && source.images[0].url) ||
      "https://placehold.co/600x400/EEDEB4/583E1E?text=Hotel",
    imageRecords: Array.isArray(source.images)
      ? source.images.map(function (image) {
          return {
            id:
              image && (image.id || image.image_id)
                ? Number(image.id || image.image_id)
                : null,
            url:
              image && (image.url || image.image_url)
                ? image.url || image.image_url
                : image,
          };
        })
      : source.image
        ? [{ id: null, url: source.image }]
        : [],
    images: Array.isArray(source.images)
      ? source.images.map(function (image) {
          return image && image.url ? image.url : image;
        })
      : source.image
        ? [source.image]
        : [],
    services: Array.isArray(source.services)
      ? source.services.map(function (service) {
          var serviceName =
            typeof service === "string"
              ? service
              : service.name && typeof service.name === "string"
                ? service.name
                : service.name && (service.name.en || service.name.ar);
          return serviceKey(serviceName);
        })
      : [],
    contacts: {
      facebook:
        contact.facebook || source.facebook || source.facebook_url || "",
      instagram:
        contact.instagram || source.instagram || source.instagram_url || "",
      phone: contact.phone || source.phone || "",
      email: contact.email || source.email || "",
    },
  });
}

function normalizeAdminBooking(booking) {
  var source = booking || {};
  var user = source.user || {};
  var guest = source.guest || {};
  var hotel = source.hotel || {};
  var hotelName =
    hotel.name ||
    (hotel.name_ar || hotel.name_en
      ? { ar: hotel.name_ar || "", en: hotel.name_en || hotel.name_ar || "" }
      : source.hotel_name || "");
  var guestName =
    source.guest_name ||
    guest.full_name ||
    user.full_name ||
    user.name ||
    "Guest";
  var rooms = Array.isArray(source.rooms) ? source.rooms : [];

  return Object.assign({}, source, {
    id: Number(source.id || 0),
    guest_name:
      typeof guestName === "string"
        ? guestName
        : guestName.en || guestName.ar || "Guest",
    hotel:
      typeof hotelName === "string"
        ? { ar: hotelName, en: hotelName }
        : {
            ar: hotelName.ar || "",
            en: hotelName.en || hotelName.ar || "",
          },
    rooms: rooms,
    check_in_date: source.check_in_date || source.check_in || "",
    check_out_date: source.check_out_date || source.check_out || "",
    number_of_guests: Number(
      source.number_of_guests || source.guests_count || 1,
    ),
    final_price: Number(
      source.final_price || source.total_price || source.amount || 0,
    ),
    payment_method: source.payment_method || "cash",
    status: source.status || "pending",
  });
}

function normalizeAdminRoom(room) {
  var source = room || {};
  var rawType = source.type || source.room_type || source.roomType || "single";
  var type =
    typeof rawType === "object"
      ? rawType.value || rawType.key || rawType.en || rawType.ar || "single"
      : rawType;
  var firstImage = Array.isArray(source.images) ? source.images[0] : "";
  var image =
    source.image_url ||
    source.cover_image ||
    source.image ||
    (firstImage && (firstImage.url || firstImage.path || firstImage)) ||
    "https://placehold.co/600x400/EEDEB4/583E1E?text=Room";

  return Object.assign({}, source, {
    id: Number(source.id || 0),
    hotel_id: Number(source.hotel_id || (source.hotel && source.hotel.id) || 0),
    room_number: source.room_number || source.number || "N/A",
    type: String(type),
    price_per_night: Number(source.price_per_night || source.price || 0),
    capacity: Number(source.capacity || 0),
    status: source.status || "available",
    image: image,
  });
}

function normalizeAdminReview(review) {
  var source = review || {};
  var user = source.user || {};
  var hotel = source.hotel || {};
  var guestName =
    source.guest_name || source.guest || user.full_name || user.name || "Guest";
  var hotelName =
    hotel.name ||
    (hotel.name_ar || hotel.name_en
      ? { ar: hotel.name_ar || "", en: hotel.name_en || hotel.name_ar || "" }
      : source.hotel_name || "");
  var comment = source.comment || source.review || "";
  var date =
    source.date ||
    source.review_date ||
    source.created_at ||
    source.created ||
    "";

  return Object.assign({}, source, {
    id: Number(source.id || 0),
    guest:
      typeof guestName === "string"
        ? { ar: guestName, en: guestName }
        : { ar: guestName.ar || "", en: guestName.en || guestName.ar || "" },
    hotel:
      typeof hotelName === "string"
        ? { ar: hotelName, en: hotelName }
        : { ar: hotelName.ar || "", en: hotelName.en || hotelName.ar || "" },
    rating: Number(source.rating || 0),
    comment:
      typeof comment === "string"
        ? { ar: comment, en: comment }
        : { ar: comment.ar || "", en: comment.en || comment.ar || "" },
    date: date,
    hotel_id: Number(source.hotel_id || hotel.id || 0),
  });
}

async function loadAllAdminReviews() {
  var reviews = [];
  var nextUrl = "/reviews";

  while (nextUrl) {
    var response = await window.apiRequest(nextUrl, { method: "GET" });
    var pageReviews =
      response && Array.isArray(response.data)
        ? response.data
        : Array.isArray(response)
          ? response
          : [];
    reviews = reviews.concat(pageReviews);
    nextUrl =
      response && response.links && response.links.next
        ? response.links.next
        : null;
  }

  return reviews.map(normalizeAdminReview);
}

function normalizeAdminUser(user) {
  var source = user || {};
  var fullName = source.full_name || source.name || source.username || "";
  var roles = Array.isArray(source.roles) ? source.roles : [];
  var role = String(roles[0] || source.role || "user").toLowerCase();

  return Object.assign({}, source, {
    id: Number(source.id || 0),
    name:
      typeof fullName === "object"
        ? {
            ar: fullName.ar || fullName.en || "",
            en: fullName.en || fullName.ar || "",
          }
        : { ar: fullName, en: fullName },
    email: source.email || "",
    phone: source.phone || "",
    role: role,
    joinDate: source.created_at || source.joinDate || "",
  });
}

window.LANG = {
  en: {
    // ===== الأساسيات =====
    langText: "EN",
    navTitle: "Nuzul",
    sidebarTitle: "Nuzul",
    menuDashboard: "Dashboard",
    menuHotels: "Hotels",
    menuBookings: "Bookings",
    menuUsers: "Users",
    menuReviews: "Reviews",
    menuProfile: "Profile",
    menuCoupons: "Coupons",
    menuServices: "Services",
    menuSettings: "Settings",
    menuLogout: "Logout",
    userName: "Alexander Pierce",
    pageTitle: "Nuzul - Admin Dashboard",

    // ===== Dashboard =====
    totalHotels: "Total Hotels",
    totalBookings: "Total Bookings",
    totalUsers: "Total Users",
    revenue: "Revenue",
    monthlyGrowth: "Monthly Bookings Growth",
    hotelsDistribution: "Hotels Distribution by City",
    topHotels: "Top 5 Hotels by Bookings",
    usersDistribution: "Users Distribution",
    revenueGrowth: "Revenue Growth",

    jan: "Jan",
    feb: "Feb",
    mar: "Mar",
    apr: "Apr",
    may: "May",
    jun: "Jun",

    acrossSyria: "Across Syria",
    mostPopular: "Most popular hotels",
    byRole: "By role (Admin, Manager, User)",

    // ===== أسماء المدن =====
    damascus: "Damascus",
    aleppo: "Aleppo",
    latakia: "Latakia",
    homs: "Homs",
    others: "Others",

    // ===== أسماء الفنادق =====
    fourSeasons: "Four Seasons",
    sheraton: "Sheraton",
    latakiaResort: "Latakia Resort",
    shahbaa: "Shahbaa",
    afamia: "Afamia",

    // ===== الجداول =====
    allStatus: "All Status",
    active: "Active",
    inactive: "Inactive",
    allCities: "All Cities",
    allRatings: "All Ratings",
    previous: "Previous",
    next: "Next",
    page: "Page",
    of: "of",
    showing: "Showing",
    hotels: "hotels",
    noHotels: "No hotels found",
    addHotel: "Add New Hotel",
    hash: "#",
    image: "Image",
    hotelName: "Hotel Name",
    city: "City",
    rooms: "Rooms",
    rating: "Rating",
    status: "Status",
    actions: "Actions",
    searchPlaceholder: "Search by hotel name or city...",

    // ===== الحجوزات =====
    bookingsManagement: "Bookings",
    addBooking: "Add New Booking",
    searchByHotel: "Search by hotel or guest...",
    hotel: "Hotel",
    roomType: "Room Type",
    checkIn: "Check In",
    checkOut: "Check Out",
    amount: "Amount",
    final: "Final",
    code: "Code",
    couponType: "Type",
    couponValue: "Value",
    couponMaxUses: "Max Uses",
    couponExpires: "Expires",
    couponStatus: "Status",
    couponActions: "Actions",
    addCoupon: "Add Coupon",
    editCoupon: "Edit Coupon",
    noCoupons: "No coupons found",
    addService: "Add Service",
    editService: "Edit Service",
    noServicesFound: "No services found",
    serviceNameArLabel: "Service Name (Arabic)",
    serviceNameEnLabel: "Service Name (English)",
    serviceCancel: "Cancel",
    serviceSave: "Save Service",
    serviceValidation: "Please enter the service name in both languages",
    serviceSaved: "Service saved successfully",
    confirmDeleteService: "Are you sure you want to delete this service?",
    wallet: "Wallet",
    confirmed: "Confirmed",
    cancelled: "Cancelled",
    pending: "Pending",
    completed: "Completed",
    bookingCancelled: "Booking cancelled successfully!",
    confirmCancelBooking: "Are you sure you want to cancel this booking?",
    noBookings: "No bookings found",
    guestName: "Guest Name",
    paymentMethod: "Payment Method",
    statusLabel: "Status",
    saveBooking: "Save Booking",
    updateBooking: "Update Booking",
    editBooking: "Edit Booking",
    cancelBooking: "Cancel",
    applyCode: "Apply",
    finalAmount: "Final Amount:",
    availableCodes:
      "Available codes: SAVE10, SAVE20, SAVE30, SAVE40, SAVE50, SAVE60",
    paymentWallet: "Wallet",
    payment_cash: "Cash",
    payment_credit_card: "Credit Card",
    payment_wallet: "Wallet",
    numberOfGuests: "Guests",
    roomInfo: "Room",
    walletNumber: "Wallet Number",
    enterWallet: "Enter wallet number",
    enterDiscount: "Enter discount code (optional)",
    enterGuestName: "Enter guest name",

    // ===== نافذة إضافة حجز =====
    addBookingTitle: "Add New Booking",
    bookingHotelLabel: "Hotel",
    bookingRoomLabel: "Room Type",
    bookingCheckInLabel: "Check In",
    bookingCheckOutLabel: "Check Out",
    bookingRoomsLabel: "Rooms",
    bookingAmountLabel: "Amount ($)",
    bookingDiscountLabel: "Discount Code",
    bookingApply: "Apply",
    bookingFinalLabel: "Final Amount:",
    bookingAvailable:
      "Available codes: SAVE10, SAVE20, SAVE30, SAVE40, SAVE50, SAVE60",
    bookingPaymentLabel: "Payment Method",
    bookingWalletLabel: "Wallet Number",
    bookingStatusLabel: "Status",
    bookingCancel: "Cancel",
    bookingSave: "Save Booking",
    bookingGuestLabel: "Guest Name",

    enterWalletPlaceholder: "Enter wallet number",
    enterDiscountPlaceholder: "Enter discount code (optional)",
    paymentMethodWallet: "Wallet",
    statusConfirmed: "Confirmed",
    statusCancelled: "Cancelled",

    // ===== نافذة تعديل حجز =====
    editBookingTitle: "Edit Booking",
    editBookingGuestLabel: "Guest Name",
    editBookingHotelLabel: "Hotel",
    editBookingRoomLabel: "Room Type",
    editBookingCheckInLabel: "Check In",
    editBookingCheckOutLabel: "Check Out",
    editBookingRoomsLabel: "Rooms",
    editBookingAmountLabel: "Amount ($)",
    editBookingDiscountLabel: "Discount Code",
    editBookingApply: "Apply",
    editBookingFinalLabel: "Final Amount:",
    editBookingAvailable:
      "Available codes: SAVE10, SAVE20, SAVE30, SAVE40, SAVE50, SAVE60",
    editBookingPaymentLabel: "Payment Method",
    editBookingWalletLabel: "Wallet Number",
    editBookingStatusLabel: "Status",
    editBookingCancel: "Cancel",
    editBookingSave: "Update Booking",

    cancelFeeLabel: "Cancellation fee",
    confirmDeleteBooking: "Confirm booking cancellation",
    bookingCancelled: "Booking cancelled successfully!",
    daysRemaining: "Days remaining",
    refundAmount: "Refund amount",
    day: "day(s)",
    checkIn: "Check-in date",
    bookingNotFound: "Booking not found",
    hotelNotFound: "Hotel not found",
    roomNotFound: "Room not found!",

    // ===== المستخدمين =====
    usersManagement: "Users",
    addUser: "Add New User",
    searchByNameEmail: "Search by name or email...",
    allRoles: "All Roles",
    admin: "Admin",
    manager: "Manager",
    user: "User",
    name: "Name",
    email: "Email",
    role: "Role",
    joinDate: "Join Date",
    noUsers: "No users found",
    fullName: "Full Name",
    emailAddress: "Email Address",
    password: "Password",
    enterPassword: "Enter password (min 6 characters)",
    editUser: "Edit User",
    updateUser: "Update User",
    changeRole: "Change User Role",
    saveRole: "Save Role",
    userRoleUpdated: "User role updated successfully!",
    cannotChangeOwnRole: "You can't change your own role.",
    cannotDemoteLastAdmin:
      "You can't change the role of the last remaining admin.",
    cannotChangeManagerWithHotels:
      "You can't change this manager's role while they still have hotels linked to their account. Transfer the hotels first.",

    // ===== نافذة إضافة مستخدم =====

    enterNamePlaceholder: "Enter full name",
    enterEmailPlaceholder: "Enter email address",
    enterPasswordPlaceholder: "Enter password (min 6 characters)",

    // ===== نافذة تعديل مستخدم =====
    editUserTitle: "Edit User",
    editUserNameLabel: "Full Name",
    editUserEmailLabel: "Email Address",
    editUserRoleLabel: "Role",

    // ===== التقييمات =====
    reviewsRatings: "Reviews & Ratings",
    confirmDeleteReview: "Are you sure you want to delete this review?",
    reviewDeleted: "Review deleted successfully!",
    guest: "Guest",
    comment: "Comment",
    date: "Date",
    noReviews: "No reviews found",

    // ===== النوافذ المنبثقة العامة =====
    profileTitle: "My Profile",
    changePhoto: "Change Photo",
    profileFullNameLabel: "Full Name",
    profileEmailLabel: "Email Address",
    profileNewPasswordLabel: "New Password",
    profileConfirmPasswordLabel: "Confirm Password",
    profileCancel: "Cancel",
    profileSave: "Save Changes",
    profileNamePlaceholder: "Enter your full name",
    profilePasswordPlaceholder:
      "Enter new password (leave blank to keep current)",
    profileConfirmPlaceholder: "Confirm new password",
    profileDangerZoneTitle: "Delete Account",
    profileDeleteConfirmLabel: "Enter your password to confirm",
    profileDeletePasswordPlaceholder: "Enter your password",
    profileDeleteAccountBtnText: "Delete My Account",
    profileCloseBtn: "Close",
    enterPasswordToDelete:
      "Please enter your password to confirm account deletion",
    confirmDeleteAccount:
      "Are you sure you want to permanently delete your account? This action cannot be undone.",

    settingsTitle: "Settings",
    settingsComingSoon: "Settings will be added soon",
    generalSettings: "General Settings",
    platformName: "Platform Name",
    currency: "Currency",
    discountCodes: "Discount Codes",
    addDiscount: "Add Discount Code",
    notificationSettings: "Notifications",
    markAllRead: "Mark all as read",
    viewAllNotif: "View all notifications",
    newMessage: "New message",
    resolveMessage: "Resolve",
    messageResolved: "Message resolved successfully",
    friendRequest: "Friend request",
    newReport: "New report",
    youHave3Unread: "You have 3 unread messages",
    alexanderSentRequest: "Alexander sent you a request",
    monthlyReportReady: "Monthly report is ready",
    fiveMinAgo: "5 min ago",
    oneHourAgo: "1 hour ago",
    yesterday: "Yesterday",
    newBooking: "New Booking",
    cancelledBooking: "Cancelled Booking",
    newHotel: "New Hotel",
    newReview: "New Review",
    reviewsSettings: "Reviews Settings",
    autoApprove: "Auto-approve reviews",
    allowReplies: "Allow replies to reviews",
    reviewsPerPage: "Reviews per page:",
    saveSettings: "Save Settings",

    hotelDetails: "Hotel Details",
    services: "Services:",
    roomTypes: "Room Types:",
    contact: "Contact:",
    noServices: "No services listed",
    noRoomTypes: "No room types available",
    noContacts: "No contact links available",
    noReviewsYet: "No reviews yet",

    // ===== الإشعارات =====
    notif_hotel_added: "New hotel has been added successfully",
    notif_booking_created: "New booking has been created",
    notif_booking_cancelled: "A booking has been cancelled",
    notif_room_added: "A new room has been added",
    justNow: "Just now",
    noNotificationsYet: "No notifications yet",

    // ============================================================
    // نوافذ إضافة وتعديل فندق
    // ============================================================
    addHotelTitle: "Add New Hotel",
    editHotelTitle: "Edit Hotel",

    hotelNameAr: "Hotel Name (Arabic) *",
    hotelNameEn: "Hotel Name (English) *",
    hotelCityLabel: "City *",
    hotelDescAr: "Description (Arabic)",
    hotelDescEn: "Description (English)",
    hotelRatingLabel: "Rating *",
    hotelImageLabel: "Images (max 5)",
    deleteHotelImage: "Delete image",
    confirmDeleteHotelImage: "Are you sure you want to delete this image?",
    hotelImageDeleted: "Image deleted successfully.",
    maxImagesError: "You can upload maximum 5 images",
    hotelServicesLabel: "Services Available",
    hotelContactLabel: "Contact Links",
    hotelRoomsLabel: "Room Types",

    roomSingleLabel: "Single",
    roomDoubleLabel: "Double",
    roomJuniorLabel: "Junior Suite",
    roomExecutiveLabel: "Executive Suite",

    roomCountPlaceholder: "Count",
    roomPricePlaceholder: "Price",

    saveHotel: "Save Hotel",
    updateHotel: "Update Hotel",
    cancelHotel: "Cancel",

    // ===== حقول الفندق =====
    addHotelNameArPlaceholder: "Enter hotel name in Arabic",
    addHotelNameEnPlaceholder: "Enter hotel name in English",
    addHotelCityPlaceholder: "Select city",
    addHotelDescArPlaceholder: "Enter hotel description in Arabic",
    addHotelDescEnPlaceholder: "Enter hotel description in English",
    addHotelImagePlaceholder: "Enter image URL",

    editHotelNameArPlaceholder: "Enter hotel name in Arabic",
    editHotelNameEnPlaceholder: "Enter hotel name in English",
    editHotelCityPlaceholder: "Select city",
    editHotelDescArPlaceholder: "Enter hotel description in Arabic",
    editHotelDescEnPlaceholder: "Enter hotel description in English",
    editHotelImagePlaceholder: "Enter image URL",

    // ===== الموقع الجغرافي =====
    addHotelLocationArLabel: "Address (Arabic)",
    addHotelLocationEnLabel: "Address (English)",
    editHotelLocationArLabel: "Address (Arabic)",
    editHotelLocationEnLabel: "Address (English)",
    hotelDetailsLocationLabel: "Location:",

    addHotelLocationArPlaceholder: "Example: Damascus - Al-Qabban Street",
    addHotelLocationEnPlaceholder: "Example: Damascus - Al-Qabban Street",
    editHotelLocationArPlaceholder: "Example: Damascus - Al-Qabban Street",
    editHotelLocationEnPlaceholder: "Example: Damascus - Al-Qabban Street",

    // ===== وصف الفندق بالإنكليزي =====

    // ===== إدارة الغرف (Rooms) =====
    menuRooms: "Rooms",
    roomsManagement: "Rooms",
    addRoom: "Add New Room",
    editRoomTitle: "Edit Room",
    roomHotelLabel: "Hotel *",
    roomNumberLabel: "Room Number *",
    addRoomNumberPlaceholder: "e.g. 101",
    editRoomNumberPlaceholder: "e.g. 101",
    roomTypeLabel: "Room Type *",
    roomTypeSingle: "Single",
    roomTypeDouble: "Double",
    roomTypeSuite: "Suite",
    roomTypeDeluxe: "Deluxe",
    roomPriceLabel: "Price per Night ($) *",
    addRoomPricePlaceholder: "100",
    editRoomPricePlaceholder: "100",
    roomCapacityLabel: "Capacity (Guests) *",
    addRoomCapacityPlaceholder: "2",
    editRoomCapacityPlaceholder: "2",
    roomStatusLabel: "Status *",
    roomStatusAvailable: "Available",
    roomStatusBooked: "Booked",
    roomStatusMaintenance: "Maintenance",
    roomImageLabel: "Room Image",
    roomSaveBtn: "Save Room",
    roomUpdateBtn: "Update Room",
    roomNumber: "Room Number",
    roomPrice: "Price",
    roomCapacity: "Capacity",
    roomStatus: "Status",
    noRooms: "No rooms found",
    enterRoomNumber: "Please enter room number",
    enterRoomPrice: "Please enter a valid price",
    enterRoomCapacity: "Please enter a valid capacity",
    confirmDeleteRoom: "Are you sure you want to delete this room?",
    roomAdded: "Room added successfully!",
    duplicateRoomNumber:
      "This room number already exists in the selected hotel.",
    roomUpdated: "Room updated successfully!",
    roomDeleted: "Room deleted successfully!",

    // ===== روابط التواصل =====
    addWhatsappPlaceholder: "Enter WhatsApp link",
    addInstagramPlaceholder: "Enter Instagram link",
    addFacebookPlaceholder: "Enter Facebook link",
    addWebsitePlaceholder: "Enter website link",
    addPhonePlaceholder: "Enter phone number",
    addEmailPlaceholder: "Enter email address",

    editWhatsappPlaceholder: "Enter WhatsApp link",
    editInstagramPlaceholder: "Enter Instagram link",
    editFacebookPlaceholder: "Enter Facebook link",
    editWebsitePlaceholder: "Enter website link",
    editPhonePlaceholder: "Enter phone number",
    editEmailPlaceholder: "Enter email address",

    // ===== رسائل التنبيه =====
    alertTitle: "Alert",
    alertOk: "OK",
    confirmTitle: "Confirmation",
    confirmYes: "Yes",
    confirmNo: "No",
    confirmDelete: "Are you sure you want to delete this item?",
    confirmLogout: "Are you sure you want to logout?",
    successTitle: "Success",

    hotelUpdated: "Hotel updated successfully!",
    userUpdated: "User updated successfully!",
    userAdded: "User added successfully!",
    addUserNamePlaceholder: "Enter full name",
    addUserEmailPlaceholder: "Enter email address",
    addUserPhonePlaceholder: "Enter phone number",
    addUserPhoneLabel: "Phone",
    addUserPasswordPlaceholder: "Enter password (min 6 characters)",
    editUserLocalNoticeText:
      "Name/email changes are saved locally only — the backend only supports changing the role.",
    addUserLocalNoticeText:
      "This user is saved locally only — the backend has no admin-create-user endpoint (registration is public via /register).",
    bookingUpdated: "Booking updated successfully!",
    hotelDeleted: "Hotel deleted successfully!",
    toggleHotelStatus: "Activate / Deactivate",
    hotelStatusToggled: "Hotel status updated successfully!",
    confirmToggleHotelStatus:
      "Are you sure you want to change this hotel's status?",
    transferOwnership: "Transfer Ownership",
    transferHotelTitle: "Transfer Hotel Ownership",
    transferHotelNewOwnerLabel: "New Owner (Manager)",
    transferHotelCurrentOwner: "Current owner: ",
    transferHotelNoManagers: "No other managers available",
    transferHotelSuccess: "Hotel ownership transferred successfully!",
    selectNewOwner: "Please select a new owner",
    bookingDeleted: "Booking deleted successfully!",
    replySent: "Reply sent successfully!",
    profileUpdated: "Profile updated successfully!",
    settingsSaved: "Settings saved successfully!",
    settingsLocalNoticeText:
      "The platform name and currency are saved only on this browser/device (localStorage), not on the server. They won't sync across devices.",
    couponsApiNoticeText:
      "Discount codes are connected to the backend (/api/coupons).",

    errorTitle: "Error",
    enterHotelName: "Please enter hotel name",
    enterGuestName: "Please enter guest name",
    enterFullName: "Please enter full name",
    enterValidEmail: "Please enter a valid email",
    enterPasswordMin6: "Password must be at least 6 characters",
    passwordsNotMatch: "Passwords do not match!",
    invalidDiscount: "Invalid discount code!",
    selectHotel: "Please select a hotel",
    enterReply: "Please enter a reply",
    enterHotelNameAr: "Please enter hotel name",
    hotelAdded: "Hotel added successfully!",
    bookingAdded: "Booking added successfully!",

    // ===== نافذة المظهر =====
    chooseTheme: "Choose Theme",
    lightMode: "Light Mode",
    darkMode: "Dark Mode",
    autoMode: "Auto (System)",

    // ===== أزرار عامة =====
    cancel: "Cancel",
    save: "Save",
    edit: "Edit",
    delete: "Delete",
    view: "View",

    // ============================================================
    // PLACEHOLDERS
    // ============================================================

    // Add Booking
    bookingGuestPlaceholder: "Enter guest name",
    bookingWalletPlaceholder: "Enter wallet number",
    bookingDiscountPlaceholder: "Enter discount code (optional)",
    bookingAmountPlaceholder: "Enter amount",
    bookingRoomsPlaceholder: "Number of rooms",

    // Edit Booking
    editBookingGuestPlaceholder: "Enter guest name",
    editBookingWalletPlaceholder: "Enter wallet number",
    editBookingDiscountPlaceholder: "Enter discount code (optional)",
    editBookingAmountPlaceholder: "Enter amount",
    editBookingRoomsPlaceholder: "Number of rooms",

    // Add Hotel
    addHotelNamePlaceholder: "Enter hotel name",
    addHotelCityPlaceholder: "Select city",
    addHotelDescPlaceholder: "Enter hotel description",
    addHotelImagePlaceholder: "Enter image URL",

    // Edit Hotel
    editHotelNamePlaceholder: "Enter hotel name",
    editHotelCityPlaceholder: "Select city",
    editHotelDescPlaceholder: "Enter hotel description",
    editHotelImagePlaceholder: "Enter image URL",

    // Add Hotel Links
    addWhatsappPlaceholder: "Enter WhatsApp link",
    addFacebookPlaceholder: "Enter Facebook link",
    addInstagramPlaceholder: "Enter Instagram link",
    addWebsitePlaceholder: "Enter website link",

    // Edit Hotel Links
    editContactWhatsapp: "https://wa.me/123456789",
    editContactInstagram: "https://instagram.com/fourseasons",
    editContactFacebook: "https://facebook.com/fourseasons",
    editContactWebsite: "https://fourseasons.com",

    // Users

    // Profile
    profileNamePlaceholder: "Enter your full name",
    profileEmailPlaceholder: "Enter your email",
    profilePasswordPlaceholder: "Enter new password (optional)",
  },

  // ============================================================
  // اللغة العربية
  // ============================================================
  ar: {
    // ===== الأساسيات =====
    langText: "AR",
    navTitle: "نُزُل",
    sidebarTitle: "نُزُل",
    menuDashboard: "لوحة التحكم",
    menuHotels: "الفنادق",
    menuBookings: "الحجوزات",
    menuUsers: "المستخدمين",
    menuReviews: "التقييمات",
    menuProfile: "الملف الشخصي",
    menuCoupons: "الكوبونات",
    menuServices: "الخدمات",
    menuSettings: "الإعدادات",
    menuLogout: "تسجيل الخروج",
    userName: "ألكسندر بيرس",
    pageTitle: "نُزُل - لوحة تحكم المدير",

    // ===== Dashboard =====
    totalHotels: "إجمالي الفنادق",
    totalBookings: "إجمالي الحجوزات",
    totalUsers: "إجمالي المستخدمين",
    revenue: "الإيرادات",
    monthlyGrowth: "نمو الحجوزات الشهرية",
    hotelsDistribution: "توزيع الفنادق حسب المدينة",
    topHotels: "أفضل 5 فنادق من حيث الحجوزات",
    usersDistribution: "توزيع المستخدمين",
    revenueGrowth: "نمو الإيرادات",

    jan: "يناير",
    feb: "فبراير",
    mar: "مارس",
    apr: "أبريل",
    may: "مايو",
    jun: "يونيو",

    acrossSyria: "في سوريا",
    mostPopular: "الأكثر شعبية",
    byRole: "حسب الدور (مدير، مدير فندق، مستخدم)",

    // ===== أسماء المدن =====
    damascus: "دمشق",
    aleppo: "حلب",
    latakia: "اللاذقية",
    homs: "حمص",
    others: "أخرى",

    // ===== أسماء الفنادق =====
    fourSeasons: "فور سيزونز",
    sheraton: "شيراتون",
    latakiaResort: "منتجع اللاذقية",
    shahbaa: "شهبا",
    afamia: "أفاميا",

    // ===== الجداول =====
    allStatus: "كل الحالات",
    active: "نشط",
    inactive: "غير نشط",
    allCities: "كل المدن",
    allRatings: "كل التقييمات",
    previous: "السابق",
    next: "التالي",
    page: "صفحة",
    of: "من",
    showing: "عرض",
    hotels: "فنادق",
    noHotels: "لا توجد فنادق",
    addHotel: "إضافة فندق جديد",
    hash: "#",
    image: "الصورة",
    hotelName: "اسم الفندق",
    city: "المدينة",
    rooms: "الغرف",
    rating: "التقييم",
    status: "الحالة",
    actions: "الإجراءات",
    searchPlaceholder: "ابحث باسم الفندق أو المدينة...",

    // ===== الحجوزات =====
    bookingsManagement: "الحجوزات",
    addBooking: "إضافة حجز جديد",
    searchByHotel: "ابحث باسم الفندق أو الضيف...",
    hotel: "الفندق",
    roomType: "نوع الغرفة",
    checkIn: "تاريخ الدخول",
    checkOut: "تاريخ الخروج",
    amount: "السعر",
    final: "النهائي",
    code: "الكود",
    couponType: "النوع",
    couponValue: "القيمة",
    couponMaxUses: "الحد الأقصى للاستخدام",
    couponExpires: "تاريخ الانتهاء",
    couponStatus: "الحالة",
    couponActions: "الإجراءات",
    addCoupon: "إضافة كوبون",
    editCoupon: "تعديل كوبون",
    noCoupons: "لا توجد كوبونات",
    addService: "إضافة خدمة",
    editService: "تعديل خدمة",
    noServicesFound: "لا توجد خدمات",
    serviceNameArLabel: "اسم الخدمة (بالعربي)",
    serviceNameEnLabel: "اسم الخدمة (بالإنكليزي)",
    serviceCancel: "إلغاء",
    serviceSave: "حفظ الخدمة",
    serviceValidation: "الرجاء إدخال اسم الخدمة باللغتين",
    serviceSaved: "تم حفظ الخدمة بنجاح",
    confirmDeleteService: "هل أنت متأكد من حذف هذه الخدمة؟",
    wallet: "المحفظة",
    confirmed: "مؤكد",
    cancelled: "ملغي",
    pending: "قيد الانتظار",
    completed: "مكتمل",
    bookingCancelled: "تم إلغاء الحجز بنجاح!",
    confirmCancelBooking: "هل أنت متأكد من إلغاء هذا الحجز؟",
    noBookings: "لا توجد حجوزات",
    guestName: "اسم الضيف",
    paymentMethod: "طريقة الدفع",
    statusLabel: "الحالة",
    saveBooking: "حفظ الحجز",
    updateBooking: "تحديث الحجز",
    editBooking: "تعديل الحجز",
    cancelBooking: "إلغاء",
    applyCode: "تطبيق",
    finalAmount: "السعر النهائي:",
    availableCodes:
      "الكودات المتوفرة: SAVE10, SAVE20, SAVE30, SAVE40, SAVE50, SAVE60",
    paymentWallet: "محفظة",
    payment_cash: "نقدي",
    payment_credit_card: "بطاقة ائتمان",
    payment_wallet: "محفظة",
    numberOfGuests: "الضيوف",
    roomInfo: "الغرفة",
    walletNumber: "رقم المحفظة",
    enterWallet: "أدخل رقم المحفظة",
    enterDiscount: "أدخل كود الخصم (اختياري)",
    enterGuestName: "أدخل اسم الضيف",

    // ===== نافذة إضافة حجز =====
    addBookingTitle: "إضافة حجز جديد",
    bookingHotelLabel: "الفندق",
    bookingRoomLabel: "نوع الغرفة",
    bookingCheckInLabel: "تاريخ الدخول",
    bookingCheckOutLabel: "تاريخ الخروج",
    bookingRoomsLabel: "عدد الغرف",
    bookingAmountLabel: "السعر ($)",
    bookingDiscountLabel: "كود الخصم",
    bookingApply: "تطبيق",
    bookingFinalLabel: "السعر النهائي:",
    bookingAvailable:
      "الكودات المتوفرة: SAVE10, SAVE20, SAVE30, SAVE40, SAVE50, SAVE60",
    bookingPaymentLabel: "طريقة الدفع",
    bookingWalletLabel: "رقم المحفظة",
    bookingStatusLabel: "الحالة",
    bookingCancel: "إلغاء",
    bookingSave: "حفظ الحجز",
    bookingGuestLabel: "اسم الضيف",

    enterWalletPlaceholder: "أدخل رقم المحفظة",
    enterDiscountPlaceholder: "أدخل كود الخصم (اختياري)",
    paymentMethodWallet: "محفظة",
    statusConfirmed: "مؤكد",
    statusCancelled: "ملغي",

    // ===== نافذة تعديل حجز =====
    editBookingTitle: "تعديل الحجز",
    editBookingGuestLabel: "اسم الضيف",
    editBookingHotelLabel: "الفندق",
    editBookingRoomLabel: "نوع الغرفة",
    editBookingCheckInLabel: "تاريخ الدخول",
    editBookingCheckOutLabel: "تاريخ الخروج",
    editBookingRoomsLabel: "عدد الغرف",
    editBookingAmountLabel: "السعر ($)",
    editBookingDiscountLabel: "كود الخصم",
    editBookingApply: "تطبيق",
    editBookingFinalLabel: "السعر النهائي:",
    editBookingAvailable:
      "الكودات المتوفرة: SAVE10, SAVE20, SAVE30, SAVE40, SAVE50, SAVE60",
    editBookingPaymentLabel: "طريقة الدفع",
    editBookingWalletLabel: "رقم المحفظة",
    editBookingStatusLabel: "الحالة",
    editBookingCancel: "إلغاء",
    editBookingSave: "تحديث الحجز",

    cancelFeeLabel: "غرامة الإلغاء",
    confirmDeleteBooking: "تأكيد إلغاء الحجز",
    bookingCancelled: "تم إلغاء الحجز بنجاح!",
    daysRemaining: "الأيام المتبقية",
    refundAmount: "المبلغ المسترد",
    day: "يوم",
    checkIn: "تاريخ الدخول",
    bookingNotFound: "الحجز غير موجود",
    hotelNotFound: "الفندق غير موجود",
    roomNotFound: "الغرفة غير موجودة!",

    // ===== المستخدمين =====
    usersManagement: "المستخدمين",
    addUser: "إضافة مستخدم جديد",
    searchByNameEmail: "ابحث بالاسم أو البريد الإلكتروني...",
    allRoles: "كل الأدوار",
    admin: "مدير",
    manager: "مدير فندق",
    user: "مستخدم",
    name: "الاسم",
    email: "البريد الإلكتروني",
    role: "الدور",
    joinDate: "تاريخ الانضمام",
    noUsers: "لا توجد مستخدمين",
    fullName: "الاسم الكامل",
    emailAddress: "البريد الإلكتروني",
    password: "كلمة السر",
    enterPassword: "أدخل كلمة السر (6 أحرف على الأقل)",
    editUser: "تعديل المستخدم",
    updateUser: "تحديث المستخدم",
    changeRole: "تغيير دور المستخدم",
    saveRole: "حفظ الدور",
    userRoleUpdated: "تم تحديث دور المستخدم بنجاح!",
    cannotChangeOwnRole: "ما بتقدر تغيّر دورك الخاص.",
    cannotDemoteLastAdmin: "ما بتقدر تغيّر دور آخر أدمن موجود بالنظام.",
    cannotChangeManagerWithHotels:
      "ما بتقدر تغيّر دور هالمدير وعنده فنادق مرتبطة بحسابه. لازم تنقل ملكية الفنادق أول.",

    // ===== نافذة إضافة مستخدم =====

    enterNamePlaceholder: "أدخل الاسم الكامل",
    enterEmailPlaceholder: "أدخل البريد الإلكتروني",
    enterPasswordPlaceholder: "أدخل كلمة السر (6 أحرف على الأقل)",

    // ===== نافذة تعديل مستخدم =====
    editUserTitle: "تعديل المستخدم",
    editUserNameLabel: "الاسم الكامل",
    editUserEmailLabel: "البريد الإلكتروني",
    editUserRoleLabel: "الدور",

    // ===== التقييمات =====
    reviewsRatings: "التقييمات والمراجعات",
    confirmDeleteReview: "هل أنت متأكد من حذف هذا التقييم؟",
    reviewDeleted: "تم حذف التقييم بنجاح!",
    settingsBtn: "الإعدادات",
    guest: "الضيف",
    comment: "التعليق",
    reply: "الرد",
    date: "التاريخ",
    noReviews: "لا توجد تقييمات",
    noReply: "لا يوجد رد",
    approved: "مقبول",
    pendingReview: "قيد الانتظار",
    replyToReview: "الرد على التقييم",
    yourReply: "ردك",
    writeReply: "اكتب ردك هنا...",
    sendReply: "إرسال الرد",
    editReply: "تعديل الرد",

    // ===== نافذة الرد على التقييم =====
    replyTitle: "الرد على التقييم",
    replyGuestLabel: "اسم الضيف",
    replyHotelLabel: "الفندق",
    replyCommentLabel: "التعليق",
    replyYourReplyLabel: "ردك",
    replyCancel: "إلغاء",
    replySend: "إرسال الرد",
    writeReplyPlaceholder: "اكتب ردك هنا...",

    // ===== النوافذ العامة =====
    profileTitle: "ملفي الشخصي",
    changePhoto: "تغيير الصورة",
    profileFullNameLabel: "الاسم الكامل",
    profileEmailLabel: "البريد الإلكتروني",
    profileNewPasswordLabel: "كلمة السر الجديدة",
    profileConfirmPasswordLabel: "تأكيد كلمة السر",
    profileCancel: "إلغاء",
    profileSave: "حفظ التغييرات",
    profileNamePlaceholder: "أدخل اسمك الكامل",
    profilePasswordPlaceholder:
      "أدخل كلمة سر جديدة (اتركها فارغة للإبقاء على الحالية)",
    profileConfirmPlaceholder: "تأكيد كلمة السر",
    profileDangerZoneTitle: "حذف الحساب",
    profileDeleteConfirmLabel: "أدخل كلمة السر للتأكيد",
    profileDeletePasswordPlaceholder: "أدخل كلمة السر",
    profileDeleteAccountBtnText: "حذف حسابي",
    profileCloseBtn: "إغلاق",
    enterPasswordToDelete: "الرجاء إدخال كلمة السر لتأكيد حذف الحساب",
    confirmDeleteAccount:
      "هل أنت متأكد إنك بدك تحذف حسابك نهائياً؟ هالإجراء ما فيه رجوع.",

    settingsTitle: "الإعدادات",
    settingsComingSoon: "سيتم إضافة إعدادات التقييمات قريباً",
    generalSettings: "الإعدادات العامة",
    platformName: "اسم المنصة",
    currency: "العملة",
    discountCodes: "كودات الخصم",
    addDiscount: "إضافة كود خصم",
    notificationSettings: "الإشعارات",
    markAllRead: "تحديد الكل كمقروء",
    viewAllNotif: "عرض كل الإشعارات",
    newMessage: "رسالة جديدة",
    resolveMessage: "حل الرسالة",
    messageResolved: "تم حل الرسالة بنجاح",
    friendRequest: "طلب صداقة",
    newReport: "تقرير جديد",
    youHave3Unread: "لديك 3 رسائل غير مقروءة",
    alexanderSentRequest: "ألكسندر أرسل لك طلب صداقة",
    monthlyReportReady: "التقرير الشهري جاهز",
    fiveMinAgo: "منذ 5 دقائق",
    oneHourAgo: "منذ ساعة",
    yesterday: "أمس",
    newBooking: "حجز جديد",
    cancelledBooking: "إلغاء حجز",
    newHotel: "فندق جديد",
    newReview: "تقييم جديد",
    reviewsSettings: "إعدادات التقييمات",
    autoApprove: "موافقة تلقائية على التقييمات",
    allowReplies: "السماح بالرد على التقييمات",
    reviewsPerPage: "عدد التقييمات في الصفحة:",
    saveSettings: "حفظ الإعدادات",

    hotelDetails: "تفاصيل الفندق",
    services: "الخدمات:",
    roomTypes: "أنواع الغرف:",
    contact: "التواصل:",
    noServices: "لا توجد خدمات",
    noRoomTypes: "لا توجد أنواع غرف",
    noContacts: "لا توجد روابط تواصل",
    noReviewsYet: "لا توجد تقييمات",

    // ===== الإشعارات =====
    notif_hotel_added: "تم إضافة فندق جديد بنجاح",
    notif_booking_created: "تم إنشاء حجز جديد",
    notif_booking_cancelled: "تم إلغاء حجز",
    notif_room_added: "تم إضافة غرفة جديدة",
    justNow: "الآن",
    noNotificationsYet: "ما في إشعارات لهلق",

    // ============================================================
    // نوافذ إضافة وتعديل فندق
    // ============================================================
    addHotelTitle: "إضافة فندق جديد",
    editHotelTitle: "تعديل الفندق",

    hotelNameAr: "اسم الفندق (عربي) *",
    hotelNameEn: "اسم الفندق (إنكليزي) *",
    hotelCityLabel: "المدينة *",
    hotelDescAr: "الوصف (عربي)",
    hotelDescEn: "الوصف (إنكليزي)",
    hotelRatingLabel: "التقييم *",
    hotelImageLabel: "الصور (حتى 5)",
    deleteHotelImage: "حذف الصورة",
    confirmDeleteHotelImage: "هل أنت متأكد من حذف هذه الصورة؟",
    hotelImageDeleted: "تم حذف الصورة بنجاح.",
    maxImagesError: "أقصى عدد صور تقدر ترفعهم 5",
    hotelServicesLabel: "الخدمات المتوفرة",
    hotelContactLabel: "روابط التواصل",
    hotelRoomsLabel: "أنواع الغرف",

    roomSingleLabel: "مفردة",
    roomDoubleLabel: "مزدوجة",
    roomJuniorLabel: "جناح مفرد",
    roomExecutiveLabel: "جناح مزدوج",

    roomCountPlaceholder: "العدد",
    roomPricePlaceholder: "السعر",

    saveHotel: "حفظ الفندق",
    updateHotel: "تحديث الفندق",
    cancelHotel: "إلغاء",

    // ============================================================
    // حقول الفندق - إضافة
    // ============================================================
    addHotelNameArPlaceholder: "أدخل اسم الفندق بالعربية",
    addHotelNameEnPlaceholder: "أدخل اسم الفندق بالإنكليزية",
    addHotelCityPlaceholder: "اختر المدينة",
    addHotelDescArPlaceholder: "أدخل وصف الفندق بالعربية",
    addHotelDescEnPlaceholder: "أدخل وصف الفندق بالإنكليزية",
    addHotelImagePlaceholder: "أدخل رابط الصورة",

    // ============================================================
    // حقول الفندق - تعديل
    // ============================================================
    editHotelNameArPlaceholder: "أدخل اسم الفندق بالعربية",
    editHotelNameEnPlaceholder: "أدخل اسم الفندق بالإنكليزية",
    editHotelCityPlaceholder: "اختر المدينة",
    editHotelDescArPlaceholder: "أدخل وصف الفندق بالعربية",
    editHotelDescEnPlaceholder: "أدخل وصف الفندق بالإنكليزية",
    editHotelImagePlaceholder: "أدخل رابط الصورة",

    // ============================================================
    // الموقع الجغرافي
    // ============================================================
    addHotelLocationArLabel: "العنوان (عربي)",
    addHotelLocationEnLabel: "العنوان (إنكليزي)",
    editHotelLocationArLabel: "العنوان (عربي)",
    editHotelLocationEnLabel: "العنوان (إنكليزي)",
    hotelDetailsLocationLabel: "الموقع الجغرافي:",

    addHotelLocationArPlaceholder: "مثال: دمشق - حارة القبان",
    addHotelLocationEnPlaceholder: "مثال: دمشق - حارة القبان",
    editHotelLocationArPlaceholder: "مثال: دمشق - حارة القبان",
    editHotelLocationEnPlaceholder: "مثال: دمشق - حارة القبان",

    // ===== وصف الفندق بالإنكليزي =====

    // ===== إدارة الغرف (Rooms) =====
    menuRooms: "الغرف",
    roomsManagement: "الغرف",
    addRoom: "إضافة غرفة جديدة",
    editRoomTitle: "تعديل الغرفة",
    roomHotelLabel: "الفندق *",
    roomNumberLabel: "رقم الغرفة *",
    addRoomNumberPlaceholder: "مثال: 101",
    editRoomNumberPlaceholder: "مثال: 101",
    roomTypeLabel: "نوع الغرفة *",
    roomTypeSingle: "مفردة",
    roomTypeDouble: "مزدوجة",
    roomTypeSuite: "جناح",
    roomTypeDeluxe: "ديلوكس",
    roomPriceLabel: "السعر لليلة ($) *",
    addRoomPricePlaceholder: "100",
    editRoomPricePlaceholder: "100",
    roomCapacityLabel: "السعة (عدد الضيوف) *",
    addRoomCapacityPlaceholder: "2",
    editRoomCapacityPlaceholder: "2",
    roomStatusLabel: "الحالة *",
    roomStatusAvailable: "متاحة",
    roomStatusBooked: "محجوزة",
    roomStatusMaintenance: "صيانة",
    roomImageLabel: "صورة الغرفة",
    roomSaveBtn: "حفظ الغرفة",
    roomUpdateBtn: "تحديث الغرفة",
    roomNumber: "رقم الغرفة",
    roomPrice: "السعر",
    roomCapacity: "السعة",
    roomStatus: "الحالة",
    noRooms: "لا توجد غرف",
    enterRoomNumber: "الرجاء إدخال رقم الغرفة",
    enterRoomPrice: "الرجاء إدخال سعر صحيح",
    enterRoomCapacity: "الرجاء إدخال سعة صحيحة",
    confirmDeleteRoom: "هل أنت متأكد من حذف هذه الغرفة؟",
    roomAdded: "تم إضافة الغرفة بنجاح!",
    duplicateRoomNumber: "رقم الغرفة موجود مسبقاً في الفندق المختار.",
    roomUpdated: "تم تحديث الغرفة بنجاح!",
    roomDeleted: "تم حذف الغرفة بنجاح!",

    // ============================================================
    // روابط التواصل
    // ============================================================
    addWhatsappPlaceholder: "أدخل رابط واتساب",
    addFacebookPlaceholder: "أدخل رابط فيسبوك",
    addInstagramPlaceholder: "أدخل رابط إنستغرام",
    addWebsitePlaceholder: "أدخل رابط الموقع",
    addPhonePlaceholder: "أدخل رقم الموبايل",
    addEmailPlaceholder: "أدخل البريد الإلكتروني",

    editWhatsappPlaceholder: "أدخل رابط واتساب",
    editFacebookPlaceholder: "أدخل رابط فيسبوك",
    editInstagramPlaceholder: "أدخل رابط إنستغرام",
    editWebsitePlaceholder: "أدخل رابط الموقع",
    editPhonePlaceholder: "أدخل رقم الموبايل",
    editEmailPlaceholder: "أدخل البريد الإلكتروني",

    editContactWhatsapp: "https://wa.me/123456789",
    editContactInstagram: "https://instagram.com/fourseasons",
    editContactFacebook: "https://facebook.com/fourseasons",
    editContactWebsite: "https://fourseasons.com",

    // ===== رسائل التنبيه =====
    alertTitle: "تنبيه",
    alertOk: "موافق",
    confirmTitle: "تأكيد",
    confirmYes: "نعم",
    confirmNo: "لا",
    confirmDelete: "هل أنت متأكد من حذف هذا العنصر؟",
    confirmLogout: "هل أنت متأكد من تسجيل الخروج؟",
    successTitle: "نجاح",

    hotelUpdated: "تم تحديث الفندق بنجاح!",
    userUpdated: "تم تحديث المستخدم بنجاح!",
    userAdded: "تم إضافة المستخدم بنجاح!",
    addUserNamePlaceholder: "أدخل الاسم الكامل",
    addUserEmailPlaceholder: "أدخل البريد الإلكتروني",
    addUserPhonePlaceholder: "أدخل رقم الهاتف",
    addUserPhoneLabel: "الهاتف",
    addUserPasswordPlaceholder: "أدخل كلمة السر (6 أحرف على الأقل)",
    editUserLocalNoticeText:
      "تعديل الاسم/الإيميل بيتحفظ محلياً بس — الباك اند بيدعم بس تغيير الدور.",
    addUserLocalNoticeText:
      "هالمستخدم بيتحفظ محلياً بس — الباك اند ما عندو endpoint لإنشاء مستخدم من الأدمن (التسجيل عام بس عبر /register).",
    bookingUpdated: "تم تحديث الحجز بنجاح!",
    hotelDeleted: "تم حذف الفندق بنجاح!",
    toggleHotelStatus: "تفعيل / تعطيل",
    hotelStatusToggled: "تم تحديث حالة الفندق بنجاح!",
    confirmToggleHotelStatus: "هل أنت متأكد من تغيير حالة هالفندق؟",
    transferOwnership: "نقل الملكية",
    transferHotelTitle: "نقل ملكية الفندق",
    transferHotelNewOwnerLabel: "المالك الجديد (مدير)",
    transferHotelCurrentOwner: "المالك الحالي: ",
    transferHotelNoManagers: "ما في مدراء تانيين متوفرين",
    transferHotelSuccess: "تم نقل ملكية الفندق بنجاح!",
    selectNewOwner: "الرجاء اختيار مالك جديد",
    bookingDeleted: "تم حذف الحجز بنجاح!",
    replySent: "تم إرسال الرد بنجاح!",
    profileUpdated: "تم تحديث الملف الشخصي بنجاح!",
    settingsSaved: "تم حفظ الإعدادات بنجاح!",
    settingsLocalNoticeText:
      "اسم المنصة والعملة هدول بس يلي بتتحفظ بمتصفح/جهاز هلق (localStorage)، مش عالسيرفر، وما بيتزامنوا مع أي جهاز تاني.",
    couponsApiNoticeText:
      "أكواد الخصم مربوطة مباشرة بالباك اند (/api/coupons).",

    errorTitle: "خطأ",
    enterHotelName: "الرجاء إدخال اسم الفندق",
    enterGuestName: "الرجاء إدخال اسم الضيف",
    enterFullName: "الرجاء إدخال الاسم الكامل",
    enterValidEmail: "الرجاء إدخال بريد إلكتروني صحيح",
    enterPasswordMin6: "كلمة السر يجب أن تكون 6 أحرف على الأقل",
    passwordsNotMatch: "كلمات السر غير متطابقة!",
    invalidDiscount: "كود الخصم غير صحيح!",
    selectHotel: "الرجاء اختيار فندق",
    enterReply: "الرجاء إدخال رد",
    enterHotelNameAr: "الرجاء إدخال اسم الفندق",
    hotelAdded: "تم إضافة الفندق بنجاح!",
    bookingAdded: "تم إضافة الحجز بنجاح!",

    // ===== نافذة المظهر =====
    chooseTheme: "اختر المظهر",
    lightMode: "وضع نهاري",
    darkMode: "وضع ليلي",
    autoMode: "تلقائي (حسب النظام)",

    // ===== أزرار عامة =====
    cancel: "إلغاء",
    save: "حفظ",
    edit: "تعديل",
    delete: "حذف",
    view: "عرض",

    // ============================================================
    // PLACEHOLDERS
    // ============================================================

    // Add Booking
    bookingGuestPlaceholder: "أدخل اسم الضيف",
    bookingWalletPlaceholder: "أدخل رقم المحفظة",
    bookingDiscountPlaceholder: "أدخل كود الخصم (اختياري)",
    bookingAmountPlaceholder: "أدخل السعر",
    bookingRoomsPlaceholder: "عدد الغرف",

    // Edit Booking
    editBookingGuestPlaceholder: "أدخل اسم الضيف",
    editBookingWalletPlaceholder: "أدخل رقم المحفظة",
    editBookingDiscountPlaceholder: "أدخل كود الخصم (اختياري)",
    editBookingAmountPlaceholder: "أدخل السعر",
    editBookingRoomsPlaceholder: "عدد الغرف",

    // Add Hotel
    addHotelNamePlaceholder: "أدخل اسم الفندق",
    addHotelCityPlaceholder: "اختر المدينة",
    addHotelDescPlaceholder: "أدخل وصف الفندق",
    addHotelImagePlaceholder: "أدخل رابط الصورة",

    // Edit Hotel
    editHotelNamePlaceholder: "أدخل اسم الفندق",
    editHotelCityPlaceholder: "اختر المدينة",
    editHotelDescPlaceholder: "أدخل وصف الفندق",
    editHotelImagePlaceholder: "أدخل رابط الصورة",

    // Add Hotel Links
    addWhatsappPlaceholder: "أدخل رابط واتساب",
    addFacebookPlaceholder: "أدخل رابط فيسبوك",
    addInstagramPlaceholder: "أدخل رابط إنستغرام",
    addWebsitePlaceholder: "أدخل رابط الموقع",

    // Edit Hotel Links
    editContactWhatsapp: "https://wa.me/123456789",
    editContactInstagram: "https://instagram.com/fourseasons",
    editContactFacebook: "https://facebook.com/fourseasons",
    editContactWebsite: "https://fourseasons.com",

    // Users

    // Profile
    profileNamePlaceholder: "أدخل اسمك الكامل",
    profileEmailPlaceholder: "أدخل بريدك الإلكتروني",
    profilePasswordPlaceholder: "أدخل كلمة سر جديدة (اختياري)",
  },
};

// ============================================================
// ملاحظة: كان هون بلوك بيانات وهمية (window.allBookings/allHotels/
// allUsers/allReviews) بشكل قديم مش مطابق لـ BookingResource/
// HotelResource الحقيقيين، ومكرّر عن البيانات الفعلية الموجودة جوا
// DOMContentLoaded تحت. اتشال لأنو ما كان مستخدم بأي مكان فعلي —
// البيانات الحقيقية يلي فعلياً بتتعرض وتنحفظ موجودة جوا DOMContentLoaded.
// ============================================================

// ============================================================
// القسم 1: نظام الترجمة (اللغة العربية والإنكليزية)
// ============================================================

(function () {
  // ----- 1.1 تحديد اللغة الحالية -----
  window.currentLang = "en";

  var savedLang = localStorage.getItem("appLang");
  if (savedLang && (savedLang === "en" || savedLang === "ar")) {
    window.currentLang = savedLang;
  }

  // ----- 1.2 دالة تحديث الحقول الداخلية (placeholders) -----
  function updateAllInputPlaceholders(lang) {
    var t = window.LANG[lang];
    if (!t) return;

    var inputs = document.querySelectorAll(
      'input[type="text"], input[type="email"], input[type="password"], input[type="number"], input[type="date"], input[type="tel"], textarea, select',
    );
    inputs.forEach(function (input) {
      var placeholderKey = input.getAttribute("data-placeholder-key");
      if (placeholderKey && t[placeholderKey]) {
        input.placeholder = t[placeholderKey];
      }
    });
  }

  // ----- 1.3 دالة ترجمة المدن في إضافة وتعديل فندق -----
  function translateCitySelects(lang) {
    var cities = window.CITY_MAP;
    /*
      { ar: "دمشق", en: "Damascus" },
      { ar: "حلب", en: "Aleppo" },
      { ar: "اللاذقية", en: "Latakia" },
      { ar: "حماة", en: "Hama" },
      { ar: "حمص", en: "Homs" },
      { ar: "طرطوس", en: "Tartous" },
      { ar: "إدلب", en: "Idlib" },
      { ar: "دير الزور", en: "Deir Ezzor" },
      { ar: "الحسكة", en: "Hasaka" },
      { ar: "تدمر", en: "Palmyra" },
      { ar: "السويداء", en: "Sweida" },
    */

    // ---- ترجمة مدن إضافة فندق ----
    var addCitySelect = document.getElementById("hotelCity");
    if (addCitySelect) {
      var currentVal = addCitySelect.value;
      addCitySelect.innerHTML = "";
      cities.forEach(function (city) {
        var opt = document.createElement("option");
        opt.value = city.ar;
        opt.textContent = lang === "en" ? city.en : city.ar;
        addCitySelect.appendChild(opt);
      });
      addCitySelect.value = currentVal;
    }

    // ---- ترجمة مدن تعديل فندق ----
    var editCitySelect = document.getElementById("editHotelCity");
    if (editCitySelect) {
      var currentVal = editCitySelect.value;
      editCitySelect.innerHTML = "";
      cities.forEach(function (city) {
        var opt = document.createElement("option");
        opt.value = city.ar;
        opt.textContent = lang === "en" ? city.en : city.ar;
        editCitySelect.appendChild(opt);
      });
      editCitySelect.value = currentVal;
    }
  }

  // ----- 1.4 دالة ترجمة الخدمات في إضافة وتعديل فندق -----
  function translateServiceLabels(lang) {
    var serviceLabels = {
      wifi: { ar: "إنترنت", en: "WiFi" },
      delivery: { ar: "توصيل طلبات", en: "Delivery" },
      gym: { ar: "نادي رياضي", en: "Gym" },
      airportTransfer: { ar: "توصيل إلى الفندق", en: "Airport Transfer" },
      nursery: { ar: "حضانة أطفال", en: "Nursery" },
      spa: { ar: "سبا", en: "Spa" },
      cafe: { ar: "كافيه", en: "Cafe" },
      restaurant: { ar: "مطعم", en: "Restaurant" },
      buffet: { ar: "بوفيه", en: "Buffet" },
      wedding: { ar: "قاعة أفراح", en: "Wedding Hall" },
      meeting: { ar: "قاعة اجتماعات", en: "Meeting Room" },
      parking: { ar: "موقف سيارات", en: "Parking" },
      pool: { ar: "مسبح", en: "Pool" },
      247: { ar: "خدمة 24 ساعة", en: "24/7 Service" },
    };

    // ---- ترجمة خدمات إضافة فندق ----
    document
      .querySelectorAll("#addHotelModal .service-label")
      .forEach(function (label) {
        var key = label.querySelector("input")?.value;
        var translatedLabel =
          label.dataset[lang] ||
          (key && serviceLabels[key] && serviceLabels[key][lang]);
        if (translatedLabel) {
          var textNode = label.childNodes[label.childNodes.length - 1];
          if (textNode) {
            textNode.textContent = " " + translatedLabel;
          }
        }
      });

    // ---- ترجمة خدمات تعديل فندق ----
    document
      .querySelectorAll("#editHotelModal .service-label")
      .forEach(function (label) {
        var key = label.querySelector("input")?.value;
        var translatedLabel =
          label.dataset[lang] ||
          (key && serviceLabels[key] && serviceLabels[key][lang]);
        if (translatedLabel) {
          var textNode = label.childNodes[label.childNodes.length - 1];
          if (textNode) {
            textNode.textContent = " " + translatedLabel;
          }
        }
      });
  }

  // ملاحظة: كانت هون دالة translateBookingSelects لترجمة قوائم
  // "نوع الغرفة"/"الحالة" بنافذة "إضافة حجز" — انحذفت مع النافذة
  // نفسها (ما في POST /api/bookings للأدمن). ترجمة "الحالة" بنافذة
  // "تعديل حجز" الحالية صايرة مباشرة بالـ id تبع كل خيار (شوف قسم
  // نافذة تعديل حجز فوق).

  // ----- 1.6 دالة ترجمة خيارات الدور بنافذة تعديل دور المستخدم -----
  // ملاحظة API: ما في إضافة مستخدم (userRole) ولا حقل status إطلاقاً —
  // الحقل الوحيد المدعوم هو تغيير الدور بنافذة التعديل (editUserRole).
  function translateUserSelects(lang) {
    var roleOptions = [
      { value: "admin", ar: "مدير", en: "Admin" },
      { value: "manager", ar: "مدير فندق", en: "Manager" },
      { value: "user", ar: "مستخدم", en: "User" },
    ];

    // ---- ترجمة الدور بنافذة تعديل دور المستخدم ----
    var editRoleSelect = document.getElementById("editUserRole");
    if (editRoleSelect) {
      var currentVal = editRoleSelect.value;
      editRoleSelect.innerHTML = "";
      roleOptions.forEach(function (o) {
        var opt = document.createElement("option");
        opt.value = o.value;
        opt.textContent = lang === "en" ? o.en : o.ar;
        editRoleSelect.appendChild(opt);
      });
      editRoleSelect.value = currentVal;
    }
  }

  // ----- 1.7 الدالة الرئيسية لتطبيق اللغة -----
  window.applyLanguage = function (lang) {
    var t = window.LANG[lang];
    if (!t) return;

    // ---- تحديث العناصر الأساسية ----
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
    el = document.getElementById("menuRooms");
    if (el) el.textContent = t.menuRooms;
    el = document.getElementById("menuBookings");
    if (el) el.textContent = t.menuBookings;
    el = document.getElementById("menuUsers");
    if (el) el.textContent = t.menuUsers;
    el = document.getElementById("menuReviews");
    if (el) el.textContent = t.menuReviews;
    el = document.getElementById("menuProfile");
    if (el) el.textContent = t.menuProfile;
    el = document.getElementById("menuSettings");
    if (el) el.textContent = t.menuSettings;
    el = document.getElementById("menuCoupons");
    if (el) el.textContent = t.menuCoupons || "Coupons";
    el = document.getElementById("menuServices");
    if (el) el.textContent = t.menuServices || "Services";
    el = document.getElementById("menuLogout");
    if (el) el.textContent = t.menuLogout;
    el = document.getElementById("userName");
    if (el) {
      var storedUserName = localStorage.getItem("userName");
      el.textContent = storedUserName || t.userName;
    }

    // ---- تحديث الفلاتر ----
    updateFiltersLanguage(t);

    // ---- تحديث النوافذ المنبثقة ----
    updateModalsLanguage(t);

    // ---- تحديث الحقول الداخلية ----
    updateAllInputPlaceholders(lang);

    // ---- ترجمة المدن والخدمات في الفنادق ----
    translateCitySelects(lang);
    translateServiceLabels(lang);

    // ---- ترجمة خيارات المستخدمين ----
    translateUserSelects(lang);

    // ---- تحديث الإشعارات (فقط رأس القائمة؛ المحتوى ديناميكي عبر renderNotifications) ----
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

    // ---- تحديث المحتوى الحالي ----
    refreshCurrentContent();
  };

  // ----- 1.8 دالة تحديث الفلاتر -----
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

    var filterRating = document.getElementById("filterRating");
    if (filterRating) {
      var options = filterRating.options;
      for (var i = 0; i < options.length; i++) {
        if (options[i].value === "all") options[i].textContent = t.allRatings;
      }
    }

    var searchInput = document.getElementById("searchInput");
    if (searchInput) searchInput.placeholder = t.searchPlaceholder;
  }

  // ----- 1.9 دالة تحديث النوافذ المنبثقة -----
  function updateModalsLanguage(t) {
    var el;

    // ---- نافذة المظهر ----
    el = document.getElementById("themeModalTitle");
    if (el) el.textContent = t.chooseTheme;
    el = document.getElementById("themeLight");
    if (el) el.textContent = t.lightMode;
    el = document.getElementById("themeDark");
    if (el) el.textContent = t.darkMode;
    el = document.getElementById("themeAuto");
    if (el) el.textContent = t.autoMode;

    // ---- نافذة الملف الشخصي (عرض فقط + حذف حساب) ----
    el = document.getElementById("profileTitle");
    if (el) el.textContent = t.profileTitle;
    el = document.getElementById("profileFullNameLabel");
    if (el) el.textContent = t.profileFullNameLabel;
    el = document.getElementById("profileEmailLabel");
    if (el) el.textContent = t.profileEmailLabel;
    el = document.getElementById("profileCancel");
    if (el) el.textContent = t.profileCancel;
    el = document.getElementById("profileDangerZoneTitle");
    if (el) el.textContent = t.profileDangerZoneTitle;
    el = document.getElementById("profileDeleteConfirmLabel");
    if (el) el.textContent = t.profileDeleteConfirmLabel;
    el = document.getElementById("profileDeleteAccountBtnText");
    if (el) el.textContent = t.profileDeleteAccountBtnText;
    el = document.getElementById("profileName");
    if (el) el.placeholder = t.profileNamePlaceholder;
    el = document.getElementById("profileDeletePassword");
    if (el) el.placeholder = t.profileDeletePasswordPlaceholder;

    // ---- نافذة الإعدادات ----
    el = document.getElementById("settingsTitle");
    if (el) el.textContent = t.settingsTitle;
    el = document.getElementById("settingsLocalNoticeText");
    if (el) el.textContent = t.settingsLocalNoticeText;
    el = document.getElementById("couponsApiNoticeText");
    if (el) el.textContent = t.couponsApiNoticeText;
    el = document.getElementById("settingsGeneralTitle");
    if (el) el.textContent = t.generalSettings;
    el = document.getElementById("settingsPlatformLabel");
    if (el) el.textContent = t.platformName;
    el = document.getElementById("settingsCurrencyLabel");
    if (el) el.textContent = t.currency;
    el = document.getElementById("settingsDiscountTitle");
    if (el) el.textContent = t.discountCodes;
    el = document.getElementById("settingsAddDiscount");
    if (el) el.textContent = t.addDiscount;
    el = document.getElementById("settingsNotifTitle");
    if (el) el.textContent = t.notificationSettings;
    el = document.getElementById("settingsNotifBooking");
    if (el) el.textContent = t.newBooking;
    el = document.getElementById("settingsNotifCancel");
    if (el) el.textContent = t.cancelledBooking;
    el = document.getElementById("settingsNotifHotel");
    if (el) el.textContent = t.newHotel;
    el = document.getElementById("settingsNotifReview");
    if (el) el.textContent = t.newReview;
    el = document.getElementById("settingsCancel");
    if (el) el.textContent = t.cancel;
    el = document.getElementById("settingsSave");
    if (el) el.textContent = t.saveSettings;
    el = document.getElementById("couponCodeLabel");
    if (el) el.textContent = t.code;
    el = document.getElementById("couponTypeLabel");
    if (el) el.textContent = t.couponType;
    el = document.getElementById("couponValueLabel");
    if (el) el.textContent = t.couponValue;
    el = document.getElementById("couponMaxUsesLabel");
    if (el) el.textContent = t.couponMaxUses;
    el = document.getElementById("couponExpiresLabel");
    if (el) el.textContent = t.couponExpires;
    el = document.getElementById("couponActiveLabel");
    if (el) el.textContent = t.active;
    el = document.getElementById("couponCancel");
    if (el) el.textContent = t.cancel;
    el = document.getElementById("couponSave");
    if (el) el.textContent = t.save;
    // ---- نافذة إضافة/تعديل خدمة ----
    el = document.getElementById("serviceNameArLabel");
    if (el) el.textContent = t.serviceNameArLabel;
    el = document.getElementById("serviceNameEnLabel");
    if (el) el.textContent = t.serviceNameEnLabel;
    el = document.getElementById("serviceCancel");
    if (el) el.textContent = t.serviceCancel;
    el = document.getElementById("serviceSave");
    if (el) el.textContent = t.serviceSave;
    // ---- نافذة إضافة فندق ----
    el = document.getElementById("addHotelTitle");
    if (el) el.textContent = t.addHotelTitle;
    el = document.getElementById("addHotelNameArLabel");
    if (el) el.textContent = t.hotelNameAr;
    el = document.getElementById("addHotelNameEnLabel");
    if (el) el.textContent = t.hotelNameEn;
    el = document.getElementById("addHotelCityLabel");
    if (el) el.textContent = t.hotelCityLabel;
    el = document.getElementById("addHotelDescArLabel");
    if (el) el.textContent = t.hotelDescAr;
    el = document.getElementById("addHotelDescEnLabel");
    if (el) el.textContent = t.hotelDescEn;
    el = document.getElementById("addHotelRatingLabel");
    if (el) el.textContent = t.hotelRatingLabel;
    el = document.getElementById("addHotelImageLabel");
    if (el) el.textContent = t.hotelImageLabel;
    el = document.getElementById("addHotelServicesLabel");
    if (el) el.textContent = t.hotelServicesLabel;
    el = document.getElementById("addHotelLocationArLabel");
    if (el) el.textContent = t.addHotelLocationArLabel;
    el = document.getElementById("addHotelLocationEnLabel");
    if (el) el.textContent = t.addHotelLocationEnLabel;
    el = document.getElementById("addHotelContactLabel");
    if (el) el.textContent = t.hotelContactLabel;
    el = document.getElementById("addHotelCancel");
    if (el) el.textContent = t.cancelHotel;
    el = document.getElementById("addHotelSave");
    if (el) el.textContent = t.saveHotel;

    // ---- نافذة نقل ملكية فندق ----
    el = document.getElementById("transferHotelTitle");
    if (el) el.textContent = t.transferHotelTitle;
    el = document.getElementById("transferHotelNewOwnerLabel");
    if (el) el.textContent = t.transferHotelNewOwnerLabel;
    el = document.getElementById("transferHotelCancel");
    if (el) el.textContent = t.cancel;
    el = document.getElementById("transferHotelSave");
    if (el) el.textContent = t.transferOwnership;

    // Placeholders - إضافة فندق
    el = document.getElementById("hotelNameAr");
    if (el) el.placeholder = t.addHotelNameArPlaceholder;
    el = document.getElementById("hotelNameEn");
    if (el) el.placeholder = t.addHotelNameEnPlaceholder;
    el = document.getElementById("hotelDescriptionAr");
    if (el) el.placeholder = t.addHotelDescArPlaceholder;
    el = document.getElementById("hotelDescriptionEn");
    if (el) el.placeholder = t.addHotelDescEnPlaceholder;
    el = document.getElementById("contactFacebook");
    if (el) el.placeholder = t.addFacebookPlaceholder || t.facebookPlaceholder;
    el = document.getElementById("contactInstagram");
    if (el)
      el.placeholder = t.addInstagramPlaceholder || t.instagramPlaceholder;
    el = document.getElementById("contactPhone");
    if (el) el.placeholder = t.addPhonePlaceholder;
    el = document.getElementById("contactEmail");
    if (el) el.placeholder = t.addEmailPlaceholder;

    // ✅✅✅ إضافة Placeholder للموقع الجغرافي (إضافة فندق) ✅✅✅
    el = document.getElementById("hotelLocationAr");
    if (el) el.placeholder = t.addHotelLocationArPlaceholder;
    el = document.getElementById("hotelLocationEn");
    if (el) el.placeholder = t.addHotelLocationEnPlaceholder;

    // ---- نافذة تعديل فندق ----
    el = document.getElementById("editHotelTitle");
    if (el) el.textContent = t.editHotelTitle;
    el = document.getElementById("editHotelNameArLabel");
    if (el) el.textContent = t.hotelNameAr;
    el = document.getElementById("editHotelNameEnLabel");
    if (el) el.textContent = t.hotelNameEn;
    el = document.getElementById("editHotelCityLabel");
    if (el) el.textContent = t.hotelCityLabel;
    el = document.getElementById("editHotelDescArLabel");
    if (el) el.textContent = t.hotelDescAr;
    el = document.getElementById("editHotelDescEnLabel");
    if (el) el.textContent = t.hotelDescEn;
    el = document.getElementById("editHotelRatingLabel");
    if (el) el.textContent = t.hotelRatingLabel;
    el = document.getElementById("editHotelStatusLabel");
    if (el) el.textContent = t.status;
    el = document.getElementById("editHotelImageLabel");
    if (el) el.textContent = t.hotelImageLabel;
    el = document.getElementById("editHotelServicesLabel");
    if (el) el.textContent = t.hotelServicesLabel;
    el = document.getElementById("editHotelLocationArLabel");
    if (el) el.textContent = t.editHotelLocationArLabel;
    el = document.getElementById("editHotelLocationEnLabel");
    if (el) el.textContent = t.editHotelLocationEnLabel;
    el = document.getElementById("editHotelContactLabel");
    if (el) el.textContent = t.hotelContactLabel;
    el = document.getElementById("editHotelCancel");
    if (el) el.textContent = t.cancelHotel;
    el = document.getElementById("editHotelSave");
    if (el) el.textContent = t.updateHotel;

    // Placeholders - تعديل فندق
    el = document.getElementById("editHotelNameAr");
    if (el) el.placeholder = t.editHotelNameArPlaceholder;
    el = document.getElementById("editHotelNameEn");
    if (el) el.placeholder = t.editHotelNameEnPlaceholder;
    el = document.getElementById("editHotelDescriptionAr");
    if (el) el.placeholder = t.editHotelDescArPlaceholder;
    el = document.getElementById("editHotelDescriptionEn");
    if (el) el.placeholder = t.editHotelDescEnPlaceholder;
    el = document.getElementById("editContactFacebook");
    if (el) el.placeholder = t.editFacebookPlaceholder || t.facebookPlaceholder;
    el = document.getElementById("editContactInstagram");
    if (el)
      el.placeholder = t.editInstagramPlaceholder || t.instagramPlaceholder;
    el = document.getElementById("editContactPhone");
    if (el) el.placeholder = t.editPhonePlaceholder;
    el = document.getElementById("editContactEmail");
    if (el) el.placeholder = t.editEmailPlaceholder;

    // ✅✅✅ إضافة Placeholder للموقع الجغرافي (تعديل فندق) ✅✅✅
    el = document.getElementById("editHotelLocationAr");
    if (el) el.placeholder = t.editHotelLocationArPlaceholder;
    el = document.getElementById("editHotelLocationEn");
    if (el) el.placeholder = t.editHotelLocationEnPlaceholder;

    // ---- نافذة إضافة غرفة ----
    el = document.getElementById("addRoomTitle");
    if (el) el.textContent = t.addRoom;
    el = document.getElementById("addRoomHotelLabel");
    if (el) el.textContent = t.roomHotelLabel;
    el = document.getElementById("addRoomNumberLabel");
    if (el) el.textContent = t.roomNumberLabel;
    el = document.getElementById("addRoomTypeLabel");
    if (el) el.textContent = t.roomTypeLabel;
    el = document.getElementById("addRoomTypeSingleOpt");
    if (el) el.textContent = t.roomTypeSingle;
    el = document.getElementById("addRoomTypeDoubleOpt");
    if (el) el.textContent = t.roomTypeDouble;
    el = document.getElementById("addRoomTypeSuiteOpt");
    if (el) el.textContent = t.roomTypeSuite;
    el = document.getElementById("addRoomTypeDeluxeOpt");
    if (el) el.textContent = t.roomTypeDeluxe;
    el = document.getElementById("addRoomPriceLabel");
    if (el) el.textContent = t.roomPriceLabel;
    el = document.getElementById("addRoomCapacityLabel");
    if (el) el.textContent = t.roomCapacityLabel;
    el = document.getElementById("addRoomStatusLabel");
    if (el) el.textContent = t.roomStatusLabel;
    el = document.getElementById("addRoomStatusAvailableOpt");
    if (el) el.textContent = t.roomStatusAvailable;
    el = document.getElementById("addRoomStatusBookedOpt");
    if (el) el.textContent = t.roomStatusBooked;
    el = document.getElementById("addRoomStatusMaintenanceOpt");
    if (el) el.textContent = t.roomStatusMaintenance;
    el = document.getElementById("addRoomImageLabel");
    if (el) el.textContent = t.roomImageLabel;
    el = document.getElementById("addRoomCancel");
    if (el) el.textContent = t.cancel;
    el = document.getElementById("addRoomSave");
    if (el) el.textContent = t.roomSaveBtn;

    // ---- نافذة تعديل غرفة ----
    el = document.getElementById("editRoomTitle");
    if (el) el.textContent = t.editRoomTitle;
    el = document.getElementById("editRoomHotelLabel");
    if (el) el.textContent = t.roomHotelLabel;
    el = document.getElementById("editRoomNumberLabel");
    if (el) el.textContent = t.roomNumberLabel;
    el = document.getElementById("editRoomTypeLabel");
    if (el) el.textContent = t.roomTypeLabel;
    el = document.getElementById("editRoomTypeSingleOpt");
    if (el) el.textContent = t.roomTypeSingle;
    el = document.getElementById("editRoomTypeDoubleOpt");
    if (el) el.textContent = t.roomTypeDouble;
    el = document.getElementById("editRoomTypeSuiteOpt");
    if (el) el.textContent = t.roomTypeSuite;
    el = document.getElementById("editRoomTypeDeluxeOpt");
    if (el) el.textContent = t.roomTypeDeluxe;
    el = document.getElementById("editRoomPriceLabel");
    if (el) el.textContent = t.roomPriceLabel;
    el = document.getElementById("editRoomCapacityLabel");
    if (el) el.textContent = t.roomCapacityLabel;
    el = document.getElementById("editRoomStatusLabel");
    if (el) el.textContent = t.roomStatusLabel;
    el = document.getElementById("editRoomStatusAvailableOpt");
    if (el) el.textContent = t.roomStatusAvailable;
    el = document.getElementById("editRoomStatusBookedOpt");
    if (el) el.textContent = t.roomStatusBooked;
    el = document.getElementById("editRoomStatusMaintenanceOpt");
    if (el) el.textContent = t.roomStatusMaintenance;
    el = document.getElementById("editRoomImageLabel");
    if (el) el.textContent = t.roomImageLabel;
    el = document.getElementById("editRoomCancel");
    if (el) el.textContent = t.cancel;
    el = document.getElementById("editRoomSave");
    if (el) el.textContent = t.roomUpdateBtn;

    // ---- نافذة تعديل حجز ----
    el = document.getElementById("editBookingTitle");
    if (el) el.textContent = t.editBookingTitle;
    el = document.getElementById("editBookingGuestLabel");
    if (el) el.textContent = t.editBookingGuestLabel;
    el = document.getElementById("editBookingHotelLabel");
    if (el) el.textContent = t.editBookingHotelLabel;
    el = document.getElementById("editBookingCheckInLabel");
    if (el) el.textContent = t.editBookingCheckInLabel;
    el = document.getElementById("editBookingCheckOutLabel");
    if (el) el.textContent = t.editBookingCheckOutLabel;
    el = document.getElementById("editBookingAmountLabel");
    if (el) el.textContent = t.editBookingAmountLabel;
    el = document.getElementById("editBookingPaymentLabel");
    if (el) el.textContent = t.editBookingPaymentLabel;
    el = document.getElementById("editBookingStatusLabel");
    if (el) el.textContent = t.editBookingStatusLabel;
    el = document.getElementById("editBookingStatusPendingOpt");
    if (el) el.textContent = t.pending;
    el = document.getElementById("editBookingStatusConfirmedOpt");
    if (el) el.textContent = t.confirmed;
    el = document.getElementById("editBookingStatusCompletedOpt");
    if (el) el.textContent = t.completed;
    el = document.getElementById("editBookingCancel");
    if (el) el.textContent = t.editBookingCancel;
    el = document.getElementById("editBookingSave");
    if (el) el.textContent = t.editBookingSave;

    // ---- نافذة تعديل مستخدم (Edit User) ----
    el = document.getElementById("editUserTitle");
    if (el) el.textContent = t.editUser;
    el = document.getElementById("editUserNameLabel");
    if (el) el.textContent = t.editUserNameLabel;
    el = document.getElementById("editUserEmailLabel");
    if (el) el.textContent = t.editUserEmailLabel;
    el = document.getElementById("editUserPhoneLabel");
    if (el) el.textContent = t.addUserPhoneLabel;
    el = document.getElementById("editUserRoleLabel");
    if (el) el.textContent = t.editUserRoleLabel;
    el = document.getElementById("editUserCancel");
    if (el) el.textContent = t.cancel;
    el = document.getElementById("editUserSave");
    if (el) el.textContent = t.save;

    // ---- نافذة إضافة مستخدم (Add User) ----
    el = document.getElementById("addUserTitle");
    if (el) el.textContent = t.addUser;
    el = document.getElementById("addUserNameLabel");
    if (el) el.textContent = t.editUserNameLabel;
    el = document.getElementById("addUserEmailLabel");
    if (el) el.textContent = t.editUserEmailLabel;
    el = document.getElementById("addUserPhoneLabel");
    if (el) el.textContent = t.addUserPhoneLabel;
    el = document.getElementById("addUserPasswordLabel");
    if (el) el.textContent = t.password;
    el = document.getElementById("addUserRoleLabel");
    if (el) el.textContent = t.editUserRoleLabel;
    el = document.getElementById("addUserCancel");
    if (el) el.textContent = t.cancel;
    el = document.getElementById("addUserSave");
    if (el) el.textContent = t.addUser;
    el = document.getElementById("addUserName");
    if (el) el.placeholder = t.addUserNamePlaceholder;
    el = document.getElementById("addUserEmail");
    if (el) el.placeholder = t.addUserEmailPlaceholder;
    el = document.getElementById("addUserPhone");
    if (el) el.placeholder = t.addUserPhonePlaceholder;
    el = document.getElementById("addUserPassword");
    if (el) el.placeholder = t.addUserPasswordPlaceholder;

    // ---- تفاصيل الفندق ----
    el = document.getElementById("hotelDetailsTitle");
    if (el) el.textContent = t.hotelDetails;
    el = document.getElementById("hotelDetailsCityLabel");
    if (el) el.textContent = t.city;
    el = document.getElementById("hotelDetailsLocationLabel");
    if (el) el.textContent = t.hotelDetailsLocationLabel;
    el = document.getElementById("hotelDetailsRatingLabel");
    if (el) el.textContent = t.rating;
    el = document.getElementById("hotelDetailsRoomsLabel");
    if (el) el.textContent = t.rooms;
    el = document.getElementById("hotelDetailsStatusLabel");
    if (el) el.textContent = t.status;
    el = document.getElementById("hotelDetailsServicesLabel");
    if (el) el.textContent = t.services;
    el = document.getElementById("hotelDetailsContactLabel");
    if (el) el.textContent = t.contact;
    el = document.getElementById("hotelDetailsReviewsTitle");
    if (el) el.textContent = t.reviewsRatings;

    // ---- نافذة التنبيه ----
    el = document.getElementById("customAlertTitleText");
    if (el) el.textContent = t.alertTitle;
    el = document.getElementById("customAlertOkText");
    if (el) el.textContent = t.alertOk;
  }

  // ----- 1.10 دالة تحديث المحتوى الحالي -----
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
      else if (page === "rooms" && typeof renderRoomsTable === "function")
        renderRoomsTable();
      else if (page === "bookings" && typeof renderBookingsTable === "function")
        renderBookingsTable();
      else if (page === "users" && typeof renderUsersTable === "function")
        renderUsersTable();
      else if (page === "reviews" && typeof showReviews === "function")
        showReviews();
      else if (page === "coupons" && typeof loadCouponsPage === "function")
        loadCouponsPage();
      else if (page === "services" && typeof loadServicesPage === "function")
        loadServicesPage();
    }
  }
  window.refreshCurrentContent = refreshCurrentContent;

  // ----- 1.11 دالة تبديل اللغة -----
  window.toggleLanguage = function () {
    var oldLang = window.currentLang;
    if (typeof window.syncHotelDescDraftsBeforeLangSwitch === "function") {
      window.syncHotelDescDraftsBeforeLangSwitch(oldLang);
    }
    if (window.currentLang === "en") {
      window.currentLang = "ar";
      localStorage.setItem("appLang", "ar");
      window.applyLanguage("ar");
    } else {
      window.currentLang = "en";
      localStorage.setItem("appLang", "en");
      window.applyLanguage("en");
    }
    if (typeof window.applyHotelDescDraftsAfterLangSwitch === "function") {
      window.applyHotelDescDraftsAfterLangSwitch(window.currentLang);
    }
    window.location.reload();
  };

  // ----- 1.12 تطبيق اللغة عند تحميل الصفحة -----
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      window.applyLanguage(window.currentLang);
    });
  } else {
    window.applyLanguage(window.currentLang);
  }
})();

// ============================================================
// القسم 2: نافذة التأكيد المخصصة (Custom Confirm)
// ============================================================

/**
 * دالة عرض نافذة تأكيد مخصصة
 * تستخدم بديلاً عن confirm() العادية
 * تعرض نافذة منبثقة مع رسالة وأزرار (نعم / لا)
 */
function showCustomConfirm(message, callback) {
  var t = window.LANG[window.currentLang];
  var modal = document.getElementById("customConfirmModal");

  // ---- إذا النافذة مش موجودة في HTML ----
  if (!modal) {
    // استخدام confirm العادية كحل احتياطي
    if (confirm(message)) {
      callback();
    }
    return;
  }

  // ---- جلب عناصر النافذة ----
  var messageEl = document.getElementById("customConfirmMessage");
  var confirmBtn = document.getElementById("customConfirmYes");
  var cancelBtn = document.getElementById("customConfirmNo");
  var closeBtn = document.getElementById("closeCustomConfirm");
  var titleEl = document.getElementById("customConfirmTitle");
  var yesText = document.getElementById("confirmYesText");
  var noText = document.getElementById("confirmNoText");

  // ---- ترجمة النصوص ----
  if (titleEl) {
    titleEl.textContent = t.confirmTitle || "تأكيد";
  }
  if (yesText) {
    yesText.textContent = t.confirmYes || "نعم";
  }
  if (noText) {
    noText.textContent = t.confirmNo || "لا";
  }

  // ---- وضع الرسالة ----
  if (messageEl) {
    messageEl.textContent = message;
  }

  // ---- إظهار النافذة ----
  modal.classList.add("show");

  // ---- أحداث الأزرار ----
  // زر "نعم" - تنفيذ الإجراء
  confirmBtn.onclick = function () {
    modal.classList.remove("show");
    callback();
  };

  // زر "لا" - إلغاء وإغلاق النافذة
  cancelBtn.onclick = function () {
    modal.classList.remove("show");
  };

  // زر الإغلاق (X)
  closeBtn.onclick = function () {
    modal.classList.remove("show");
  };

  // ---- إغلاق عند الضغط خارج النافذة ----
  window.onclick = function (e) {
    if (e.target === modal) {
      modal.classList.remove("show");
    }
  };
}

// ============================================================
// باقي الكود (DOMContentLoaded)
// ============================================================
document.addEventListener("DOMContentLoaded", function () {
  var token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "login.html";
    return;
  }
  if (localStorage.getItem("userRole") !== "admin") {
    window.location.href = "manager-dashboard.html";
    return;
  }

  window.loadCitiesFromApi();
  window.loadServicesFromApi();

  // ===== متغيرات المخططات =====
  var chartInstances = {};
  var dashboardData = null;

  // ===== زر الهمبرغر =====
  var toggleBtn = document.getElementById("sidebarToggle");
  var sidebar = document.getElementById("sidebar");
  if (toggleBtn && sidebar) {
    toggleBtn.addEventListener("click", function () {
      sidebar.classList.toggle("hide");
    });
  }

  // ===== أيقونة الجرس =====
  var bellIcon = document.getElementById("notificationBell");
  var notificationDropdown = document.getElementById("notificationDropdown");
  if (bellIcon && notificationDropdown) {
    bellIcon.addEventListener("click", function (e) {
      e.stopPropagation();
      notificationDropdown.classList.toggle("show");
    });
    document.addEventListener("click", function (e) {
      if (
        !bellIcon.contains(e.target) &&
        !notificationDropdown.contains(e.target)
      ) {
        notificationDropdown.classList.remove("show");
      }
    });
  }

  // ===== الوضع الليلي والنهاري =====
  var themeToggleBtn = document.getElementById("themeToggle");
  var themeModal = document.getElementById("themeModal");
  var closeThemeModal = document.getElementById("closeThemeModal");
  var themeOptions = document.querySelectorAll(".theme-option");
  var body = document.body;

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", function (e) {
      e.preventDefault();
      themeModal.classList.add("show");
    });
  }
  if (closeThemeModal) {
    closeThemeModal.addEventListener("click", function () {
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

  // ===== روابط القائمة الجانبية =====
  var sidebarLinks = document.querySelectorAll("#sidebar ul li a");
  var mainContent = document.getElementById("mainContent");

  function getTextColor() {
    return body.classList.contains("dark-mode") ? "#EEDEB4" : "#452805";
  }

  // ===== المخططات البيانية =====
  function renderCharts() {
    var t = window.LANG[window.currentLang];
    var monthLabels = [t.jan, t.feb, t.mar, t.apr, t.may, t.jun];
    var monthlyBookings = [0, 0, 0, 0, 0, 0];
    var monthlyRevenue = [0, 0, 0, 0, 0, 0];
    var cityCounts = {};
    var hotelBookingCounts = {};
    var roleCounts = { admin: 0, manager: 0, user: 0 };

    var dashboardCharts = dashboardData && dashboardData.charts;
    if (
      dashboardCharts &&
      Array.isArray(dashboardCharts.monthly_booking_growth)
    ) {
      monthLabels = dashboardCharts.monthly_booking_growth.map(function (item) {
        return item.month;
      });
      monthlyBookings = dashboardCharts.monthly_booking_growth.map(
        function (item) {
          return Number(item.count || 0);
        },
      );
    }
    if (dashboardCharts && Array.isArray(dashboardCharts.hotels_by_city)) {
      dashboardCharts.hotels_by_city.forEach(function (item) {
        cityCounts[item.city] = Number(item.count || 0);
      });
    }
    if (dashboardCharts && Array.isArray(dashboardCharts.user_distribution)) {
      dashboardCharts.user_distribution.forEach(function (item) {
        if (roleCounts[item.role] !== undefined) {
          roleCounts[item.role] = Number(item.count || 0);
        }
      });
    }

    if (!dashboardCharts || !Array.isArray(dashboardCharts.hotels_by_city))
      allHotels.forEach(function (hotel) {
        var city = hotel.city && (hotel.city.en || hotel.city.ar);
        if (city) cityCounts[city] = (cityCounts[city] || 0) + 1;
        hotelBookingCounts[hotel.id] = 0;
      });
    if (!dashboardCharts || !Array.isArray(dashboardCharts.user_distribution))
      allUsers.forEach(function (user) {
        var role = String(user.role || "user").toLowerCase();
        if (roleCounts[role] !== undefined) roleCounts[role]++;
        else roleCounts.user++;
      });
    allBookings.forEach(function (booking) {
      var dateValue =
        booking.created_at || booking.created || booking.check_in_date;
      var date = dateValue ? new Date(dateValue) : null;
      var month = date && !isNaN(date.getTime()) ? date.getMonth() : -1;
      var amount = Number(booking.final_price || booking.total_price || 0);
      if (month >= 0 && month < 6) {
        monthlyBookings[month]++;
        if (String(booking.status || "").toLowerCase() !== "cancelled") {
          monthlyRevenue[month] += amount;
        }
      }
      var hotelId = booking.hotel_id || (booking.hotel && booking.hotel.id);
      if (hotelId && hotelBookingCounts[hotelId] !== undefined) {
        hotelBookingCounts[hotelId]++;
      }
    });
    var cityEntries = Object.entries(cityCounts).sort(function (a, b) {
      return b[1] - a[1];
    });
    var topHotels = allHotels
      .slice()
      .sort(function (a, b) {
        return (
          (hotelBookingCounts[b.id] || 0) - (hotelBookingCounts[a.id] || 0)
        );
      })
      .slice(0, 5);
    var topHotelLabels = topHotels.map(function (hotel) {
      return (
        hotel.name &&
        (hotel.name[window.currentLang] || hotel.name.en || hotel.name.ar)
      );
    });
    var topHotelValues = topHotels.map(function (hotel) {
      return hotelBookingCounts[hotel.id] || 0;
    });
    if (dashboardCharts && Array.isArray(dashboardCharts.top_hotels)) {
      topHotelLabels = dashboardCharts.top_hotels.map(function (item) {
        return item.name;
      });
      topHotelValues = dashboardCharts.top_hotels.map(function (item) {
        return Number(item.bookings || 0);
      });
    }

    if (chartInstances.bookingsChart) {
      chartInstances.bookingsChart.destroy();
    }
    if (chartInstances.hotelsPieChart) {
      chartInstances.hotelsPieChart.destroy();
    }
    if (chartInstances.topHotelsChart) {
      chartInstances.topHotelsChart.destroy();
    }
    if (chartInstances.usersPieChart) {
      chartInstances.usersPieChart.destroy();
    }
    if (chartInstances.revenueChart) {
      chartInstances.revenueChart.destroy();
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
              label: t.totalBookings,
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

    var pieCtx = document.getElementById("hotelsPieChart")?.getContext("2d");
    if (pieCtx) {
      chartInstances.hotelsPieChart = new Chart(pieCtx, {
        type: "pie",
        data: {
          labels: cityEntries.map(function (entry) {
            return entry[0];
          }),
          datasets: [
            {
              data: cityEntries.map(function (entry) {
                return entry[1];
              }),
              backgroundColor: [
                "#D4AF37",
                "#99682E",
                "#583E1E",
                "#EEDEB4",
                "#633806",
              ],
            },
          ],
        },
        options: {
          responsive: true,
          plugins: {
            legend: { position: "bottom", labels: { color: getTextColor() } },
          },
        },
      });
    }

    var barCtx = document.getElementById("topHotelsChart")?.getContext("2d");
    if (barCtx) {
      chartInstances.topHotelsChart = new Chart(barCtx, {
        type: "bar",
        data: {
          labels: topHotelLabels,
          datasets: [
            {
              label: t.totalBookings,
              data: topHotelValues,
              backgroundColor: "#D4AF37",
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

    var usersPieCtx = document
      .getElementById("usersPieChart")
      ?.getContext("2d");
    if (usersPieCtx) {
      chartInstances.usersPieChart = new Chart(usersPieCtx, {
        type: "pie",
        data: {
          labels: [t.admin, t.manager, t.user],
          datasets: [
            {
              data: [roleCounts.admin, roleCounts.manager, roleCounts.user],
              backgroundColor: ["#D4AF37", "#99682E", "#583E1E"],
            },
          ],
        },
        options: {
          responsive: true,
          plugins: {
            legend: { position: "bottom", labels: { color: getTextColor() } },
          },
        },
      });
    }

    var revenueCtx = document.getElementById("revenueChart")?.getContext("2d");
    if (revenueCtx) {
      chartInstances.revenueChart = new Chart(revenueCtx, {
        type: "line",
        data: {
          labels: monthLabels,
          datasets: [
            {
              label: t.revenue,
              data: monthlyRevenue,
              borderColor: "#D4AF37",
              fill: true,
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

  // ===== عرض لوحة التحكم =====
  function showDashboard() {
    var t = window.LANG[window.currentLang];
    var totalRevenue = allBookings.reduce(function (sum, booking) {
      if (String(booking.status || "").toLowerCase() === "cancelled")
        return sum;
      return sum + Number(booking.final_price || booking.total_price || 0);
    }, 0);
    var stats = dashboardData || {};
    var bookingTotal = stats.bookings
      ? Number(stats.bookings.total || 0)
      : allBookings.length;
    var hotelTotal = stats.hotels
      ? Number(stats.hotels.total || 0)
      : allHotels.length;
    var userTotal = stats.users
      ? Number(stats.users.total || 0)
      : allUsers.length;
    var revenueTotal = stats.revenue
      ? Number(stats.revenue.total || 0)
      : totalRevenue;
    mainContent.innerHTML = `
            <div class="stats-grid">
                <div class="stat-card"><h3>${t.totalHotels}</h3><div class="number">${hotelTotal}</div><i class="fas fa-hotel icon"></i></div>
                <div class="stat-card"><h3>${t.totalBookings}</h3><div class="number">${bookingTotal}</div><i class="fas fa-calendar-check icon"></i></div>
                <div class="stat-card"><h3>${t.totalUsers}</h3><div class="number">${userTotal}</div><i class="fas fa-users icon"></i></div>
                <div class="stat-card"><h3>${t.revenue}</h3><div class="number">$${revenueTotal.toLocaleString()}</div><i class="fas fa-dollar-sign icon"></i></div>
            </div>
            <div class="charts-grid">
                <div class="chart-card"><div class="chart-header"><h3><i class="fas fa-chart-line"></i> ${t.monthlyGrowth}</h3><p>${t.jan} - ${t.jun} 2024</p></div><canvas id="bookingsChart"></canvas></div>
                <div class="chart-card"><div class="chart-header"><h3><i class="fas fa-chart-pie"></i> ${t.hotelsDistribution}</h3><p>${t.acrossSyria}</p></div><canvas id="hotelsPieChart"></canvas></div>
                <div class="chart-card"><div class="chart-header"><h3><i class="fas fa-chart-bar"></i> ${t.topHotels}</h3><p>${t.mostPopular}</p></div><canvas id="topHotelsChart"></canvas></div>
                <div class="chart-card"><div class="chart-header"><h3><i class="fas fa-chart-pie"></i> ${t.usersDistribution}</h3><p>${t.byRole}</p></div><canvas id="usersPieChart"></canvas></div>
                <div class="chart-card"><div class="chart-header"><h3><i class="fas fa-chart-line"></i> ${t.revenueGrowth}</h3><p>${t.jan} - ${t.jun} 2024</p></div><canvas id="revenueChart"></canvas></div>
            </div>
        `;
    setTimeout(function () {
      renderCharts();
    }, 100);
  }

  // ============================================================
  // بيانات الفنادق (مترجمة)
  // ============================================================
  var allHotels = [
    {
      id: 1,
      name: { ar: "فور سيزونز دمشق", en: "Four Seasons Damascus" },
      city: { ar: "دمشق", en: "Damascus" },
      rooms: 210,
      rating: 4.9,
      status: "active",
      description: {
        ar: "فندق فاخر في قلب دمشق القديمة مع إطلالات خلابة.",
        en: "Luxury hotel in the heart of old Damascus with stunning views.",
      },
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Four+Seasons",
      services: ["wifi", "gym", "spa", "restaurant", "pool", "parking", "247"],
      contacts: {
        facebook: "https://facebook.com/fourseasons",
        instagram: "https://instagram.com/fourseasons",
        phone: "+963123456789",
        email: "info@fourseasons.com",
      },
      location: "دمشق - حارة القبان",
      owner_id: 2,
      rooms: 100,
    },
    {
      id: 2,
      name: { ar: "شيراتون حلب", en: "Sheraton Aleppo" },
      city: { ar: "حلب", en: "Aleppo" },
      rooms: 78,
      rating: 4.7,
      status: "active",
      description: {
        ar: "فندق أنيق في مدينة حلب التاريخية.",
        en: "Elegant hotel in the historic city of Aleppo.",
      },
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Sheraton+Aleppo",
      services: ["wifi", "restaurant", "pool", "parking", "gym", "247"],
      contacts: {
        facebook: "https://facebook.com/sheraton",
        instagram: "https://instagram.com/sheraton",
        phone: "+963987654321",
        email: "info@sheraton.com",
      },
      location: "حلب - الجميلية",
    },
    {
      id: 3,
      name: { ar: "فندق شهبا", en: "Shahbaa Hotel" },
      city: { ar: "حلب", en: "Aleppo" },
      rooms: 55,
      rating: 4.2,
      status: "active",
      description: {
        ar: "فندق اقتصادي في حلب.",
        en: "Budget-friendly hotel in Aleppo.",
      },
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Shahbaa+Hotel",
      services: ["wifi", "parking", "cafe"],
      contacts: {},
    },
    {
      id: 4,
      name: { ar: "منتجع اللاذقية الشاطئي", en: "Latakia Beach Resort" },
      city: { ar: "اللاذقية", en: "Latakia" },
      rooms: 96,
      rating: 4.8,
      status: "active",
      description: {
        ar: "منتجع جميل على شاطئ اللاذقية.",
        en: "Beautiful beachfront resort in Latakia.",
      },
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Latakia+Beach",
      services: ["pool", "spa", "restaurant", "buffet", "247"],
      contacts: { instagram: "https://instagram.com/latakiabeach" },
    },
    {
      id: 5,
      name: { ar: "منتجع أفاميا", en: "Afamia Resort" },
      city: { ar: "حماة", en: "Hama" },
      rooms: 65,
      rating: 4.3,
      status: "inactive",
      description: {
        ar: "منتجع محاط بالطبيعة في ريف حماة.",
        en: "Resort surrounded by nature in Hama countryside.",
      },
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Afamia+Resort",
      services: ["pool", "wifi", "restaurant"],
      contacts: {},
    },
    {
      id: 6,
      name: { ar: "فندق إبلا شام", en: "Ebla Cham Hotel" },
      city: { ar: "إدلب", en: "Idlib" },
      rooms: 34,
      rating: 3.9,
      status: "active",
      description: {
        ar: "فندق في مدينة إدلب.",
        en: "Hotel in the city of Idlib.",
      },
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Ebla+Cham",
      services: ["wifi", "parking"],
      contacts: {},
    },
    {
      id: 7,
      name: { ar: "فندق حمص ستار", en: "Homs Star Hotel" },
      city: { ar: "حمص", en: "Homs" },
      rooms: 60,
      rating: 3.8,
      status: "inactive",
      description: {
        ar: "فندق في وسط حمص (مغلق حالياً).",
        en: "Hotel in central Homs (currently closed).",
      },
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Homs+Star",
      services: [],
      contacts: {},
    },
    {
      id: 8,
      name: { ar: "إطلالة طرطوس البحرية", en: "Tartous Sea View" },
      city: { ar: "طرطوس", en: "Tartous" },
      rooms: 29,
      rating: 4.1,
      status: "active",
      description: {
        ar: "فندق مع إطلالة بحرية في طرطوس.",
        en: "Hotel with sea view in Tartous.",
      },
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Tartous+Sea",
      services: ["wifi", "restaurant"],
      contacts: {},
    },
    {
      id: 9,
      name: { ar: "واحة دير الزور", en: "Deir Ezzor Oasis" },
      city: { ar: "دير الزور", en: "Deir Ezzor" },
      rooms: 18,
      rating: 3.5,
      status: "inactive",
      description: {
        ar: "فندق في مدينة دير الزور.",
        en: "Hotel in Deir Ezzor city.",
      },
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Deir+Ezzor",
      services: ["wifi"],
      contacts: {},
    },
    {
      id: 10,
      name: { ar: "وردة القامشلي", en: "Qamishli Rose" },
      city: { ar: "الحسكة", en: "Hasaka" },
      rooms: 23,
      rating: 3.7,
      status: "active",
      description: {
        ar: "فندق في مدينة القامشلي.",
        en: "Hotel in Qamishli city.",
      },
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Qamishli+Rose",
      services: [],
      contacts: {},
    },
    {
      id: 11,
      name: { ar: "فندق آثار تدمر", en: "Palmyra Ruins Hotel" },
      city: { ar: "تدمر", en: "Palmyra" },
      rooms: 31,
      rating: 4.0,
      status: "active",
      description: {
        ar: "فندق بالقرب من آثار تدمر القديمة.",
        en: "Hotel near the ancient ruins of Palmyra.",
      },
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Palmyra+Ruins",
      services: ["wifi", "parking"],
      contacts: {},
    },
    {
      id: 12,
      name: { ar: "كروم السويداء", en: "Sweida Vineyard" },
      city: { ar: "السويداء", en: "Sweida" },
      rooms: 19,
      rating: 4.2,
      status: "inactive",
      description: {
        ar: "فندق في مدينة السويداء محاط بكروم العنب.",
        en: "Hotel in Sweida city surrounded by vineyards.",
      },
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=Sweida+Vineyard",
      services: [],
      contacts: {},
    },
  ];

  async function loadHotelsFromApi(queryString) {
    try {
      var response = await window.apiRequest(
        "/hotels" + (queryString ? "?" + queryString : ""),
      );
      var hotels = Array.isArray(response)
        ? response
        : response && Array.isArray(response.data)
          ? response.data
          : response && response.data && Array.isArray(response.data.data)
            ? response.data.data
            : [];
      var normalizedHotels = hotels.map(normalizeAdminHotel);
      if (queryString) {
        hotelDisplayHotels = normalizedHotels;
      } else {
        allHotels = normalizedHotels;
        hotelDisplayHotels = null;
      }
      renderHotelsTable();
      return true;
    } catch (error) {
      console.warn("Hotels API unavailable, using local data:", error);
      return false;
    }
  }
  // يتم تحميل بيانات لوحة الأدمن كلها معاً في نهاية تهيئة الصفحة.

  // ===== بيانات المستخدمين =====
  // بيانات المستخدمين (status/فعال-غير فعال مش موجود بالموديل الحقيقي، لهيك ما بنخزنه)
  var allUsers = [
    {
      id: 1,
      name: { ar: "أحمد الحسين", en: "Ahmed Al Hussein" },
      email: "ahmed@nuzul.com",
      phone: "",
      role: "admin",
      joinDate: "2024-01-15",
    },
    {
      id: 2,
      name: { ar: "ألكسندر بيرس", en: "Alexander Pierce" },
      email: "alexander@example.com",
      phone: "",
      role: "manager",
      joinDate: "2024-02-10",
    },
    {
      id: 3,
      name: { ar: "سارة جونسون", en: "Sarah Johnson" },
      email: "sarah@example.com",
      phone: "",
      role: "user",
      joinDate: "2024-03-05",
    },
    {
      id: 4,
      name: { ar: "مايكل براون", en: "Michael Brown" },
      email: "michael@example.com",
      phone: "",
      role: "manager",
      joinDate: "2024-01-20",
    },
    {
      id: 5,
      name: { ar: "إميلي ديفيس", en: "Emily Davis" },
      email: "emily@example.com",
      phone: "",
      role: "user",
      joinDate: "2024-04-12",
    },
  ];

  // ---- المستخدمين المضافين/المعدّلين محلياً (Add/Edit User) بيتحفظوا هون ----
  // ملاحظة API: ما في endpoint حقيقي لإنشاء أو تعديل مستخدم (غير
  // تغيير الدور)، فهاد التخزين محلي بالكامل (localStorage) ومنفصل
  // عن أي اتصال حقيقي بالباك اند.
  var USERS_STORAGE_KEY = "nuzulLocalUsers";
  (function loadLocalUsers() {
    try {
      var raw = localStorage.getItem(USERS_STORAGE_KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        if (Array.isArray(saved) && saved.length) {
          allUsers = saved;
        }
      }
    } catch (e) {
      /* تجاهل أي خطأ بقراءة التخزين المحلي، منستخدم القيم الافتراضية */
    }
  })();
  function persistLocalUsers() {
    try {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(allUsers));
    } catch (e) {
      /* تجاهل أي خطأ بالتخزين */
    }
  }

  // ===== بيانات الحجوزات =====
  // ملاحظة API: حقول BookingResource الحقيقية —
  // guest_name (نص واحد، مش مترجم — أسماء أشخاص حقيقيين ما بتترجم)،
  // hotel: {ar,en} (مترجم لأنو اسم فندق)، rooms: [...] (array دايماً
  // ولو غرفة وحدة)، check_in_date/check_out_date (تاريخ بس)،
  // number_of_guests، status، total_price/discount_amount/final_price،
  // payment_method (cash/credit_card/wallet بس)، coupon_id.
  var allBookings = [
    {
      id: 1,
      guest_name: "John Smith",
      hotel: { ar: "فور سيزونز دمشق", en: "Four Seasons Damascus" },
      rooms: [
        { id: 1, room_number: "101", type: "single", price_per_night: 225 },
      ],
      check_in_date: "2024-06-15",
      check_out_date: "2024-06-20",
      number_of_guests: 2,
      total_price: 450,
      discount_amount: 45,
      final_price: 405,
      payment_method: "credit_card",
      coupon_id: "SAVE10",
      status: "confirmed",
      created_at: "2024-06-10",
    },
    {
      id: 2,
      guest_name: "Sarah Johnson",
      hotel: { ar: "شيراتون حلب", en: "Sheraton Aleppo" },
      rooms: [
        { id: 2, room_number: "202", type: "double", price_per_night: 280 },
      ],
      check_in_date: "2024-06-18",
      check_out_date: "2024-06-22",
      number_of_guests: 3,
      total_price: 280,
      discount_amount: 0,
      final_price: 280,
      payment_method: "wallet",
      coupon_id: null,
      status: "confirmed",
      created_at: "2024-06-12",
    },
    {
      id: 3,
      guest_name: "Michael Brown",
      hotel: { ar: "منتجع اللاذقية الشاطئي", en: "Latakia Beach Resort" },
      rooms: [
        { id: 3, room_number: "301", type: "suite", price_per_night: 356 },
      ],
      check_in_date: "2024-06-20",
      check_out_date: "2024-06-25",
      number_of_guests: 4,
      total_price: 890,
      discount_amount: 178,
      final_price: 712,
      payment_method: "wallet",
      coupon_id: "SAVE20",
      status: "cancelled",
      created_at: "2024-06-08",
    },
    {
      id: 4,
      guest_name: "Emily Davis",
      hotel: { ar: "فندق حمص ستار", en: "Homs Star Hotel" },
      rooms: [
        { id: 4, room_number: "104", type: "single", price_per_night: 60 },
      ],
      check_in_date: "2024-06-10",
      check_out_date: "2024-06-12",
      number_of_guests: 1,
      total_price: 120,
      discount_amount: 0,
      final_price: 120,
      payment_method: "cash",
      coupon_id: null,
      status: "cancelled",
      created_at: "2024-06-05",
    },
    {
      id: 5,
      guest_name: "David Wilson",
      hotel: { ar: "إطلالة طرطوس البحرية", en: "Tartous Sea View" },
      rooms: [
        { id: 5, room_number: "205", type: "double", price_per_night: 74 },
      ],
      check_in_date: "2024-07-01",
      check_out_date: "2024-07-07",
      number_of_guests: 2,
      total_price: 520,
      discount_amount: 156,
      final_price: 364,
      payment_method: "credit_card",
      coupon_id: "SAVE30",
      status: "completed",
      created_at: "2024-06-20",
    },
    {
      id: 6,
      guest_name: "Lisa Anderson",
      hotel: { ar: "فور سيزونز دمشق", en: "Four Seasons Damascus" },
      rooms: [
        { id: 6, room_number: "501", type: "deluxe", price_per_night: 300 },
      ],
      check_in_date: "2024-06-25",
      check_out_date: "2024-06-30",
      number_of_guests: 2,
      total_price: 300,
      discount_amount: 0,
      final_price: 300,
      payment_method: "wallet",
      coupon_id: null,
      status: "pending",
      created_at: "2024-06-22",
    },
  ];

  // ===== بيانات التقييمات =====
  // بيانات التقييمات (ما في status/reply — الباك اند ما عنده أي
  // مفهوم موافقة أو رد إداري على التقييمات)
  var allReviews = [
    {
      id: 1,
      guest: { ar: "جون سميث", en: "John Smith" },
      hotel: { ar: "فور سيزونز دمشق", en: "Four Seasons Damascus" },
      rating: 4.8,
      comment: {
        ar: "فندق رائع وطاقم عمل ممتاز! أنصح به بشدة.",
        en: "Great hotel, wonderful staff! Highly recommended.",
      },
      date: "2024-06-20",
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
    },
    {
      id: 3,
      guest: { ar: "مايكل براون", en: "Michael Brown" },
      hotel: { ar: "منتجع اللاذقية الشاطئي", en: "Latakia Beach Resort" },
      rating: 4.9,
      comment: { ar: "إطلالة البحر مذهلة!", en: "Amazing beach view!" },
      date: "2024-06-22",
    },
  ];

  // ============================================================
  // نافذة التنبيه المخصصة (Custom Alert)
  // ============================================================
  function showCustomAlert(message, titleKey, isSuccess) {
    var t = window.LANG[window.currentLang];
    var modal = document.getElementById("customAlertModal");
    var titleEl = document.getElementById("customAlertTitleText");
    var messageEl = document.getElementById("customAlertMessage");
    var okBtn = document.getElementById("customAlertOkText");

    titleEl.textContent = titleKey
      ? t[titleKey] || titleKey
      : t.alertTitle || "Alert";
    messageEl.textContent = message;
    okBtn.textContent = t.alertOk || "OK";

    var titleContainer = document.querySelector(
      "#customAlertModal .modal-header h3",
    );
    if (isSuccess === true) {
      titleContainer.style.color = "#27ae60";
    } else if (isSuccess === false) {
      titleContainer.style.color = "#e74c3c";
    } else {
      titleContainer.style.color = "";
    }

    modal.classList.add("show");

    document.getElementById("customAlertOkBtn").onclick = function () {
      modal.classList.remove("show");
    };
    document.getElementById("closeCustomAlert").onclick = function () {
      modal.classList.remove("show");
    };
    window.onclick = function (e) {
      if (e.target === modal) {
        modal.classList.remove("show");
      }
    };
  }

  // ============================================================
  // إضافة فندق جديد
  // ============================================================
  var addHotelModal = document.getElementById("addHotelModal");
  var closeAddHotelModal = document.getElementById("closeAddHotelModal");
  var cancelAddHotel = document.getElementById("cancelAddHotel");
  var saveAddHotel = document.getElementById("saveAddHotel");
  var addHotelImagesData = []; // array من data URLs (حتى 5 صور، أول وحدة = صورة الغلاف)
  var addHotelImageFiles = [];
  // مسودة الاسم والوصف بكل لغة — الحقل بالواجهة واحد بس لكل منهم،
  // وبيتبدّل محتواه تلقائياً وقت تبديل اللغة (شوف
  // syncHotelDescDraftsBeforeLangSwitch و applyHotelDescDraftsAfterLangSwitch تحت).
  var addHotelDescDraft = { ar: "", en: "" };
  var addHotelNameDraft = { ar: "", en: "" };
  function openAddHotelModal() {
    var lang = window.currentLang;

    addHotelNameDraft = { ar: "", en: "" };
    document.getElementById("hotelNameAr").value = "";
    document.getElementById("hotelNameEn").value = "";
    addHotelDescDraft = { ar: "", en: "" };
    document.getElementById("hotelDescriptionAr").value = "";
    document.getElementById("hotelDescriptionEn").value = "";
    document.getElementById("hotelRating").value = "4";
    var addImgFile = document.getElementById("hotelImageFile");
    if (addImgFile) addImgFile.value = "";
    addHotelImagesData = [];
    addHotelImageFiles = [];
    var addImgsPreview = document.getElementById("addHotelImagesPreview");
    if (addImgsPreview) addImgsPreview.innerHTML = "";

    // ✅ الموقع الجغرافي
    document.getElementById("hotelLocationAr").value = "";
    document.getElementById("hotelLocationEn").value = "";

    document
      .querySelectorAll('#addHotelModal input[type="checkbox"]')
      .forEach(function (cb) {
        cb.checked = false;
      });
    document.getElementById("contactFacebook").value = "";
    document.getElementById("contactInstagram").value = "";
    document.getElementById("contactPhone").value = "";
    document.getElementById("contactEmail").value = "";

    // ✅ تحديث المحافظات حسب اللغة
    var citySelect = document.getElementById("hotelCity");
    var cities = window.CITY_MAP;
    /*
      { ar: "دمشق", en: "Damascus" },
      { ar: "حلب", en: "Aleppo" },
      { ar: "اللاذقية", en: "Latakia" },
      { ar: "حماة", en: "Hama" },
      { ar: "حمص", en: "Homs" },
      { ar: "طرطوس", en: "Tartous" },
      { ar: "إدلب", en: "Idlib" },
      { ar: "دير الزور", en: "Deir Ezzor" },
      { ar: "الحسكة", en: "Hasaka" },
      { ar: "تدمر", en: "Palmyra" },
      { ar: "السويداء", en: "Sweida" },
    */

    citySelect.innerHTML = "";
    cities.forEach(function (city) {
      var option = document.createElement("option");
      option.value = city.ar;
      option.textContent = lang === "en" ? city.en : city.ar;
      citySelect.appendChild(option);
    });

    addHotelModal.classList.add("show");
  }

  // ---- معاينة رفع صور الفندق (إضافة) — حتى 5 صور، أول وحدة = صورة الغلاف ----
  var hotelImageFileInput = document.getElementById("hotelImageFile");
  if (hotelImageFileInput) {
    hotelImageFileInput.addEventListener("change", function (e) {
      var t = window.LANG[window.currentLang];
      var files = e.target.files;
      var previewContainer = document.getElementById("addHotelImagesPreview");
      if (previewContainer) previewContainer.innerHTML = "";
      addHotelImagesData = [];
      addHotelImageFiles = Array.prototype.slice.call(files, 0, 5);

      var maxFiles = Math.min(files.length, 5);
      for (var i = 0; i < maxFiles; i++) {
        (function (file) {
          var reader = new FileReader();
          reader.onload = function (ev) {
            addHotelImagesData.push(ev.target.result);
            if (previewContainer) {
              var img = document.createElement("img");
              img.src = ev.target.result;
              img.style.cssText =
                "width:70px;height:70px;object-fit:cover;border-radius:10px;border:2px solid var(--gold);";
              previewContainer.appendChild(img);
            }
          };
          reader.readAsDataURL(file);
        })(files[i]);
      }
      if (files.length > 5) {
        showCustomAlert(
          t.maxImagesError || "You can upload maximum 5 images",
          "errorTitle",
          false,
        );
      }
    });
  }

  function closeAddHotelModalFunc() {
    addHotelModal.classList.remove("show");
  }

  function addNewHotel() {
    var t = window.LANG[window.currentLang];
    // منخزّن آخر شي مكتوب باللغة الحالية بالمسودة الأول، حتى لو المستخدم
    // كتب الاسم بلغة وبعدين بدّل قبل ما يحفظ، ما يضيع الاسم يلي كتبه
    var nameAr = document.getElementById("hotelNameAr").value.trim();
    var nameEn = document.getElementById("hotelNameEn").value.trim();
    if (!nameAr || !nameEn) {
      showCustomAlert(t.enterHotelNameAr, "errorTitle", false);
      return;
    }

    var services = window.getSelectedServicePayload("#addHotelModal");
    var cityEntry = window.CITY_MAP.find(function (city) {
      return city.ar === document.getElementById("hotelCity").value;
    });
    var rating = parseInt(document.getElementById("hotelRating").value, 10);
    if (!cityEntry || !cityEntry.id) {
      showCustomAlert(
        t.selectCity || "Please select a valid city",
        "errorTitle",
        false,
      );
      return;
    }
    if (isNaN(rating) || rating < 1 || rating > 5) {
      showCustomAlert(
        t.enterValidRating || "Please select a valid rating",
        "errorTitle",
        false,
      );
      return;
    }

    var contacts = {
      facebook: normalizeOptionalUrl(
        document.getElementById("contactFacebook").value,
      ),
      instagram: normalizeOptionalUrl(
        document.getElementById("contactInstagram").value,
      ),
      phone: document.getElementById("contactPhone").value.trim() || null,
      email: document.getElementById("contactEmail").value.trim() || null,
    };
    if (contacts.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contacts.email)) {
      showCustomAlert(t.enterValidEmail, "errorTitle", false);
      return;
    }
    if (
      (contacts.facebook && !/^https?:\/\//i.test(contacts.facebook)) ||
      (contacts.instagram && !/^https?:\/\//i.test(contacts.instagram))
    ) {
      showCustomAlert(
        t.enterValidUrl || "Please enter valid social media URLs",
        "errorTitle",
        false,
      );
      return;
    }

    var newId = allHotels.length + 1;
    // منخزّن آخر شي مكتوب باللغة الحالية بالمسودة قبل ما نبني الوصف النهائي
    var descriptionAr = document
      .getElementById("hotelDescriptionAr")
      .value.trim();
    var descriptionEn = document
      .getElementById("hotelDescriptionEn")
      .value.trim();
    var newHotel = {
      id: newId,
      name: {
        ar: nameAr,
        en: nameEn,
      },
      city: {
        ar: document.getElementById("hotelCity").value,
        en: document.getElementById("hotelCity").value,
      },
      description: {
        ar: descriptionAr,
        en: descriptionEn,
      },
      location: {
        ar: document.getElementById("hotelLocationAr").value.trim(),
        en: document.getElementById("hotelLocationEn").value.trim(),
      },
      rooms: 0,
      rating: parseInt(document.getElementById("hotelRating").value),
      status: "active",
      image:
        "https://cdn.jsdelivr.net/gh/alohe/placeholders@main/600x400?text=" +
        encodeURIComponent(nameAr),
      images: [],
      services: services,
      contacts: contacts,
    };
    window
      .apiRequest("/hotels", {
        method: "POST",
        body: {
          name_ar: newHotel.name.ar,
          name_en: newHotel.name.en,
          description_ar: newHotel.description.ar || null,
          description_en: newHotel.description.en || null,
          city_id: cityEntry.id,
          address_ar: newHotel.location.ar || null,
          address_en: newHotel.location.en || null,
          phone: newHotel.contacts.phone,
          email: newHotel.contacts.email,
          facebook_url: newHotel.contacts.facebook,
          instagram_url: newHotel.contacts.instagram,
          star_rating: newHotel.rating,
        },
      })
      .then(function (response) {
        var created = response && response.data ? response.data : response;
        var createdHotel = created && created.hotel ? created.hotel : created;
        var createdId = createdHotel && createdHotel.id;
        if (!createdId) {
          throw new Error("The hotel was not returned by the API.");
        }
        var serviceRequest = services.length
          ? window.apiRequest("/hotels/" + createdId + "/services", {
              method: "POST",
              body: {
                service_ids: services
                  .map(function (service) {
                    return Number(service.id || service);
                  })
                  .filter(Number.isFinite),
              },
            })
          : Promise.resolve(null);
        var imageRequest = window.uploadHotelImages(
          createdId,
          addHotelImageFiles,
        );
        return Promise.allSettled([serviceRequest, imageRequest]).then(
          function () {
            allHotels.push(normalizeAdminHotel(createdHotel));
            if (typeof window.refreshDashboardData === "function") {
              return Promise.resolve(window.refreshDashboardData(true)).then(
                function () {
                  closeAddHotelModalFunc();
                  showCustomAlert(t.hotelAdded, "successTitle", true);
                  addNotification("notif_hotel_added", "hotel");
                },
              );
            }
            closeAddHotelModalFunc();
            showCustomAlert(t.hotelAdded, "successTitle", true);
            addNotification("notif_hotel_added", "hotel");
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
  }

  if (closeAddHotelModal)
    closeAddHotelModal.addEventListener("click", closeAddHotelModalFunc);
  if (cancelAddHotel)
    cancelAddHotel.addEventListener("click", closeAddHotelModalFunc);
  if (saveAddHotel)
    saveAddHotel.addEventListener("click", function (event) {
      event.preventDefault();
      addNewHotel();
    });
  window.addEventListener("click", function (e) {
    if (e.target === addHotelModal) closeAddHotelModalFunc();
  });

  // ============================================================
  // تعديل فندق
  // ============================================================
  var editHotelModal = document.getElementById("editHotelModal");
  var closeEditHotelModal = document.getElementById("closeEditHotelModal");
  var cancelEditHotel = document.getElementById("cancelEditHotel");
  var saveEditHotel = document.getElementById("saveEditHotel");
  var editHotelImagesData = []; // array من data URLs (حتى 5 صور)
  var editHotelImageFiles = [];
  var editHotelDescDraft = { ar: "", en: "" };
  var editHotelNameDraft = { ar: "", en: "" };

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

  // ---- تبديل محتوى حقول الاسم والوصف (إضافة/تعديل فندق) وقت تبديل اللغة ----
  // بما إنو toggleLanguage معرّفة برّا (بالـ IIFE العلوي)، لازم نعرّض
  // هالدالتين عن طريق window حتى تقدر تستدعيهن.
  window.syncHotelDescDraftsBeforeLangSwitch = function (oldLang) {
    var addDescField = document.getElementById("hotelDescriptionAr");
    var addDescEnField = document.getElementById("hotelDescriptionEn");
    if (addDescField) addHotelDescDraft.ar = addDescField.value;
    if (addDescEnField) addHotelDescDraft.en = addDescEnField.value;
    var editDescField = document.getElementById("editHotelDescriptionAr");
    var editDescEnField = document.getElementById("editHotelDescriptionEn");
    if (editDescField) editHotelDescDraft.ar = editDescField.value;
    if (editDescEnField) editHotelDescDraft.en = editDescEnField.value;

    var addNameField = document.getElementById("hotelNameAr");
    var addNameEnField = document.getElementById("hotelNameEn");
    if (addNameField) addHotelNameDraft.ar = addNameField.value;
    if (addNameEnField) addHotelNameDraft.en = addNameEnField.value;
    var editNameField = document.getElementById("editHotelNameAr");
    var editNameEnField = document.getElementById("editHotelNameEn");
    if (editNameField) editHotelNameDraft.ar = editNameField.value;
    if (editNameEnField) editHotelNameDraft.en = editNameEnField.value;
  };
  window.applyHotelDescDraftsAfterLangSwitch = function (newLang) {
    var addDescField = document.getElementById("hotelDescriptionAr");
    var addDescEnField = document.getElementById("hotelDescriptionEn");
    if (addDescField) addDescField.value = addHotelDescDraft.ar || "";
    if (addDescEnField) addDescEnField.value = addHotelDescDraft.en || "";
    var editDescField = document.getElementById("editHotelDescriptionAr");
    var editDescEnField = document.getElementById("editHotelDescriptionEn");
    if (editDescField) editDescField.value = editHotelDescDraft.ar || "";
    if (editDescEnField) editDescEnField.value = editHotelDescDraft.en || "";

    var addNameField = document.getElementById("hotelNameAr");
    var addNameEnField = document.getElementById("hotelNameEn");
    if (addNameField) addNameField.value = addHotelNameDraft.ar || "";
    if (addNameEnField) addNameEnField.value = addHotelNameDraft.en || "";
    var editNameField = document.getElementById("editHotelNameAr");
    var editNameEnField = document.getElementById("editHotelNameEn");
    if (editNameField) editNameField.value = editHotelNameDraft.ar || "";
    if (editNameEnField) editNameEnField.value = editHotelNameDraft.en || "";
  };

  window.openEditHotelModal = function (hotelId) {
    var lang = window.currentLang;
    var hotel = allHotels.find(function (h) {
      return h.id === hotelId;
    });
    if (!hotel) return;

    document.getElementById("editHotelId").value = hotel.id;
    // مسودة الاسم: منعبّيها من بيانات الفندق (الاتنين اللغات)، وبنعرض
    // بالحقل بس نص اللغة الحالية — التبديل بينهم صايرة بتبديل اللغة.
    editHotelNameDraft = {
      ar: hotel.name?.ar || "",
      en: hotel.name?.en || hotel.name?.ar || "",
    };
    document.getElementById("editHotelNameAr").value = editHotelNameDraft.ar;
    document.getElementById("editHotelNameEn").value = editHotelNameDraft.en;

    // ✅ تحديث المحافظات حسب اللغة
    var citySelect = document.getElementById("editHotelCity");
    var cities = window.CITY_MAP;
    /*
      { ar: "دمشق", en: "Damascus" },
      { ar: "حلب", en: "Aleppo" },
      { ar: "اللاذقية", en: "Latakia" },
      { ar: "حماة", en: "Hama" },
      { ar: "حمص", en: "Homs" },
      { ar: "طرطوس", en: "Tartous" },
      { ar: "إدلب", en: "Idlib" },
      { ar: "دير الزور", en: "Deir Ezzor" },
      { ar: "الحسكة", en: "Hasaka" },
      { ar: "تدمر", en: "Palmyra" },
      { ar: "السويداء", en: "Sweida" },
    */

    citySelect.innerHTML = "";
    cities.forEach(function (city) {
      var option = document.createElement("option");
      option.value = city.ar;
      option.textContent = lang === "en" ? city.en : city.ar;
      if (city.ar === hotel.city.ar) option.selected = true;
      citySelect.appendChild(option);
    });

    // مسودة الوصف: منعبّيها من بيانات الفندق (الاتنين اللغات)، وبنعرض
    // بالحقل بس نص اللغة الحالية — التبديل بينهم صايرة بتبديل اللغة.
    editHotelDescDraft = {
      ar: hotel.description?.ar || "",
      en: hotel.description?.en || "",
    };
    document.getElementById("editHotelDescriptionAr").value =
      editHotelDescDraft.ar || "";
    document.getElementById("editHotelDescriptionEn").value =
      editHotelDescDraft.en || editHotelDescDraft.ar || "";
    document.getElementById("editHotelLocationAr").value =
      hotel.location && typeof hotel.location === "object"
        ? hotel.location.ar || ""
        : hotel.location || "";
    document.getElementById("editHotelLocationEn").value =
      hotel.location && typeof hotel.location === "object"
        ? hotel.location.en || hotel.location.ar || ""
        : hotel.location || "";
    // القيمة بالخيارات 1-5 نجوم بس، فمنقرّب التقييم الحالي لأقرب رقم صحيح
    document.getElementById("editHotelRating").value =
      Math.round(hotel.rating) || 4;
    document.getElementById("editHotelStatus").value =
      hotel.status === "inactive" ? "inactive" : "active";

    editHotelImagesData =
      hotel.images && hotel.images.length
        ? hotel.images.slice()
        : hotel.image
          ? [hotel.image]
          : [];
    var editImgFile = document.getElementById("editHotelImageFile");
    if (editImgFile) editImgFile.value = "";
    editHotelImageFiles = [];
    var editImgsPreview = document.getElementById("editHotelImagesPreview");
    if (editImgsPreview) {
      editImgsPreview.innerHTML = "";
      var existingImageRecords =
        hotel.imageRecords ||
        editHotelImagesData.map(function (src) {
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
        img.style.cssText =
          "width:70px;height:70px;object-fit:cover;border-radius:10px;border:2px solid var(--gold);display:block;";
        wrapper.appendChild(img);
        if (image.id) {
          var deleteButton = document.createElement("button");
          deleteButton.type = "button";
          deleteButton.title = window.LANG[window.currentLang].deleteHotelImage;
          deleteButton.textContent = "×";
          deleteButton.style.cssText =
            "position:absolute;top:-8px;right:-8px;width:22px;height:22px;border:0;border-radius:50%;background:#e74c3c;color:#fff;cursor:pointer;font-weight:bold;line-height:20px;";
          deleteButton.addEventListener("click", function () {
            window.deleteHotelImageFromModal(hotel.id, image.id, deleteButton);
          });
          wrapper.appendChild(deleteButton);
        }
        editImgsPreview.appendChild(wrapper);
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

    editHotelModal.classList.add("show");
  };

  // ---- معاينة رفع صور الفندق (تعديل) — حتى 5 صور، بتستبدل الصور الحالية إذا رفع المدير صور جداد ----
  var editHotelImageFileInput = document.getElementById("editHotelImageFile");
  if (editHotelImageFileInput) {
    editHotelImageFileInput.addEventListener("change", function (e) {
      var t = window.LANG[window.currentLang];
      var files = e.target.files;
      var previewContainer = document.getElementById("editHotelImagesPreview");
      var currentImageCount = previewContainer
        ? previewContainer.children.length
        : editHotelImagesData.length;
      var availableSlots = Math.max(0, 5 - currentImageCount);
      var filesToAdd = Array.prototype.slice.call(files, 0, availableSlots);
      editHotelImageFiles = editHotelImageFiles.concat(filesToAdd);

      for (var i = 0; i < filesToAdd.length; i++) {
        (function (file) {
          var reader = new FileReader();
          reader.onload = function (ev) {
            editHotelImagesData.push(ev.target.result);
            if (previewContainer) {
              var img = document.createElement("img");
              img.src = ev.target.result;
              img.style.cssText =
                "width:70px;height:70px;object-fit:cover;border-radius:10px;border:2px solid var(--gold);";
              previewContainer.appendChild(img);
            }
          };
          reader.readAsDataURL(file);
        })(filesToAdd[i]);
      }
      if (files.length > availableSlots) {
        showCustomAlert(
          t.maxImagesError || "You can upload maximum 5 images",
          "errorTitle",
          false,
        );
      }
    });
  }

  function updateHotel() {
    var t = window.LANG[window.currentLang];
    var id = parseInt(document.getElementById("editHotelId").value);
    // منخزّن آخر شي مكتوب باللغة الحالية بالمسودة الأول، حتى لو المستخدم
    // كتب/عدّل الاسم بلغة وبعدين بدّل قبل ما يحفظ، ما يضيع الاسم
    var nameAr = document.getElementById("editHotelNameAr").value.trim();
    var nameEn = document.getElementById("editHotelNameEn").value.trim();
    if (!nameAr || !nameEn) {
      showCustomAlert(t.enterHotelNameAr, "errorTitle", false);
      return;
    }

    var services = window.getSelectedServicePayload("#editHotelModal");

    var contacts = {
      facebook: normalizeOptionalUrl(
        document.getElementById("editContactFacebook").value,
      ),
      instagram: normalizeOptionalUrl(
        document.getElementById("editContactInstagram").value,
      ),
      phone: document.getElementById("editContactPhone").value.trim(),
      email: document.getElementById("editContactEmail").value.trim(),
    };
    if (contacts.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contacts.email)) {
      showCustomAlert(t.enterValidEmail, "errorTitle", false);
      return;
    }

    var index = allHotels.findIndex(function (h) {
      return h.id === id;
    });
    if (index === -1) return;
    var originalStatus = allHotels[index].status === "active";

    var descriptionAr = document
      .getElementById("editHotelDescriptionAr")
      .value.trim();
    var descriptionEn = document
      .getElementById("editHotelDescriptionEn")
      .value.trim();
    var payload = {
      name_ar: nameAr,
      name_en: nameEn,
      address_ar:
        document.getElementById("editHotelLocationAr").value.trim() || null,
      address_en:
        document.getElementById("editHotelLocationEn").value.trim() || null,
      city_id:
        (
          window.CITY_MAP.find(function (city) {
            return city.ar === document.getElementById("editHotelCity").value;
          }) || {}
        ).id || null,
      description_ar: descriptionAr || null,
      description_en: descriptionEn || null,
      phone: contacts.phone || null,
      email: contacts.email || null,
      facebook_url: contacts.facebook || null,
      instagram_url: contacts.instagram || null,
      star_rating: parseInt(document.getElementById("editHotelRating").value),
    };

    window
      .apiRequest("/hotels/" + id, { method: "PUT", body: payload })
      .then(function (response) {
        var updated = response && response.data ? response.data : response;
        allHotels[index] = Object.assign(
          {},
          allHotels[index],
          normalizeAdminHotel(
            updated && updated.hotel ? updated.hotel : updated,
          ),
        );
        var serviceRequest = window.apiRequest("/hotels/" + id + "/services", {
          method: "POST",
          body: {
            service_ids: services
              .map(function (service) {
                return Number(service.id || service);
              })
              .filter(Number.isFinite),
          },
        });
        var newStatus =
          document.getElementById("editHotelStatus").value === "active";
        var statusRequest =
          originalStatus !== newStatus
            ? window.apiRequest("/hotels/" + id + "/status", {
                method: "PATCH",
                body: { is_active: newStatus },
              })
            : Promise.resolve(null);
        var imageRequest = window.uploadHotelImages(id, editHotelImageFiles);
        Promise.all([serviceRequest, statusRequest, imageRequest])
          .then(function () {
            allHotels[index].is_active = newStatus;
            allHotels[index].status = newStatus ? "active" : "inactive";
            renderHotelsTable();
            editHotelModal.classList.remove("show");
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
    closeEditHotelModal.addEventListener("click", function () {
      editHotelModal.classList.remove("show");
    });
  if (cancelEditHotel)
    cancelEditHotel.addEventListener("click", function () {
      editHotelModal.classList.remove("show");
    });
  if (saveEditHotel) saveEditHotel.addEventListener("click", updateHotel);
  window.addEventListener("click", function (e) {
    if (e.target === editHotelModal) editHotelModal.classList.remove("show");
  });

  // ============================================================
  // حذف فندق
  // ============================================================
  window.deleteHotel = function (hotelId) {
    var t = window.LANG[window.currentLang];
    if (confirm(t.confirmDelete || "هل أنت متأكد من حذف هذا الفندق؟")) {
      window
        .apiRequest("/hotels/" + hotelId, { method: "DELETE" })
        .then(function () {
          var index = allHotels.findIndex(function (h) {
            return h.id === hotelId;
          });
          if (index !== -1) allHotels.splice(index, 1);
          renderHotelsTable();
          showCustomAlert(t.hotelDeleted, "successTitle", true);
        })
        .catch(function (error) {
          showCustomAlert(
            error.message || t.errorOccurred || "Failed to delete hotel",
            "errorTitle",
            false,
          );
        });
    }
  };

  // ============================================================
  // تفعيل/تعطيل فندق (PATCH /api/hotels/{id}/status — Body: { is_active })
  // ============================================================
  window.toggleHotelStatus = function (hotelId) {
    var t = window.LANG[window.currentLang];
    var hotel = allHotels.find(function (h) {
      return h.id === hotelId;
    });
    if (!hotel) return;
    showCustomConfirm(t.confirmToggleHotelStatus, function () {
      var nextStatus = hotel.status !== "active";
      window
        .apiRequest("/hotels/" + hotelId + "/status", {
          method: "PATCH",
          body: { is_active: nextStatus },
        })
        .then(function (response) {
          var index = allHotels.findIndex(function (h) {
            return h.id === hotelId;
          });
          if (index !== -1) {
            allHotels[index].is_active = nextStatus;
            allHotels[index].status = nextStatus ? "active" : "inactive";
          }
          if (allHotels.length) renderHotelsTable();
          else loadHotelsFromApi();
          showCustomAlert(t.hotelStatusToggled, "successTitle", true);
        })
        .catch(function (error) {
          showCustomAlert(
            error.message || t.errorOccurred || "Failed to update hotel status",
            "errorTitle",
            false,
          );
        });
    });
  };

  // ============================================================
  // نقل ملكية فندق — أدمن بس (PATCH /api/hotels/{id}/transfer — Body: { user_id })
  // ============================================================
  var transferHotelModal = document.getElementById("transferHotelModal");
  var closeTransferHotelModal = document.getElementById(
    "closeTransferHotelModal",
  );
  var cancelTransferHotel = document.getElementById("cancelTransferHotel");
  var saveTransferHotel = document.getElementById("saveTransferHotel");

  window.transferHotelOwnership = function (hotelId, newOwnerId) {
    return window.apiRequest("/hotels/" + hotelId + "/transfer", {
      method: "PATCH",
      body: {
        user_id: newOwnerId,
      },
    });
  };

  window.openTransferHotelModal = function (hotelId) {
    var t = window.LANG[window.currentLang];
    var lang = window.currentLang;
    var hotel = allHotels.find(function (h) {
      return h.id === hotelId;
    });
    if (!hotel) return;

    document.getElementById("transferHotelId").value = hotel.id;

    var currentOwner = allUsers.find(function (u) {
      return u.id === hotel.owner_id;
    });
    var currentOwnerName = currentOwner
      ? lang === "en"
        ? currentOwner.name.en
        : currentOwner.name.ar
      : lang === "en"
        ? "Unassigned"
        : "غير محدد";
    document.getElementById("transferHotelCurrentOwner").textContent =
      t.transferHotelCurrentOwner + currentOwnerName;

    var select = document.getElementById("transferHotelNewOwner");
    select.innerHTML = "";
    var managers = allUsers.filter(function (u) {
      return u.role === "manager" && u.id !== hotel.owner_id;
    });
    if (managers.length === 0) {
      var opt = document.createElement("option");
      opt.value = "";
      opt.textContent = t.transferHotelNoManagers;
      select.appendChild(opt);
    } else {
      managers.forEach(function (m) {
        var opt = document.createElement("option");
        opt.value = m.id;
        opt.textContent = lang === "en" ? m.name.en : m.name.ar;
        select.appendChild(opt);
      });
    }

    transferHotelModal.classList.add("show");
  };

  function closeTransferHotelModalFunc() {
    transferHotelModal.classList.remove("show");
  }

  function saveTransferHotelFunc() {
    var t = window.LANG[window.currentLang];
    var hotelId = parseInt(document.getElementById("transferHotelId").value);
    var newOwnerId = parseInt(
      document.getElementById("transferHotelNewOwner").value,
    );

    if (!hotelId || !newOwnerId) {
      showCustomAlert(t.selectNewOwner, "errorTitle", false);
      return;
    }

    var hotel = allHotels.find(function (h) {
      return h.id === hotelId;
    });
    if (!hotel) return;

    var saveBtn = document.getElementById("saveTransferHotel");
    if (saveBtn) saveBtn.disabled = true;

    window
      .transferHotelOwnership(hotelId, newOwnerId)
      .then(function () {
        hotel.owner_id = newOwnerId;
        closeTransferHotelModalFunc();
        if (typeof window.renderHotelsTable === "function") {
          window.renderHotelsTable();
        }
        showCustomAlert(t.transferHotelSuccess, "successTitle", true);
      })
      .catch(function (error) {
        showCustomAlert(
          error.message || "Failed to transfer hotel ownership",
          "errorTitle",
          false,
        );
      })
      .finally(function () {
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
  // عرض جدول الفنادق
  // ============================================================
  var currentHotelPage = 1;
  var hotelItemsPerPage = 4;
  var hotelFilterCity = "all";
  var hotelFilterStatus = "all";
  var hotelSearchTerm = "";
  var hotelFilterRating = "all";
  var hotelFilterSort = "all";
  var hotelFiltersFromApi = false;
  var hotelDisplayHotels = null;

  function getHotelFilterQuery() {
    var params = new URLSearchParams();
    if (hotelSearchTerm.trim()) params.set("name", hotelSearchTerm.trim());
    if (hotelFilterCity !== "all") params.set("city_id", hotelFilterCity);
    if (hotelFilterRating !== "all")
      params.set("star_rating", hotelFilterRating);
    if (hotelFilterSort !== "all") params.set("sort", hotelFilterSort);
    return params.toString();
  }

  function reloadHotelsWithFilters(afterRender) {
    hotelFiltersFromApi = true;
    loadHotelsFromApi(getHotelFilterQuery()).then(function (loaded) {
      if (!loaded) {
        hotelFiltersFromApi = false;
        renderHotelsTable();
      }
      if (afterRender) afterRender();
    });
  }

  window.renderHotelsTable = function () {
    var t = window.LANG[window.currentLang];
    var lang = window.currentLang;

    var hotelSource =
      hotelFiltersFromApi && hotelDisplayHotels
        ? hotelDisplayHotels
        : allHotels;
    var filtered = hotelSource.filter(function (h) {
      // الفلاتر المدمجة: عند توفر API مندمجين بطلب واحد
      // (/hotels?name=..&city_id=..&star_rating=..&sort=..) ومنتخطى
      // الفحص المحلي. عند تعذر API منطبقن محلياً بنفس معايير الـ API:
      // city_id بالرقم (وقبلها كان يُقارن بالاسم فما كان يطابق أبداً)،
      // والـ rating بمطابقة تامة.
      var cityAr = String((h.city && h.city.ar) || "");
      var cityEn = String((h.city && h.city.en) || "");
      var matchCity =
        hotelFiltersFromApi ||
        hotelFilterCity === "all" ||
        String(h.city_id) === String(hotelFilterCity) ||
        cityAr === hotelFilterCity ||
        cityEn === hotelFilterCity;
      var matchStatus =
        hotelFilterStatus === "all" || h.status === hotelFilterStatus;
      var hotelName = lang === "en" ? h.name.en : h.name.ar;
      var searchLower = hotelSearchTerm.toLowerCase();
      var matchSearch =
        hotelFiltersFromApi ||
        hotelSearchTerm === "" ||
        String(hotelName || "")
          .toLowerCase()
          .indexOf(searchLower) !== -1 ||
        cityAr.indexOf(hotelSearchTerm) !== -1 ||
        cityEn.toLowerCase().indexOf(searchLower) !== -1;
      var matchRating =
        hotelFiltersFromApi ||
        hotelFilterRating === "all" ||
        Number(h.rating) === Number(hotelFilterRating);
      return matchCity && matchStatus && matchSearch && matchRating;
    });

    var totalPages = Math.ceil(filtered.length / hotelItemsPerPage) || 1;
    if (currentHotelPage > totalPages) currentHotelPage = totalPages;
    var start = (currentHotelPage - 1) * hotelItemsPerPage;
    var paginated = filtered.slice(start, start + hotelItemsPerPage);

    var serviceLabels = {
      wifi: " Internet",
      delivery: " Delivery",
      gym: "Gym",
      delivery: " Delivery to Hotel",
      nursery: " Nursery",
      spa: " Spa",
      cafe: " Cafe",
      restaurant: " Restaurant",
      buffet: " Buffet",
      wedding: " Wedding Hall",
      meeting: "🏛️ Meeting Room",
      parking: "Parking",
      pool: "Pool",
      247: " 24/7 Service",
    };

    var html = `
            <div class="table-container">
                <div class="table-header">
                    <h2><i class="fas fa-hotel"></i> ${t.menuHotels}</h2>
                    <button class="btn-add" id="openAddHotelBtn"><i class="fas fa-plus"></i> ${t.addHotel}</button>
                </div>
                <div class="filter-section">
                    <div class="search-box">
                        <i class="fas fa-search"></i>
                        <input type="text" id="searchInput" placeholder="${t.searchPlaceholder}" value="${hotelSearchTerm}">
                    </div>
                    <div class="filter-controls">
                        <select id="filterCity">
                            <option value="all" ${hotelFilterCity === "all" ? "selected" : ""}>${t.allCities}</option>
                            ${allHotels
                              .map(function (h) {
                                return {
                                  id: h.city_id,
                                  ar: h.city.ar,
                                  en: h.city.en,
                                };
                              })
                              .filter(function (c, i, self) {
                                return (
                                  self.findIndex(function (item) {
                                    return item.id === c.id;
                                  }) === i
                                );
                              })
                              .map(function (c) {
                                return (
                                  '<option value="' +
                                  c.id +
                                  '" ' +
                                  (String(hotelFilterCity) === String(c.id)
                                    ? "selected"
                                    : "") +
                                  ">" +
                                  (lang === "en" ? c.en : c.ar) +
                                  "</option>"
                                );
                              })
                              .join("")}
                        </select>
                        <select id="filterStatus">
                            <option value="all" ${hotelFilterStatus === "all" ? "selected" : ""}>${t.allStatus}</option>
                            <option value="active" ${hotelFilterStatus === "active" ? "selected" : ""}>${t.active}</option>
                            <option value="inactive" ${hotelFilterStatus === "inactive" ? "selected" : ""}>${t.inactive}</option>
                        </select>
                        <select id="filterRating">
                            <option value="all" ${hotelFilterRating === "all" ? "selected" : ""}>${t.allRatings}</option>
                            <option value="1" ${hotelFilterRating === "1" ? "selected" : ""}>⭐ 1</option>
                            <option value="2" ${hotelFilterRating === "2" ? "selected" : ""}>⭐ 2</option>
                            <option value="3" ${hotelFilterRating === "3" ? "selected" : ""}>⭐ 3</option>
                            <option value="4" ${hotelFilterRating === "4" ? "selected" : ""}>⭐ 4</option>
                            <option value="5" ${hotelFilterRating === "5" ? "selected" : ""}>⭐ 5</option>
                        </select>
                          <select id="filterSort">
                            <option value="all" ${hotelFilterSort === "all" ? "selected" : ""}>${lang === "en" ? "Default" : "الافتراضي"}</option>
                            <option value="popular" ${hotelFilterSort === "popular" ? "selected" : ""}>${t.mostPopular}</option>
                          </select>
                    </div>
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
        var isInactive = h.status === "inactive";
        var rowClass = isInactive ? "hotel-row-inactive" : "";

        var sClass = "",
          sText = "";
        if (h.status === "active") {
          sClass = "status-active";
          sText = t.active;
        } else {
          sClass = "status-inactive";
          sText = t.inactive;
        }

        var stars = "";
        var fullStars = Math.floor(h.rating);
        var hasHalfStar = h.rating - fullStars >= 0.5;
        for (var i = 1; i <= fullStars; i++)
          stars += '<i class="fas fa-star star-filled"></i>';
        if (hasHalfStar)
          stars += '<i class="fas fa-star-half-alt star-half"></i>';
        var emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);
        for (var j = 1; j <= emptyStars; j++)
          stars += '<i class="far fa-star star-empty"></i>';

        html += `
                    <tr class="${rowClass}">
                        <td>${h.id}</td>
                        <td class="image-cell"><img src="${h.image}" class="hotel-thumb" alt="${hotelName}" onerror="this.src='https://placehold.co/600x400/EEDEB4/583E1E?text=Image'"></td>
                        <td><strong>${hotelName}</strong></td>
                        <td>${cityName}</td>
                        <td class="rating-cell">${stars} <span>(${h.rating})</span></td>
                        <td><span class="status-badge ${sClass}">${sText}</span></td>
                        <td class="actions-cell">
                            <button type="button" class="btn-edit" onclick="window.openEditHotelModal(${h.id}); return false;"><i class="fas fa-edit"></i></button>
                            <button type="button" class="btn-delete" onclick="window.deleteHotel(${h.id}); return false;"><i class="fas fa-trash-alt"></i></button>
                            <button class="btn-info" onclick="window.openHotelDetailsModal(${h.id})" style="background:none; border:none; color:var(--gold); cursor:pointer; padding:4px 8px;"><i class="fas fa-eye"></i></button>
                            <button type="button" class="btn-info" onclick="window.toggleHotelStatus(${h.id}); return false;" title="${t.toggleHotelStatus}" style="background:none; border:none; color:${h.status === "active" ? "#27ae60" : "#999"}; cursor:pointer; padding:4px 8px;"><i class="fas fa-power-off"></i></button>
                            <button class="btn-info" onclick="window.openTransferHotelModal(${h.id})" title="${t.transferOwnership}" style="background:none; border:none; color:var(--gold); cursor:pointer; padding:4px 8px;"><i class="fas fa-exchange-alt"></i></button>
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

    var addBtn = document.getElementById("openAddHotelBtn");
    if (addBtn) {
      addBtn.addEventListener("click", function () {
        openAddHotelModal();
      });
    }

    document
      .getElementById("searchInput")
      ?.addEventListener("input", function (e) {
        hotelSearchTerm = e.target.value;
        currentHotelPage = 1;
        var cursorPosition = e.target.selectionStart;
        reloadHotelsWithFilters(function () {
          restoreInputFocus("searchInput", cursorPosition);
        });
      });
    document
      .getElementById("filterCity")
      ?.addEventListener("change", function (e) {
        hotelFilterCity = e.target.value;
        currentHotelPage = 1;
        reloadHotelsWithFilters();
      });
    document
      .getElementById("filterStatus")
      ?.addEventListener("change", function (e) {
        hotelFilterStatus = e.target.value;
        currentHotelPage = 1;
        renderHotelsTable();
      });
    document
      .getElementById("filterRating")
      ?.addEventListener("change", function (e) {
        hotelFilterRating = e.target.value;
        currentHotelPage = 1;
        reloadHotelsWithFilters();
      });
    document
      .getElementById("filterSort")
      ?.addEventListener("change", function (e) {
        hotelFilterSort = e.target.value;
        currentHotelPage = 1;
        reloadHotelsWithFilters();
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
  };

  // ============================================================
  // صفحة الفندق التفصيلية
  // ============================================================
  window.openHotelDetailsModal = function (hotelId) {
    var t = window.LANG[window.currentLang];
    var lang = window.currentLang;
    var hotel = allHotels.find(function (h) {
      return h.id === hotelId;
    });
    if (!hotel) {
      showCustomAlert(t.hotelNotFound, "errorTitle", false);
      return;
    }

    var hotelName = lang === "en" ? hotel.name.en : hotel.name.ar;
    var hotelDesc =
      lang === "en" ? hotel.description?.en : hotel.description?.ar;
    var cityName = lang === "en" ? hotel.city.en : hotel.city.ar;

    // ============================================================
    // 1. اسم الفندق
    // ============================================================
    document.getElementById("hotelDetailsName").textContent = hotelName;
    document.getElementById("hotelDetailsName").style.textAlign = "right";

    // ============================================================
    // 2. الصورة
    // ============================================================
    document.getElementById("hotelDetailsImage").src = hotel.image;
    document.getElementById("hotelDetailsImage").style.width = "100%";
    document.getElementById("hotelDetailsImage").style.borderRadius = "12px";
    document.getElementById("hotelDetailsImage").style.border =
      "2px solid var(--gold)";

    // ============================================================
    // 3. الوصف
    // ============================================================
    document.getElementById("hotelDetailsDescription").textContent =
      hotelDesc || (lang === "en" ? "No description" : "لا يوجد وصف");
    document.getElementById("hotelDetailsDescription").style.textAlign =
      "right";
    document.getElementById("hotelDetailsDescription").style.marginBottom =
      "12px";

    // ============================================================
    // 4. المدينة
    // ============================================================
    document.getElementById("hotelDetailsCity").textContent = cityName;
    document.getElementById("hotelDetailsCity").style.textAlign = "right";

    // ============================================================
    // 4ب. الموقع الجغرافي
    // ============================================================
    var noLocationText = lang === "en" ? "Not specified" : "غير محدد";
    var hotelLocation =
      hotel.location && typeof hotel.location === "object"
        ? hotel.location[lang] || hotel.location.ar || hotel.location.en
        : hotel.location;
    document.getElementById("hotelDetailsLocation").textContent =
      hotelLocation || noLocationText;
    document.getElementById("hotelDetailsLocation").style.textAlign = "right";

    // ============================================================
    // 5. عدد الغرف
    // ============================================================
    document.getElementById("hotelDetailsRooms").textContent = hotel.rooms;
    document.getElementById("hotelDetailsRooms").style.textAlign = "right";

    // ============================================================
    // 6. التقييم (النجوم)
    // ============================================================
    var stars = "";
    var fullStars = Math.floor(hotel.rating);
    var hasHalfStar = hotel.rating - fullStars >= 0.5;
    for (var i = 1; i <= fullStars; i++)
      stars += '<i class="fas fa-star star-filled"></i>';
    if (hasHalfStar) stars += '<i class="fas fa-star-half-alt star-half"></i>';
    var emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);
    for (var j = 1; j <= emptyStars; j++)
      stars += '<i class="far fa-star star-empty"></i>';
    document.getElementById("hotelDetailsRating").innerHTML =
      stars + ' <span style="font-weight:bold;">(' + hotel.rating + ")</span>";
    document.getElementById("hotelDetailsRating").style.textAlign = "right";

    // ============================================================
    // 7. حالة الفندق (مترجمة)
    // ============================================================
    var statusText = hotel.status === "active" ? t.active : t.inactive;
    var statusClass =
      hotel.status === "active" ? "status-active" : "status-inactive";
    document.getElementById("hotelDetailsStatus").innerHTML =
      '<span class="status-badge ' +
      statusClass +
      '" style="font-size:16px; padding:6px 18px;">' +
      statusText +
      "</span>";
    document.getElementById("hotelDetailsStatus").style.textAlign = "right";

    // ============================================================
    // 8. الخدمات (مترجمة حسب اللغة)
    // ============================================================
    var serviceLabels = {
      wifi: { ar: "إنترنت", en: "WiFi" },
      delivery: { ar: "توصيل طلبات", en: "Delivery" },
      gym: { ar: "نادي رياضي", en: "Gym" },
      airportTransfer: { ar: "توصيل إلى الفندق", en: "Airport Transfer" },
      nursery: { ar: "حضانة أطفال", en: "Nursery" },
      spa: { ar: "سبا", en: "Spa" },
      cafe: { ar: "كافيه", en: "Cafe" },
      restaurant: { ar: "مطعم", en: "Restaurant" },
      buffet: { ar: "بوفيه مفتوح", en: "Buffet" },
      wedding: { ar: "صالة أفراح", en: "Wedding Hall" },
      meeting: { ar: "قاعة اجتماعات", en: "Meeting Room" },
      parking: { ar: "باركينغ", en: "Parking" },
      pool: { ar: "مسبح", en: "Pool" },
      247: { ar: "خدمة 24 ساعة", en: "24/7 Service" },
    };

    var servicesHtml = "";
    if (hotel.services && hotel.services.length > 0) {
      var serviceItems = hotel.services.map(function (s) {
        var label = serviceLabels[s];
        var displayName = label ? (lang === "en" ? label.en : label.ar) : s;
        return (
          '<span style="background:var(--beige); padding:4px 14px; border-radius:20px; font-size:13px; margin:3px; display:inline-block; color:var(--dark);">' +
          displayName +
          "</span>"
        );
      });
      servicesHtml = serviceItems.join(" ");
    } else {
      servicesHtml =
        '<span style="color:#999; font-style:italic;">' +
        (lang === "en" ? "No services listed" : "لا توجد خدمات") +
        "</span>";
    }
    document.getElementById("hotelDetailsServices").innerHTML = servicesHtml;
    document.getElementById("hotelDetailsServices").style.textAlign = "right";

    // ============================================================
    // 9. روابط التواصل (فيسبوك، انستغرام، موبايل، ايميل)
    // ============================================================
    var contactsHtml = "";
    if (hotel.contacts) {
      if (hotel.contacts.facebook)
        contactsHtml +=
          '<a href="' +
          hotel.contacts.facebook +
          '" target="_blank" class="contact-link contact-facebook" style="background:rgba(24,119,242,0.12);"><i class="fab fa-facebook"></i> Facebook</a>';
      if (hotel.contacts.instagram)
        contactsHtml +=
          '<a href="' +
          hotel.contacts.instagram +
          '" target="_blank" class="contact-link contact-instagram" style="background:rgba(228,64,95,0.12);"><i class="fab fa-instagram"></i> Instagram</a>';
      if (hotel.contacts.phone)
        contactsHtml +=
          '<a href="tel:' +
          hotel.contacts.phone +
          '" class="contact-link contact-phone" style="background:rgba(52,73,94,0.1);"><i class="fas fa-phone"></i> ' +
          hotel.contacts.phone +
          "</a>";
      if (hotel.contacts.email)
        contactsHtml +=
          '<a href="mailto:' +
          hotel.contacts.email +
          '" class="contact-link contact-email" style="background:rgba(211,84,0,0.1);"><i class="fas fa-envelope"></i> ' +
          hotel.contacts.email +
          "</a>";
    }
    if (!contactsHtml)
      contactsHtml =
        '<span style="color:#999; font-style:italic;">' +
        (lang === "en" ? "No contact links available" : "لا توجد روابط تواصل") +
        "</span>";
    document.getElementById("hotelDetailsContacts").innerHTML = contactsHtml;
    document.getElementById("hotelDetailsContacts").style.textAlign = "right";

    // ============================================================
    // 10. التقييمات
    // ============================================================
    var hotelReviews = allReviews.filter(function (r) {
      return r.hotel.ar === hotel.name.ar || r.hotel.en === hotel.name.en;
    });
    var reviewsHtml = "";
    if (hotelReviews.length > 0) {
      hotelReviews.forEach(function (r) {
        var guestName = lang === "en" ? r.guest.en : r.guest.ar;
        var commentText = lang === "en" ? r.comment.en : r.comment.ar;
        var rStars = "";
        var rFull = Math.floor(r.rating);
        var rHalf = r.rating - rFull >= 0.5;
        for (var i = 1; i <= rFull; i++)
          rStars +=
            '<i class="fas fa-star star-filled" style="font-size:14px;"></i>';
        if (rHalf)
          rStars +=
            '<i class="fas fa-star-half-alt star-half" style="font-size:14px;"></i>';
        var rEmpty = 5 - rFull - (rHalf ? 1 : 0);
        for (var j = 1; j <= rEmpty; j++)
          rStars +=
            '<i class="far fa-star star-empty" style="font-size:14px;"></i>';

        reviewsHtml += `
                <div style="border-bottom:1px solid var(--border-soft); padding:12px 0; margin-bottom:4px; text-align:right;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap;">
                        <strong style="font-size:15px;">${guestName}</strong>
                        <span style="color:var(--gold);">${rStars} (${r.rating})</span>
                    </div>
                    <p style="font-size:14px; color:var(--text-soft); margin:6px 0; padding:4px 8px; background:var(--bg-soft); border-radius:8px; text-align:right;">${commentText}</p>
                    <span style="font-size:12px; color:#999;">${r.date}</span>
                </div>
            `;
      });
    } else {
      reviewsHtml =
        '<div style="text-align:center; padding:20px; color:#999; font-style:italic;">' +
        (lang === "en" ? "No reviews yet" : "لا توجد تقييمات") +
        "</div>";
    }
    document.getElementById("hotelDetailsReviews").innerHTML = reviewsHtml;
    document.getElementById("hotelDetailsReviews").style.textAlign = "right";

    // ============================================================
    // 11. إظهار النافذة
    // ============================================================
    document.getElementById("hotelDetailsModal").classList.add("show");
  };
  var closeHotelDetailsModal = document.getElementById(
    "closeHotelDetailsModal",
  );
  if (closeHotelDetailsModal) {
    closeHotelDetailsModal.addEventListener("click", function () {
      document.getElementById("hotelDetailsModal").classList.remove("show");
    });
  }
  window.addEventListener("click", function (e) {
    if (e.target === document.getElementById("hotelDetailsModal")) {
      document.getElementById("hotelDetailsModal").classList.remove("show");
    }
  });

  // ============================================================
  // بيانات الغرف (Rooms)
  // ============================================================
  var allRooms = [
    {
      id: 1,
      hotel_id: 1,
      room_number: "101",
      type: "single",
      price_per_night: 100,
      capacity: 2,
      status: "available",
      image: "https://placehold.co/600x400/EEDEB4/583E1E?text=Room+101",
    },
    {
      id: 2,
      hotel_id: 1,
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
  ];

  // ============================================================
  // عرض جدول الغرف
  // ============================================================
  var currentRoomPage = 1;
  var roomItemsPerPage = 5;
  var roomFilterHotel = "all";

  function renderRoomsTable() {
    var t = window.LANG[window.currentLang];
    var lang = window.currentLang;
    var filtered = allRooms.filter(function (room) {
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
      single: t.roomTypeSingle,
      double: t.roomTypeDouble,
      suite: t.roomTypeSuite,
      deluxe: t.roomTypeDeluxe,
    };
    var statusMap = {
      available: t.roomStatusAvailable,
      booked: t.roomStatusBooked,
      maintenance: t.roomStatusMaintenance,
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
                    <button class="btn-add-hotel" id="addRoomBtn"><i class="fas fa-plus"></i> <span>${t.addRoom}</span></button>
                </div>
                <div class="filter-section">
                      <div class="filter-controls">
                        <select id="roomFilterHotel">
                          <option value="all">${t.hotel}</option>
                          ${allHotels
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
                                <th>${t.hash}</th>
                                <th>${t.image}</th>
                                <th>${t.hotel}</th>
                                <th>${t.roomNumber}</th>
                                <th>${t.roomType}</th>
                                <th>${t.roomPrice}</th>
                                <th>${t.roomCapacity}</th>
                                <th>${t.roomStatus}</th>
                                <th>${t.actions}</th>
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
          return h.id === r.hotel_id;
        });
        var hotelName = hotel
          ? lang === "en"
            ? hotel.name.en
            : hotel.name.ar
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
                            <button class="btn-edit" onclick="window.openEditRoomModal(${r.id})"><i class="fas fa-edit"></i></button>
                            <button class="btn-delete" onclick="window.deleteRoom(${r.id})"><i class="fas fa-trash-alt"></i></button>
                        </td>
                    </tr>`;
      });
    }

    html += `
                        </tbody>
                    </table>
                </div>
                <div class="pagination-container">
                    <div class="pagination-info">${t.showing} ${filtered.length === 0 ? 0 : start + 1} - ${Math.min(start + roomItemsPerPage, filtered.length)} ${t.of} ${filtered.length}</div>
                    <div class="pagination-controls">
                        <button class="pagination-btn" id="prevRoomPage" ${currentRoomPage === 1 ? "disabled" : ""}><i class="fas fa-chevron-right"></i> ${t.previous}</button>
                        <span class="page-number">${t.page} ${currentRoomPage} ${t.of} ${totalPages}</span>
                        <button class="pagination-btn" id="nextRoomPage" ${currentRoomPage === totalPages ? "disabled" : ""}>${t.next} <i class="fas fa-chevron-left"></i></button>
                    </div>
                </div>
            </div>`;
    mainContent.innerHTML = html;

    document
      .getElementById("addRoomBtn")
      ?.addEventListener("click", function (e) {
        e.preventDefault();
        window.openAddRoomModal();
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
    populateRoomHotelDropdowns();
    renderRoomsTable();
  }

  // ---- تعبئة قوائم الفنادق المنسدلة بنافذتي إضافة/تعديل الغرفة ----
  function populateRoomHotelDropdown(dropdownId, selectedHotelId) {
    var dropdown = document.getElementById(dropdownId);
    if (!dropdown) return;
    var lang = window.currentLang || "en";
    dropdown.innerHTML = "";
    allHotels.forEach(function (h) {
      var option = document.createElement("option");
      option.value = h.id;
      option.textContent = lang === "en" ? h.name.en : h.name.ar;
      if (selectedHotelId && h.id === selectedHotelId) option.selected = true;
      dropdown.appendChild(option);
    });
  }
  function populateRoomHotelDropdowns() {
    populateRoomHotelDropdown("addRoomHotel");
    populateRoomHotelDropdown("editRoomHotel");
  }

  // ============================================================
  // إضافة غرفة جديدة
  // ============================================================
  var addRoomModal = document.getElementById("addRoomModal");
  var closeAddRoomModal = document.getElementById("closeAddRoomModal");
  var cancelAddRoom = document.getElementById("cancelAddRoom");
  var saveAddRoom = document.getElementById("saveAddRoom");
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
    populateRoomHotelDropdown("addRoomHotel");
    addRoomModal.classList.add("show");
  };

  function closeAddRoomModalFunc() {
    addRoomModal.classList.remove("show");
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

  if (saveAddRoom)
    saveAddRoom.addEventListener("click", function () {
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
        showCustomAlert(t.selectHotel, "errorTitle", false);
        return;
      }
      if (room_number === "") {
        showCustomAlert(t.enterRoomNumber, "errorTitle", false);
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
        showCustomAlert(t.duplicateRoomNumber, "errorTitle", false);
        return;
      }
      if (isNaN(price_per_night) || price_per_night < 0) {
        showCustomAlert(t.enterRoomPrice, "errorTitle", false);
        return;
      }
      if (isNaN(capacity) || capacity < 1 || capacity > 12) {
        showCustomAlert(t.enterRoomCapacity, "errorTitle", false);
        return;
      }

      var newRoom = {
        id: allRooms.length
          ? Math.max.apply(
              null,
              allRooms.map(function (r) {
                return r.id;
              }),
            ) + 1
          : 1,
        hotel_id: hotel_id,
        room_number: room_number,
        type: type,
        price_per_night: price_per_night,
        capacity: capacity,
        status: status,
        image:
          "https://placehold.co/600x400/EEDEB4/583E1E?text=Room+" +
          encodeURIComponent(room_number),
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
    if (roomImageFile) {
      var formData = new FormData();
      Object.keys(payload).forEach(function (key) {
        formData.append(key, payload[key]);
      });
      formData.append("image", roomImageFile);
      requestBody = formData;
    }
    window
      .apiRequest("/rooms", { method: "POST", body: requestBody })
      .then(function (response) {
        var created = response && response.data ? response.data : response;
        var createdRoom = created && created.room ? created.room : created;
        allRooms.push(normalizeAdminRoom(createdRoom));
        renderRoomsTable();
        closeAddRoomModalFunc();
        showCustomAlert(t.roomAdded, "successTitle", true);
      })
      .catch(function (error) {
        showCustomAlert(
          error.message || "Failed to add room",
          "errorTitle",
          false,
        );
      });
  }

  if (closeAddRoomModal)
    closeAddRoomModal.addEventListener("click", closeAddRoomModalFunc);
  if (cancelAddRoom)
    cancelAddRoom.addEventListener("click", closeAddRoomModalFunc);
  window.addEventListener("click", function (e) {
    if (e.target === addRoomModal) closeAddRoomModalFunc();
  });

  // ============================================================
  // تعديل غرفة
  // ============================================================
  var editRoomModal = document.getElementById("editRoomModal");
  var closeEditRoomModal = document.getElementById("closeEditRoomModal");
  var cancelEditRoom = document.getElementById("cancelEditRoom");
  var saveEditRoom = document.getElementById("saveEditRoom");
  var editRoomImageFile = null;

  window.openEditRoomModal = function (roomId) {
    var t = window.LANG[window.currentLang];
    var room = allRooms.find(function (r) {
      return r.id === roomId;
    });
    if (!room) {
      showCustomAlert(t.roomNotFound, "errorTitle", false);
      return;
    }

    document.getElementById("editRoomId").value = room.id;
    document.getElementById("editRoomNumber").value = room.room_number;
    document.getElementById("editRoomType").value = room.type;
    document.getElementById("editRoomPrice").value = room.price_per_night;
    document.getElementById("editRoomCapacity").value = room.capacity;
    document.getElementById("editRoomStatus").value = room.status;

    populateRoomHotelDropdown("editRoomHotel", room.hotel_id);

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

    editRoomModal.classList.add("show");
  };

  function closeEditRoomModalFunc() {
    editRoomModal.classList.remove("show");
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

  if (saveEditRoom)
    saveEditRoom.addEventListener("click", function () {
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
        showCustomAlert(t.selectHotel, "errorTitle", false);
        return;
      }
      if (room_number === "") {
        showCustomAlert(t.enterRoomNumber, "errorTitle", false);
        return;
      }
      if (isNaN(price_per_night) || price_per_night < 0) {
        showCustomAlert(t.enterRoomPrice, "errorTitle", false);
        return;
      }
      if (isNaN(capacity) || capacity < 1 || capacity > 12) {
        showCustomAlert(t.enterRoomCapacity, "errorTitle", false);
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
        var updated = response && response.data ? response.data : response;
        var updatedRoom = updated && updated.room ? updated.room : updated;
        allRooms[index] = Object.assign(
          {},
          allRooms[index],
          normalizeAdminRoom(updatedRoom),
        );
        renderRoomsTable();
        closeEditRoomModalFunc();
        showCustomAlert(t.roomUpdated, "successTitle", true);
      })
      .catch(function (error) {
        showCustomAlert(
          error.message || "Failed to update room",
          "errorTitle",
          false,
        );
      });
  }

  if (closeEditRoomModal)
    closeEditRoomModal.addEventListener("click", closeEditRoomModalFunc);
  if (cancelEditRoom)
    cancelEditRoom.addEventListener("click", closeEditRoomModalFunc);
  window.addEventListener("click", function (e) {
    if (e.target === editRoomModal) closeEditRoomModalFunc();
  });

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

  // ملاحظة API: "إضافة حجز" من الأدمن انحذفت بالكامل هون — ما في
  // POST /api/bookings مذكور للأدمن/المانجر بالدليل، الحجز بينعمل
  // من طرف الزبون بس. تركنا discountCodes object لأنو الحجوزات
  // التجريبية بالأسفل بتشير لأكواد خصم موجودة مسبقاً (coupon_id)،
  // بس ما عاد في نافذة لتطبيق كود جديد من هون.

  // ============================================================
  // جدول الحجوزات
  // ============================================================
  var currentBookingPage = 1;
  var bookingFilterStatus = "all";
  var bookingSearchTerm = "";

  function renderBookingsTable() {
    var t = window.LANG[window.currentLang];
    var lang = window.currentLang;
    var filtered = allBookings.filter(function (b) {
      var matchStatus =
        bookingFilterStatus === "all" || b.status === bookingFilterStatus;
      var hotelName = lang === "en" ? b.hotel.en : b.hotel.ar;
      var matchSearch =
        bookingSearchTerm === "" ||
        hotelName.toLowerCase().indexOf(bookingSearchTerm.toLowerCase()) !==
          -1 ||
        b.guest_name.toLowerCase().indexOf(bookingSearchTerm.toLowerCase()) !==
          -1;
      return matchStatus && matchSearch;
    });

    var totalPages = Math.ceil(filtered.length / 5) || 1;
    if (currentBookingPage > totalPages) currentBookingPage = totalPages;
    var paginated = filtered.slice(
      (currentBookingPage - 1) * 5,
      currentBookingPage * 5,
    );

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
                                <th>${t.roomInfo}</th>
                                <th>${t.checkIn}</th>
                                <th>${t.checkOut}</th>
                                <th>${t.numberOfGuests}</th>
                                <th>${t.final}</th>
                                <th>${t.paymentMethod}</th>
                                <th>${t.status}</th>
                                <th>${t.actions}</th>
                            </tr>
                        </thead>
                        <tbody>`;

    if (paginated.length === 0) {
      html +=
        '<tr><td colspan="11" style="text-align:center;padding:40px;"><i class="fas fa-search" style="font-size:48px;opacity:0.5"></i><p>' +
        t.noBookings +
        "</p></td></tr>";
    } else {
      paginated.forEach(function (b) {
        var hotelName = lang === "en" ? b.hotel.en : b.hotel.ar;
        var statusClassMap = {
          pending: "status-pending",
          confirmed: "status-active",
          completed: "status-active",
          cancelled: "status-inactive",
        };
        var statusTextMap = {
          pending: t.pending,
          confirmed: t.confirmed,
          completed: t.completed,
          cancelled: t.cancelled,
        };
        var sClass = statusClassMap[b.status] || "status-active";
        var sText = statusTextMap[b.status] || b.status;
        var isCancelled = b.status === "cancelled";
        var paymentDisplay =
          t["payment_" + b.payment_method] || b.payment_method;
        // ---- rooms هي array دايماً (ولو غرفة وحدة) — منعرض ملخّص عنها ----
        var roomsSummary =
          (b.rooms || [])
            .map(function (r) {
              return r.room_number;
            })
            .join(", ") || "-";

        html += `
                    <tr>
                        <td>${b.id}</td>
                        <td><strong>${b.guest_name}</strong></td>
                        <td>${hotelName}</td>
                        <td>${roomsSummary}</td>
                        <td>${b.check_in_date}</td>
                        <td>${b.check_out_date}</td>
                        <td>${b.number_of_guests}</td>
                        <td><strong>$${b.final_price}</strong></td>
                        <td>${paymentDisplay}</td>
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
                    <div class="pagination-info">${t.showing} ${filtered.length ? (currentBookingPage - 1) * 5 + 1 : 0} - ${Math.min(currentBookingPage * 5, filtered.length)} ${t.of} ${filtered.length}</div>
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
        bookingSearchTerm = e.target.value;
        currentBookingPage = 1;
        renderBookingsTable();
        restoreInputFocus("searchInput", e.target.selectionStart);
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

  function showBookings() {
    renderBookingsTable();
  }
  function showHotels() {
    renderHotelsTable();
  }

  // ============================================================
  // تعديل حجز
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
      booking.guest_name || "";
    document.getElementById("editBookingHotel").value =
      (lang === "en" ? booking.hotel.en : booking.hotel.ar) || "";
    document.getElementById("editBookingCheckIn").value = booking.check_in_date;
    document.getElementById("editBookingCheckOut").value =
      booking.check_out_date;
    document.getElementById("editBookingAmount").value =
      "$" + booking.final_price;
    document.getElementById("editBookingPayment").value =
      t["payment_" + booking.payment_method] || booking.payment_method;
    document.getElementById("editBookingStatus").value = booking.status;

    editBookingModal.classList.add("show");
  };

  function closeEditBookingModalFunc() {
    editBookingModal.classList.remove("show");
  }

  // ---- تحديث حالة الحجز فقط — مطابق لـ PATCH /api/bookings/{id} ----
  // تصحيح: كانت هاي بتعدّل allBookings محلياً بس بدون أي استدعاء API،
  // يعني التعديل بيروح عند إعادة تحميل الصفحة. صارت تنادي الـ API
  // فعلياً متل نفس الميزة بلوحة المدير.
  function updateBooking() {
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
        body: { status: newStatus },
      })
      .then(function () {
        allBookings[index].status = newStatus;
        renderBookingsTable();
        closeEditBookingModalFunc();
        showCustomAlert(t.bookingUpdated, "successTitle", true);
      })
      .catch(function (error) {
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
  if (saveEditBooking) saveEditBooking.addEventListener("click", updateBooking);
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

  // cancelBooking removed per UI policy — keep no-op to avoid runtime errors
  window.cancelBooking = function (bookingId) {
    return Promise.resolve(null);
  };

  // ============================================================
  // عرض جدول المستخدمين
  // ============================================================
  // ============================================================
  // عرض جدول المستخدمين
  // ملاحظة API: الباك اند بيرجع GET /api/users مباشرة تحت data
  // (بدون status/فعال-غير فعال — هاد الحقل مش موجود بالموديل إطلاقاً).
  // الإجراء المدعوم الوحيد على مستخدم هو تغيير الدور:
  // PATCH /api/users/{user}/role  Body: { "role": "admin"|"manager"|"user" }
  // ما في endpoint لإضافة مستخدم (التسجيل عام عبر /register فقط)
  // وما في endpoint لحذف مستخدم من طرف الأدمن (بس /profile DELETE يلي
  // بيحذف المستخدم حسابه هو بنفسه).
  // ============================================================
  var currentUserPage = 1;
  var userItemsPerPage = 5;
  var userFilterRole = "all";
  var userSearchTerm = "";

  // استخدم هوية المستخدم المسجل من التخزين المحلي (من استجابة /api/login).
  var currentAdminUserId =
    parseInt(localStorage.getItem("currentOwnerId")) || 1;

  function renderUsersTable() {
    var t = window.LANG[window.currentLang];
    var lang = window.currentLang;

    var filtered = allUsers.filter(function (u) {
      var matchRole = userFilterRole === "all" || u.role === userFilterRole;
      var userName = lang === "en" ? u.name.en : u.name.ar;
      var matchSearch =
        userSearchTerm === "" ||
        userName.toLowerCase().indexOf(userSearchTerm.toLowerCase()) !== -1 ||
        u.email.toLowerCase().indexOf(userSearchTerm.toLowerCase()) !== -1;
      return matchRole && matchSearch;
    });

    var totalPages = Math.ceil(filtered.length / userItemsPerPage) || 1;
    if (currentUserPage > totalPages) currentUserPage = totalPages;
    var start = (currentUserPage - 1) * userItemsPerPage;
    var paginated = filtered.slice(start, start + userItemsPerPage);

    var html = `
            <div class="table-container">
                <div class="table-header">
                    <h2><i class="fas fa-users"></i> ${t.usersManagement}</h2>
                </div>
                <div class="filter-section">
                    <div class="search-box">
                        <i class="fas fa-search"></i>
                        <input type="text" id="userSearchInput" placeholder="${t.searchByNameEmail}" value="${userSearchTerm}">
                    </div>
                    <div class="filter-controls">
                        <select id="userFilterRole">
                            <option value="all" ${userFilterRole === "all" ? "selected" : ""}>${t.allRoles}</option>
                            <option value="admin" ${userFilterRole === "admin" ? "selected" : ""}>${t.admin}</option>
                            <option value="manager" ${userFilterRole === "manager" ? "selected" : ""}>${t.manager}</option>
                            <option value="user" ${userFilterRole === "user" ? "selected" : ""}>${t.user}</option>
                        </select>
                    </div>
                </div>
                <div class="table-responsive">
                    <table class="hotels-table">
                        <thead>
                            <tr>
                                <th>${t.hash}</th>
                                <th>${t.name}</th>
                                <th>${t.email}</th>
                                <th>${t.addUserPhoneLabel || "Phone"}</th>
                                <th>${t.role}</th>
                                <th>${t.joinDate}</th>
                                <th>${t.actions}</th>
                            </tr>
                        </thead>
                        <tbody>`;

    if (paginated.length === 0) {
      html +=
        '<tr><td colspan="7" style="text-align:center;padding:40px;"><i class="fas fa-search" style="font-size:48px;opacity:0.5"></i><p>' +
        t.noUsers +
        "</p></td></tr>";
    } else {
      paginated.forEach(function (u) {
        var userName = lang === "en" ? u.name.en : u.name.ar;
        var roleClass =
          u.role === "admin"
            ? "role-admin"
            : u.role === "manager"
              ? "role-manager"
              : "role-user";
        var roleText =
          u.role === "admin"
            ? t.admin
            : u.role === "manager"
              ? t.manager
              : t.user;

        html += `
                    <tr>
                        <td>${u.id}</td>
                        <td><strong>${userName}</strong></td>
                        <td>${u.email}</td>
                        <td>${u.phone || "-"}</td>
                        <td><span class="role-badge ${roleClass}">${roleText}</span></td>
                        <td>${u.joinDate}</td>
                        <td class="actions-cell">
                            <button class="btn-edit" onclick="window.openEditUserModal(${u.id})" title="${t.editUser}"><i class="fas fa-user-edit"></i></button>
                        </td>
                    </tr>`;
      });
    }

    html += `
                        </tbody>
                    </table>
                </div>
                <div class="pagination-container">
                    <div class="pagination-info">${t.showing} ${filtered.length === 0 ? 0 : start + 1} - ${Math.min(start + userItemsPerPage, filtered.length)} ${t.of} ${filtered.length}</div>
                    <div class="pagination-controls">
                        <button class="pagination-btn" id="userPrevPage" ${currentUserPage === 1 ? "disabled" : ""}><i class="fas fa-chevron-right"></i> ${t.previous}</button>
                        <span class="page-number">${t.page} ${currentUserPage} ${t.of} ${totalPages}</span>
                        <button class="pagination-btn" id="userNextPage" ${currentUserPage === totalPages ? "disabled" : ""}>${t.next} <i class="fas fa-chevron-left"></i></button>
                    </div>
                </div>
            </div>`;
    mainContent.innerHTML = html;

    document
      .getElementById("userSearchInput")
      ?.addEventListener("input", function (e) {
        userSearchTerm = e.target.value;
        currentUserPage = 1;
        renderUsersTable();
        restoreInputFocus("userSearchInput", e.target.selectionStart);
      });
    document
      .getElementById("userFilterRole")
      ?.addEventListener("change", function (e) {
        userFilterRole = e.target.value;
        currentUserPage = 1;
        renderUsersTable();
      });
    document
      .getElementById("userPrevPage")
      ?.addEventListener("click", function () {
        if (currentUserPage > 1) {
          currentUserPage--;
          renderUsersTable();
        }
      });
    document
      .getElementById("userNextPage")
      ?.addEventListener("click", function () {
        if (currentUserPage < totalPages) {
          currentUserPage++;
          renderUsersTable();
        }
      });
  }

  function showUsers() {
    renderUsersTable();
  }

  // ============================================================
  // تغيير دور مستخدم (Change Role) — الإجراء الوحيد المدعوم فعلياً
  // ============================================================
  var editUserModal = document.getElementById("editUserModal");
  var closeEditUserModal = document.getElementById("closeEditUserModal");
  var cancelEditUser = document.getElementById("cancelEditUser");
  var saveEditUser = document.getElementById("saveEditUser");

  window.openEditUserModal = function (userId) {
    var lang = window.currentLang;
    var user = allUsers.find(function (u) {
      return u.id === userId;
    });
    if (!user) return;
    document.getElementById("editUserId").value = user.id;
    document.getElementById("editUserName").value =
      (lang === "en" ? user.name.en : user.name.ar) || "";
    document.getElementById("editUserEmail").value = user.email;
    document.getElementById("editUserPhone").value = user.phone || "";
    document.getElementById("editUserRole").value = user.role;
    var errEl = document.getElementById("editUserRoleError");
    if (errEl) {
      errEl.style.display = "none";
      errEl.textContent = "";
    }
    editUserModal.classList.add("show");
  };

  function closeEditUserModalFunc() {
    editUserModal.classList.remove("show");
  }

  // ---- محاكاة منطق الحماية الموجود فعلياً بالباك اند لتغيير الدور ----
  // بالتطبيق الحقيقي، هاي الأخطاء بترجع من استجابة
  // PATCH /api/users/{user}/role نفسها (Body: { role }) وبتنعرض كما هي.
  function validateRoleChange(user, newRole) {
    var t = window.LANG[window.currentLang];
    if (user.id === currentAdminUserId) {
      return t.cannotChangeOwnRole;
    }
    if (user.role === "admin" && newRole !== "admin") {
      var adminCount = allUsers.filter(function (u) {
        return u.role === "admin";
      }).length;
      if (adminCount <= 1) {
        return t.cannotDemoteLastAdmin;
      }
    }
    if (user.role === "manager" && newRole !== "manager") {
      var hasHotels = allHotels.some(function (h) {
        return h.owner_id === user.id;
      });
      if (hasHotels) {
        return t.cannotChangeManagerWithHotels;
      }
    }
    return null;
  }

  async function updateUser() {
    var t = window.LANG[window.currentLang];
    var id = parseInt(document.getElementById("editUserId").value);
    var newName = document.getElementById("editUserName").value.trim();
    var newEmail = document.getElementById("editUserEmail").value.trim();
    var newPhone = document.getElementById("editUserPhone").value.trim();
    var newRole = document.getElementById("editUserRole").value;
    var errEl = document.getElementById("editUserRoleError");
    if (errEl) {
      errEl.style.display = "none";
      errEl.textContent = "";
    }

    var index = allUsers.findIndex(function (u) {
      return u.id === id;
    });
    if (index === -1) return;

    if (!newName) {
      showCustomAlert(t.enterFullName, "errorTitle", false);
      return;
    }
    if (!newEmail || newEmail.indexOf("@") === -1) {
      showCustomAlert(t.enterValidEmail, "errorTitle", false);
      return;
    }

    // ---- تغيير الدور: التحقق المحلي + طلب API فعلي ----
    if (newRole !== allUsers[index].role) {
      var errorMsg = validateRoleChange(allUsers[index], newRole);
      if (errorMsg) {
        if (errEl) {
          errEl.textContent = errorMsg;
          errEl.style.display = "block";
        }
        return;
      }

      try {
        await window.apiRequest("/users/" + id + "/role", {
          method: "PATCH",
          body: { role: newRole },
        });
      } catch (error) {
        showCustomAlert(
          error.message || "Failed to update role",
          "errorTitle",
          false,
        );
        return;
      }
    }

    // ---- الاسم/الإيميل/الهاتف: تعديل محلي بس (ما في endpoint حقيقي إلهم) ----
    allUsers[index].name = { ar: newName, en: newName };
    allUsers[index].email = newEmail;
    allUsers[index].phone = newPhone;
    allUsers[index].role = newRole;

    persistLocalUsers();
    renderUsersTable();
    closeEditUserModalFunc();
    showCustomAlert(
      t.userUpdated + "\n" + t.editUserLocalNoticeText,
      "successTitle",
      true,
    );
  }

  if (closeEditUserModal)
    closeEditUserModal.addEventListener("click", closeEditUserModalFunc);
  if (cancelEditUser)
    cancelEditUser.addEventListener("click", closeEditUserModalFunc);
  if (saveEditUser) saveEditUser.addEventListener("click", updateUser);
  window.addEventListener("click", function (e) {
    if (e.target === editUserModal) closeEditUserModalFunc();
  });

  // ============================================================
  // إضافة مستخدم (محلي بالكامل — ما في endpoint حقيقي لإنشاء مستخدم من الأدمن)
  // ============================================================
  var addUserModal = document.getElementById("addUserModal");
  var closeAddUserModal = document.getElementById("closeAddUserModal");
  var cancelAddUser = document.getElementById("cancelAddUser");
  var saveAddUser = document.getElementById("saveAddUser");

  window.openAddUserModal = function () {
    document.getElementById("addUserName").value = "";
    document.getElementById("addUserEmail").value = "";
    document.getElementById("addUserPhone").value = "";
    document.getElementById("addUserPassword").value = "";
    document.getElementById("addUserRole").value = "user";
    addUserModal.classList.add("show");
  };

  function closeAddUserModalFunc() {
    addUserModal.classList.remove("show");
  }

  function addNewUser() {
    var t = window.LANG[window.currentLang];
    var name = document.getElementById("addUserName").value.trim();
    var email = document.getElementById("addUserEmail").value.trim();
    var phone = document.getElementById("addUserPhone").value.trim();
    var password = document.getElementById("addUserPassword").value;
    var role = document.getElementById("addUserRole").value;

    if (!name) {
      showCustomAlert(t.enterFullName, "errorTitle", false);
      return;
    }
    if (!email || email.indexOf("@") === -1) {
      showCustomAlert(t.enterValidEmail, "errorTitle", false);
      return;
    }
    if (!password || password.length < 6) {
      showCustomAlert(t.enterPasswordMin6, "errorTitle", false);
      return;
    }

    var nextId = allUsers.length
      ? Math.max.apply(
          null,
          allUsers.map(function (u) {
            return u.id;
          }),
        ) + 1
      : 1;
    var newUser = {
      id: nextId,
      name: { ar: name, en: name },
      email: email,
      phone: phone,
      role: role,
      joinDate: new Date().toISOString().split("T")[0],
    };

    allUsers.push(newUser);
    persistLocalUsers();
    renderUsersTable();
    closeAddUserModalFunc();
    showCustomAlert(
      t.userAdded + "\n" + t.addUserLocalNoticeText,
      "successTitle",
      true,
    );
  }

  if (closeAddUserModal)
    closeAddUserModal.addEventListener("click", closeAddUserModalFunc);
  if (cancelAddUser)
    cancelAddUser.addEventListener("click", closeAddUserModalFunc);
  if (saveAddUser) saveAddUser.addEventListener("click", addNewUser);
  window.addEventListener("click", function (e) {
    if (e.target === addUserModal) closeAddUserModalFunc();
  });

  // ============================================================
  // جدول التقييمات
  // ملاحظة API: GET /api/hotels/{id}/reviews تقييمات فندق معين (عامة).
  // ما في أي مفهوم "رد الأدمن" أو "حالة موافقة" بالباك اند — الريفيو
  // بينعرض مباشرة زي ما انكتب. الإجراء الوحيد المدعوم هو الحذف
  // (DELETE /api/reviews/{review}, صلاحية أدمن فقط).
  // ============================================================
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
                                <th>${t.actions}</th>
                            </tr>
                        </thead>
                        <tbody>`;

    if (allReviews.length === 0) {
      html +=
        '<tr><td colspan="7" style="text-align:center;padding:40px;"><i class="fas fa-search" style="font-size:48px;opacity:0.5"></i><p>' +
        t.noReviews +
        "</p></td></tr>";
    } else {
      allReviews.forEach(function (r) {
        var guestName = lang === "en" ? r.guest.en : r.guest.ar;
        var hotelName = lang === "en" ? r.hotel.en : r.hotel.ar;
        var commentText = lang === "en" ? r.comment.en : r.comment.ar;

        var stars = "";
        var full = Math.floor(r.rating);
        var half = r.rating - full >= 0.5;
        for (var i = 1; i <= full; i++)
          stars += '<i class="fas fa-star star-filled"></i>';
        if (half) stars += '<i class="fas fa-star-half-alt star-half"></i>';
        var empty = 5 - full - (half ? 1 : 0);
        for (var j = 1; j <= empty; j++)
          stars += '<i class="far fa-star star-empty"></i>';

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
                        <td class="actions-cell">
                          <!-- delete removed per request -->
                          <span style="opacity:0.6;">-</span>
                        </td>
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

  // ============================================================
  // حذف تقييم (DELETE /api/reviews/{review} — صلاحية أدمن فقط)
  // ============================================================
  // deleteReview disabled per request — keep no-op to avoid runtime errors
  window.deleteReview = function (reviewId) {
    return Promise.resolve(null);
  };

  // ============================================================
  // الإشعارات
  // ملاحظة API: ما في أي endpoint أو جدول إشعارات بالباك اند حالياً.
  // القائمة هون محلية بالكامل وبتتغذى فقط من أحداث حقيقية صايرة
  // بالداشبورد (إضافة فندق/غرفة، حجز جديد، إلغاء حجز، حذف تقييم...).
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
    contact: "fa-envelope",
    user: "fa-user-shield",
  };

  function addNotification(message, type) {
    var t = window.LANG[window.currentLang];

    var displayText = message;
    if (typeof message === "string" && message.startsWith("notif_")) {
      displayText = t[message] || message;
    }

    var typeMap = {
      hotel: t.newHotel,
      room: t.addRoom,
      booking: t.newBooking,
      cancel: t.cancelledBooking,
      review: t.newReview,
      user: t.changeRole,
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

  async function loadContactMessages() {
    try {
      var response = await window.apiRequest("/contact-us", { method: "GET" });
      var payload = response && response.data ? response.data : response;
      var messages =
        payload && Array.isArray(payload.data)
          ? payload.data
          : Array.isArray(payload)
            ? payload
            : [];

      messages
        .filter(function (message) {
          return !message.is_resolved;
        })
        .forEach(function (message) {
          var alreadyAdded = notifications.some(function (notification) {
            return notification.contactId === Number(message.id);
          });
          if (alreadyAdded) return;

          var t = window.LANG[window.currentLang];
          notifications.unshift({
            id: notifications.length
              ? Math.max.apply(
                  null,
                  notifications.map(function (notification) {
                    return notification.id;
                  }),
                ) + 1
              : 1,
            type: "contact",
            title: t.newMessage || "New message",
            desc: message.email + ": " + message.message,
            time: message.created_at || t.justNow || "Just now",
            read: false,
            contactId: Number(message.id),
          });
        });

      updateNotificationBadge();
    } catch (error) {
      console.warn("Contact messages API unavailable:", error);
    }
  }

  window.resolveContactMessage = async function (messageId, notificationId) {
    var t = window.LANG[window.currentLang];
    try {
      await window.apiRequest("/contact-us/" + messageId, {
        method: "PATCH",
        body: { is_resolved: true },
      });
      var notification = notifications.find(function (item) {
        return item.id === notificationId;
      });
      if (notification) notification.read = true;
      updateNotificationBadge();
      showCustomAlert(
        t.messageResolved || "Message resolved successfully",
        "successTitle",
        true,
      );
    } catch (error) {
      showCustomAlert(
        error.message || "Failed to resolve message",
        "errorTitle",
        false,
      );
    }
  };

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
        (n.contactId
          ? '<button type="button" class="contact-resolve-btn" onclick="event.stopPropagation(); window.resolveContactMessage(' +
            n.contactId +
            "," +
            n.id +
            ')">' +
            t.resolveMessage +
            "</button>"
          : "") +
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
  // الملف الشخصي
  // ============================================================
  var profileModal = document.getElementById("profileModal");
  var closeProfileModal = document.getElementById("closeProfileModal");
  var cancelProfile = document.getElementById("cancelProfile");
  var profileDeleteAccountBtn = document.getElementById(
    "profileDeleteAccountBtn",
  );

  function applyProfileData(user) {
    if (!user) return;

    var profileName = document.getElementById("profileName");
    var profileEmail = document.getElementById("profileEmail");
    var userName = document.getElementById("userName");
    var fullName = user.full_name || user.name || "";
    var email = user.email || "";

    if (profileName && fullName) profileName.value = fullName;
    if (profileEmail && email) profileEmail.value = email;
    if (userName && fullName) userName.textContent = fullName;
    if (fullName) localStorage.setItem("userName", fullName);
    if (email) localStorage.setItem("userEmail", email);
  }

  async function loadProfileFromApi() {
    var response = await window.apiRequest("/profile", { method: "GET" });
    var user = response && response.data && response.data.user;
    if (!user) throw new Error("Profile data was not found");
    applyProfileData(user);
    return user;
  }

  // ---- فتح النافذة: عرض البيانات المحلية ثم تحديثها من GET /api/profile ----
  async function openProfileModal() {
    var storedName = localStorage.getItem("userName") || "User";
    var storedEmail = localStorage.getItem("userEmail") || "user@example.com";
    document.getElementById("profileName").value = storedName;
    document.getElementById("profileEmail").value = storedEmail;
    document.getElementById("profileDeletePassword").value = "";
    profileModal.classList.add("show");

    try {
      await loadProfileFromApi();
    } catch (error) {
      console.warn("Profile API unavailable, using saved profile data:", error);
    }
  }
  window.openProfileModal = openProfileModal;

  document
    .getElementById("userDropdown")
    ?.addEventListener("click", openProfileModal);

  function closeProfileModalFunc() {
    profileModal.classList.remove("show");
  }

  if (closeProfileModal)
    closeProfileModal.addEventListener("click", closeProfileModalFunc);
  if (cancelProfile)
    cancelProfile.addEventListener("click", closeProfileModalFunc);
  window.addEventListener("click", function (e) {
    if (e.target === profileModal) closeProfileModalFunc();
  });

  // ---- حذف الحساب (DELETE /api/profile) — يتطلب تأكيد الباسورد ----
  if (profileDeleteAccountBtn)
    profileDeleteAccountBtn.addEventListener("click", async function () {
      var t = window.LANG[window.currentLang];
      var password = document.getElementById("profileDeletePassword").value;

      if (!password) {
        showCustomAlert(t.enterPasswordToDelete, "errorTitle", false);
        return;
      }

      showCustomConfirm(t.confirmDeleteAccount, async function () {
        try {
          await window.apiRequest("/profile", {
            method: "DELETE",
            body: { password: password },
          });
          closeProfileModalFunc();
          logout();
        } catch (error) {
          showCustomAlert(
            error.message || "Failed to delete account",
            "errorTitle",
            false,
          );
        }
      });
    });

  // ============================================================
  // الإعدادات
  // ============================================================
  // ملاحظة API مهمة — فيه فرق بين جزئين هون:
  //
  // 1) أكواد الخصم (Discount Codes): مربوطة مباشرة بـ API الكوبونات.
  //
  // 2) باقي الإعدادات (اسم المنصة والعملة): ما
  //    إلها أي endpoint بالباك اند لهلق، فبتضل محلية بالكامل
  //    (localStorage) لحد ما يصير فيها endpoint حقيقي.
  // ============================================================
  var SETTINGS_STORAGE_KEY = "nuzulLocalSettings";
  function getDefaultGeneralSettings() {
    return {
      platform_name: "Nuzul",
      currency: "USD",
    };
  }

  function loadGeneralSettings() {
    try {
      var raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return getDefaultGeneralSettings();
      var parsed = JSON.parse(raw);
      return {
        platform_name: parsed.platform_name || "Nuzul",
        currency: parsed.currency || "USD",
      };
    } catch (e) {
      return getDefaultGeneralSettings();
    }
  }

  function renderCouponRows(coupons) {
    var container = document.getElementById("discountCodesList");
    if (!container) return;
    container.innerHTML = "";
    coupons.forEach(function (c) {
      addCouponRow(c);
    });
  }

  function addCouponRow(coupon) {
    var container = document.getElementById("discountCodesList");
    if (!container) return;
    var c = coupon || {};
    var item = document.createElement("div");
    item.className = "discount-code-item";
    item.dataset.couponId = c.id || "";
    item.style.cssText =
      "display:flex; gap:8px; margin-bottom:8px; align-items:center; flex-wrap:wrap;";
    item.innerHTML = `
            <input type="text" class="form-control discount-code-name" placeholder="Code" style="flex:1; min-width:110px; text-align:right;" value="${c.code || ""}">
            <select class="form-control discount-code-type" style="width:110px;">
                <option value="percentage" ${c.discount_type === "fixed" ? "" : "selected"}>%</option>
                <option value="fixed" ${c.discount_type === "fixed" ? "selected" : ""}>Fixed</option>
            </select>
            <input type="number" min="0" class="form-control discount-code-value" placeholder="Value" style="width:90px; text-align:right;" value="${c.discount_value != null ? c.discount_value : c.discount_percent != null ? c.discount_percent : ""}">
            <input type="number" min="1" class="form-control discount-code-max-uses" placeholder="Max uses" style="width:90px; text-align:right;" value="${c.max_uses != null ? c.max_uses : ""}">
            <input type="date" class="form-control discount-code-expires" style="width:145px;" value="${c.expires_at ? String(c.expires_at).slice(0, 10) : ""}">
            <label style="white-space:nowrap;"><input type="checkbox" class="discount-code-active" ${c.is_active === false ? "" : "checked"}> Active</label>
            <button type="button" class="btn-remove-discount" style="background:#e74c3c; color:white; border:none; border-radius:40px; padding:6px 10px; cursor:pointer;">
                <i class="fas fa-times"></i>
            </button>
        `;
    item
      .querySelector(".btn-remove-discount")
      .addEventListener("click", async function () {
        var couponId = item.dataset.couponId;
        if (couponId) {
          try {
            await window.apiRequest(
              "/coupons/" + encodeURIComponent(couponId),
              {
                method: "DELETE",
              },
            );
          } catch (error) {
            showCustomAlert(
              error.message || "Failed to delete coupon",
              "errorTitle",
              false,
            );
            return;
          }
        }
        item.remove();
      });
    container.appendChild(item);
  }
  window.addDiscountCodeField = function () {
    addCouponRow({});
  };

  var settingsModal = document.getElementById("settingsModal");
  var closeSettingsModal = document.getElementById("closeSettingsModal");
  var cancelSettings = document.getElementById("cancelSettings");
  var saveSettings = document.getElementById("saveSettings");
  var addDiscountCodeBtn = document.getElementById("addDiscountCodeBtn");

  function openSettingsModal() {
    var settings = loadGeneralSettings();
    document.getElementById("settingsPlatformName").value =
      settings.platform_name;
    document.getElementById("settingsCurrency").value = settings.currency;
    settingsModal.classList.add("show");
  }

  function closeSettingsModalFunc() {
    settingsModal.classList.remove("show");
  }

  async function loadCouponsFromApi() {
    try {
      var response = await window.apiRequest("/coupons", { method: "GET" });
      var coupons =
        response && Array.isArray(response.data) ? response.data : [];
      renderCouponRows(coupons);
    } catch (error) {
      renderCouponRows([]);
      showCustomAlert(
        error.message || "Failed to load coupons",
        "errorTitle",
        false,
      );
    }
  }

  window.checkCoupon = async function (code) {
    var normalizedCode = String(code || "").trim();
    if (!normalizedCode) return null;
    var response = await window.apiRequest(
      "/coupons/check?code=" + encodeURIComponent(normalizedCode),
      { method: "GET" },
    );
    return response && response.data ? response.data : null;
  };

  window.getCoupon = function (couponId) {
    return window.apiRequest("/coupons/" + encodeURIComponent(couponId), {
      method: "GET",
    });
  };

  async function saveSettingsFunc() {
    var t = window.LANG[window.currentLang];

    var settings = {
      platform_name:
        document.getElementById("settingsPlatformName").value.trim() || "Nuzul",
      currency: document.getElementById("settingsCurrency").value,
    };
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));

    showCustomAlert(t.settingsSaved, "successTitle", true);
    closeSettingsModalFunc();
  }

  if (closeSettingsModal)
    closeSettingsModal.addEventListener("click", closeSettingsModalFunc);
  if (cancelSettings)
    cancelSettings.addEventListener("click", closeSettingsModalFunc);
  if (saveSettings) saveSettings.addEventListener("click", saveSettingsFunc);
  if (addDiscountCodeBtn)
    addDiscountCodeBtn.addEventListener("click", function () {
      window.addDiscountCodeField();
    });
  window.addEventListener("click", function (e) {
    if (e.target === settingsModal) closeSettingsModalFunc();
  });

  var couponModal = document.getElementById("couponModal");
  var couponItems = [];
  function couponList(response) {
    return response && Array.isArray(response.data)
      ? response.data
      : Array.isArray(response)
        ? response
        : [];
  }
  function renderCouponsPage(coupons) {
    couponItems = coupons || [];
    var t = window.LANG[window.currentLang];
    var html =
      '<div class="table-container"><div class="table-header"><h2><i class="fas fa-tags"></i> ' +
      (t.menuCoupons || "Coupons") +
      '</h2><button class="btn-add-hotel" id="addCouponPageBtn"><i class="fas fa-plus"></i> ' +
      (t.addCoupon || "Add Coupon") +
      '</button></div><div class="table-responsive"><table class="hotels-table"><thead><tr><th>' +
      t.code +
      "</th><th>" +
      t.couponType +
      "</th><th>" +
      t.couponValue +
      "</th><th>" +
      t.couponMaxUses +
      "</th><th>" +
      t.couponExpires +
      "</th><th>" +
      t.couponStatus +
      "</th><th>" +
      t.couponActions +
      "</th></tr></thead><tbody>";
    if (!couponItems.length) {
      html +=
        '<tr><td colspan="7" style="text-align:center;padding:40px;">' +
        (t.noCoupons || "No coupons found") +
        "</td></tr>";
    } else {
      couponItems.forEach(function (coupon) {
        html +=
          "<tr><td><strong>" +
          coupon.code +
          "</strong></td><td>" +
          coupon.discount_type +
          "</td><td>" +
          coupon.discount_value +
          "</td><td>" +
          (coupon.max_uses || "-") +
          "</td><td>" +
          (coupon.expires_at ? String(coupon.expires_at).slice(0, 10) : "-") +
          "</td><td>" +
          (coupon.is_active ? t.active || "Active" : t.inactive || "Inactive") +
          '</td><td class="actions-cell"><button class="btn-edit coupon-edit-btn" data-id="' +
          coupon.id +
          '"><i class="fas fa-edit"></i></button><button class="btn-delete coupon-delete-btn" data-id="' +
          coupon.id +
          '"><i class="fas fa-trash-alt"></i></button></td></tr>';
      });
    }
    html += "</tbody></table></div></div>";
    mainContent.innerHTML = html;
    document.getElementById("addCouponPageBtn").onclick = function () {
      openCouponModal();
    };
    document.querySelectorAll(".coupon-edit-btn").forEach(function (button) {
      button.onclick = function () {
        openCouponModal(
          couponItems.find(function (c) {
            return String(c.id) === button.dataset.id;
          }),
        );
      };
    });
    document.querySelectorAll(".coupon-delete-btn").forEach(function (button) {
      button.onclick = async function () {
        try {
          await window.apiRequest("/coupons/" + button.dataset.id, {
            method: "DELETE",
          });
          await loadCouponsPage();
        } catch (error) {
          showCustomAlert(
            error.message || "Failed to delete coupon",
            "errorTitle",
            false,
          );
        }
      };
    });
  }
  async function loadCouponsPage() {
    try {
      renderCouponsPage(
        couponList(await window.apiRequest("/coupons", { method: "GET" })),
      );
    } catch (error) {
      renderCouponsPage([]);
      showCustomAlert(
        error.message || "Failed to load coupons",
        "errorTitle",
        false,
      );
    }
  }
  function openCouponModal(coupon) {
    var c = coupon || {};
    document.getElementById("couponId").value = c.id || "";
    document.getElementById("couponCode").value = c.code || "";
    document.getElementById("couponType").value =
      c.discount_type || "percentage";
    document.getElementById("couponValue").value = c.discount_value || "";
    document.getElementById("couponMaxUses").value = c.max_uses || "";
    document.getElementById("couponExpiresAt").value = c.expires_at
      ? String(c.expires_at).slice(0, 10)
      : "";
    document.getElementById("couponActive").checked = c.is_active !== false;
    document.getElementById("couponModalTitle").textContent = c.id
      ? window.LANG[window.currentLang].editCoupon || "Edit Coupon"
      : window.LANG[window.currentLang].addCoupon || "Add Coupon";
    couponModal.classList.add("show");
  }
  function closeCouponModalFunc() {
    couponModal.classList.remove("show");
  }
  document.getElementById("closeCouponModal").onclick = closeCouponModalFunc;
  document.getElementById("cancelCoupon").onclick = closeCouponModalFunc;
  document.getElementById("saveCoupon").onclick = async function () {
    var code = document.getElementById("couponCode").value.trim();
    var type = document.getElementById("couponType").value;
    var value = Number(document.getElementById("couponValue").value);
    var maxUsesText = document.getElementById("couponMaxUses").value.trim();
    var expiresAt = document.getElementById("couponExpiresAt").value || null;
    if (
      !code ||
      !Number.isFinite(value) ||
      value < 1 ||
      (type === "percentage" && value > 100)
    ) {
      showCustomAlert("Enter valid coupon data", "errorTitle", false);
      return;
    }
    if (maxUsesText && Number(maxUsesText) < 1) {
      showCustomAlert("Max uses must be at least 1", "errorTitle", false);
      return;
    }
    if (expiresAt && expiresAt <= new Date().toISOString().slice(0, 10)) {
      showCustomAlert("Expiry date must be after today", "errorTitle", false);
      return;
    }
    var payload = {
      code: code,
      discount_type: type,
      discount_value: value,
      max_uses: maxUsesText ? Number(maxUsesText) : null,
      expires_at: expiresAt,
      is_active: document.getElementById("couponActive").checked,
    };
    var id = document.getElementById("couponId").value;
    try {
      await window.apiRequest(id ? "/coupons/" + id : "/coupons", {
        method: id ? "PUT" : "POST",
        body: payload,
      });
      closeCouponModalFunc();
      await loadCouponsPage();
      showCustomAlert("Coupon saved successfully", "successTitle", true);
    } catch (error) {
      showCustomAlert(
        error.message || "Failed to save coupon",
        "errorTitle",
        false,
      );
    }
  };

  // ============================================================
  // إدارة الخدمات المتاحة (Services) - صلاحية أدمن فقط
  // ============================================================
  var serviceModal = document.getElementById("serviceModal");
  var serviceItems = [];
  function serviceList(response) {
    return response && Array.isArray(response.data)
      ? response.data
      : Array.isArray(response)
        ? response
        : [];
  }
  function renderServicesPage(services) {
    serviceItems = services || [];
    var t = window.LANG[window.currentLang];
    var html =
      '<div class="table-container"><div class="table-header"><h2><i class="fas fa-concierge-bell"></i> ' +
      (t.menuServices || "Services") +
      '</h2><button class="btn-add-hotel" id="addServicePageBtn"><i class="fas fa-plus"></i> ' +
      (t.addService || "Add Service") +
      '</button></div><div class="table-responsive"><table class="hotels-table"><thead><tr><th>' +
      (t.serviceNameArLabel || "Service Name (Arabic)") +
      "</th><th>" +
      (t.serviceNameEnLabel || "Service Name (English)") +
      "</th><th>" +
      (t.couponActions || "Actions") +
      "</th></tr></thead><tbody>";
    if (!serviceItems.length) {
      html +=
        '<tr><td colspan="3" style="text-align:center;padding:40px;">' +
        (t.noServicesFound || "No services found") +
        "</td></tr>";
    } else {
      serviceItems.forEach(function (service) {
        var nameAr = service.name && service.name.ar ? service.name.ar : "";
        var nameEn = service.name && service.name.en ? service.name.en : "";
        html +=
          "<tr><td>" +
          nameAr +
          "</td><td>" +
          nameEn +
          '</td><td class="actions-cell"><button class="btn-edit service-edit-btn" data-id="' +
          service.id +
          '"><i class="fas fa-edit"></i></button><button class="btn-delete service-delete-btn" data-id="' +
          service.id +
          '"><i class="fas fa-trash-alt"></i></button></td></tr>';
      });
    }
    html += "</tbody></table></div></div>";
    mainContent.innerHTML = html;
    document.getElementById("addServicePageBtn").onclick = function () {
      openServiceModal();
    };
    document.querySelectorAll(".service-edit-btn").forEach(function (button) {
      button.onclick = function () {
        openServiceModal(
          serviceItems.find(function (s) {
            return String(s.id) === button.dataset.id;
          }),
        );
      };
    });
    document.querySelectorAll(".service-delete-btn").forEach(function (button) {
      button.onclick = async function () {
        var tt = window.LANG[window.currentLang];
        if (
          !confirm(
            tt.confirmDeleteService ||
              "Are you sure you want to delete this service?",
          )
        )
          return;
        try {
          await window.deleteService(button.dataset.id);
          await window.loadServicesFromApi();
          await loadServicesPage();
        } catch (error) {
          showCustomAlert(
            error.message || "Failed to delete service",
            "errorTitle",
            false,
          );
        }
      };
    });
  }
  async function loadServicesPage() {
    try {
      renderServicesPage(
        serviceList(await window.apiRequest("/services", { method: "GET" })),
      );
    } catch (error) {
      renderServicesPage([]);
      showCustomAlert(
        error.message || "Failed to load services",
        "errorTitle",
        false,
      );
    }
  }
  function openServiceModal(service) {
    var s = service || {};
    document.getElementById("serviceId").value = s.id || "";
    document.getElementById("serviceNameAr").value =
      (s.name && s.name.ar) || "";
    document.getElementById("serviceNameEn").value =
      (s.name && s.name.en) || "";
    document.getElementById("serviceModalTitle").textContent = s.id
      ? window.LANG[window.currentLang].editService || "Edit Service"
      : window.LANG[window.currentLang].addService || "Add Service";
    serviceModal.classList.add("show");
  }
  function closeServiceModalFunc() {
    serviceModal.classList.remove("show");
  }
  document.getElementById("closeServiceModal").onclick = closeServiceModalFunc;
  document.getElementById("cancelService").onclick = closeServiceModalFunc;
  document.getElementById("saveService").onclick = async function () {
    var t = window.LANG[window.currentLang];
    var nameAr = document.getElementById("serviceNameAr").value.trim();
    var nameEn = document.getElementById("serviceNameEn").value.trim();
    if (!nameAr || !nameEn) {
      showCustomAlert(
        t.serviceValidation ||
          "Please enter the service name in both languages",
        "errorTitle",
        false,
      );
      return;
    }
    var id = document.getElementById("serviceId").value;
    try {
      if (id) {
        await window.updateService(id, nameAr, nameEn);
      } else {
        await window.createService(nameAr, nameEn);
      }
      closeServiceModalFunc();
      await window.loadServicesFromApi();
      await loadServicesPage();
      showCustomAlert(
        t.serviceSaved || "Service saved successfully",
        "successTitle",
        true,
      );
    } catch (error) {
      showCustomAlert(
        error.message || "Failed to save service",
        "errorTitle",
        false,
      );
    }
  };
  window.addEventListener("click", function (e) {
    if (e.target === serviceModal) closeServiceModalFunc();
  });

  // ============================================================
  // تسجيل الخروج
  // ============================================================
  async function logout() {
    var t = window.LANG[window.currentLang];
    if (!confirm(t.confirmLogout || "هل أنت متأكد من تسجيل الخروج؟")) {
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
    localStorage.removeItem("userHotelId");
    localStorage.removeItem("userEmail");
    localStorage.removeItem("userName");
    window.location.href = "login.html";
  }

  // ============================================================
  // ربط الأحداث بالروابط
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
      else if (page === "rooms") showRooms();
      else if (page === "bookings") showBookings();
      else if (page === "users") showUsers();
      else if (page === "reviews") showReviews();
      else if (page === "coupons") loadCouponsPage();
      else if (page === "services") loadServicesPage();
      else if (page === "profile") openProfileModal();
      else if (page === "settings") openSettingsModal();
      else if (page === "logout") logout();
    });
  });

  // ============================================================
  // عرض Dashboard عند التحميل
  // ============================================================
  async function loadAdminDashboardData(preserveCurrentPage) {
    try {
      var dashboardResponse = await window.apiRequest("/dashboard", {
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

    var results = await Promise.allSettled([
      window.apiRequest("/hotels", { method: "GET" }),
      window.apiRequest("/bookings", { method: "GET" }),
      window.apiRequest("/users", { method: "GET" }),
      window.apiRequest("/rooms", { method: "GET" }),
    ]);
    function responseList(result) {
      var response = result;
      if (result && result.status) {
        if (result.status !== "fulfilled") return [];
        response = result.value;
      }
      return Array.isArray(response)
        ? response
        : response && Array.isArray(response.data)
          ? response.data
          : response && response.data && Array.isArray(response.data.reviews)
            ? response.data.reviews
            : [];
    }

    allHotels = responseList(results[0]).map(normalizeAdminHotel);
    allBookings = responseList(results[1]).map(normalizeAdminBooking);
    allUsers = responseList(results[2]).map(normalizeAdminUser);
    allRooms = responseList(results[3]).map(normalizeAdminRoom);
    try {
      allReviews = await loadAllAdminReviews();
    } catch (error) {
      console.warn("Reviews API unavailable, showing an empty list:", error);
      allReviews = [];
    }

    renderHotelsTable();
    renderBookingsTable();
    renderRoomsTable();
    renderUsersTable();
    if (!preserveCurrentPage) showDashboard();
  }

  window.refreshDashboardData = loadAdminDashboardData;

  allHotels = [];
  allBookings = [];
  allUsers = [];
  allRooms = [];
  allReviews = [];
  loadAdminDashboardData().catch(function (error) {
    console.error("Failed to load admin dashboard data:", error);
    showDashboard();
  });
  showDashboard();

  // ============================================================
  // تحديث الإشعارات عند التحميل
  // ============================================================
  updateNotificationBadge();
  loadContactMessages();
});
