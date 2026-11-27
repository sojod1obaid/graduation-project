export function isActiveHotel(hotel) {
  const status = String(hotel?.status ?? "").toLowerCase();

  if (
    status === "inactive" ||
    status === "disabled" ||
    status === "غير نشط" ||
    status === "0" ||
    hotel?.is_active === false ||
    hotel?.is_active === 0
  ) {
    return false;
  }

  return true;
}
