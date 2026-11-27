import "./App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./components/Login";
import Signup from "./components/Signup";
import Home from "./components/Home";
import AllHotels from "./components/AllHotels";
import ScrollToTop from "./components/ScrollToTop";
import HotelDetails from "./components/HotelDetails";
import BookNow from "./components/BookNow";
import MyBookings from "./components/Mybookings";
import Wallet from "./components/Wallet";
import HotelsPage from "./components/HotelsPage";
import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import SearchHotels from "./components/SearchHotels";
import Main from "./components/Main";
import GovernorateHotels from "./components/GovernorateHotels";
import Profile from "./components/Profile";

function App() {
  const { i18n } = useTranslation();

  useEffect(() => {
    document.body.className = i18n.language === "ar" ? "lang-ar" : "lang-en";
  }, [i18n.language]);

  useEffect(() => {
    document.documentElement.dir = i18n.language === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/main" element={<Main />} />
        <Route path="/تسجيل-الدخول" element={<Login />} />
        <Route path="/إنشاء-حساب" element={<Signup />} />
        <Route path="/جميع-الفنادق" element={<AllHotels />} />
        <Route path="/حجوزاتي" element={<MyBookings />} />
        <Route path="/المحفظة" element={<Wallet />} />
        <Route path="/hotel/:id" element={<HotelDetails />} />
        <Route path="/hotel/:id/book-now" element={<BookNow />} />
        <Route path="/hotel/:id/احجز الآن" element={<BookNow />} />
        <Route path="/search-hotels" element={<SearchHotels />} />
        <Route path="/all-hotels" element={<AllHotels />} />
        <Route path="/hotels" element={<HotelsPage />} />
        <Route path="/hotels/governorate/:id" element={<GovernorateHotels />} />
        <Route path="/profile" element={<Profile />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
