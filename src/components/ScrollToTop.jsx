import { useEffect } from "react";
import { useLocation } from "react-router-dom";

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    // استعادة مكان السكرول الخاص بهذه الصفحة إن وجد
    const savedPosition = sessionStorage.getItem(`scroll_${pathname}`);
    if (savedPosition) {
      window.scrollTo(0, parseInt(savedPosition, 10));
    } else {
      window.scrollTo(0, 0); // البداية إذا كانت صفحة جديدة تماماً
    }

    // حفظ السكرول عند مغادرة الصفحة
    return () => {
      sessionStorage.setItem(`scroll_${pathname}`, window.scrollY);
    };
  }, [pathname]);

  return null; // هذا المكون لا يظهر شيئاً في الواجهة
}

export default ScrollToTop;
