import { useState, useEffect } from "react";
import HotelCard from "./HotelCard";
import api from "../api.js";
import "../assets/styles/HotelsPage.css";
import { isActiveHotel } from "../utils/hotelVisibility.js";

function HotelsPage() {
  const [allHotels, setAllHotels] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const fetchAll = async () => {
      const response = await api.get("/hotels");
      const fetchedHotels = response.data.data || [];
      setAllHotels(fetchedHotels.filter(isActiveHotel));
    };
    fetchAll();
  }, []);

  // الفلترة تتم فقط إذا كتب المستخدم شيئاً في حقل البحث
  const filteredHotels = allHotels.filter((hotel) => {
    if (!searchQuery.trim()) return true; // عرض الكل إذا كان حقل البحث فارغاً
    const q = searchQuery.toLowerCase();
    return (
      hotel.name?.ar?.toLowerCase().includes(q) ||
      hotel.description?.ar?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="hotels-page-container">
      <input
        placeholder="ابحث عن أي فندق..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />

      <div className="features-grid">
        {filteredHotels.map((hotel) => (
          <HotelCard key={hotel.id} {...hotel} />
        ))}
      </div>
    </div>
  );
}

export default HotelsPage;
