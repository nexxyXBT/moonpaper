import { useEffect, useState } from "react";

export type DeviceType = "mobile" | "pc";

const TOUCH_QUERY = "(hover: none) and (pointer: coarse)";

function detectDeviceType(): DeviceType {
  if (typeof window === "undefined" || !window.matchMedia) return "pc";
  return window.matchMedia(TOUCH_QUERY).matches ? "mobile" : "pc";
}

export function useDeviceType(): DeviceType {
  const [deviceType, setDeviceType] = useState<DeviceType>(detectDeviceType);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia(TOUCH_QUERY);
    const update = () => setDeviceType(mq.matches ? "mobile" : "pc");
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return deviceType;
}
