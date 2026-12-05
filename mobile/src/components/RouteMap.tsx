import { useRef } from "react";
import MapView, { Polyline } from "react-native-maps";
import { useTranslation } from "react-i18next";
import { radius, useTheme } from "@/theme";

/** Passets rutt på en karta (Apple Kartor på iPhone). Kartan går att zooma men inte råka scrolla. */
export function RouteMap({ route }: { route: [number, number][] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const ref = useRef<MapView>(null);
  const coords = route.map(([lat, lng]) => ({ latitude: lat, longitude: lng }));
  return (
    <MapView
      ref={ref}
      style={{ height: 240, borderRadius: radius.card - 6, overflow: "hidden" }}
      scrollEnabled={false}
      pitchEnabled={false}
      rotateEnabled={false}
      toolbarEnabled={false}
      showsPointsOfInterests={false}
      onMapReady={() => ref.current?.fitToCoordinates(coords, { edgePadding: { top: 24, right: 24, bottom: 24, left: 24 }, animated: false })}
      accessibilityLabel={t("run.detail.map")}
    >
      <Polyline coordinates={coords} strokeColor={colors.run} strokeWidth={4} lineCap="round" lineJoin="round" />
    </MapView>
  );
}
