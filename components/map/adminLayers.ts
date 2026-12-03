import * as L from "leaflet";
import { UB_DISTRICTS } from "../../lib/geo/ub-districts";

// Засаг захиргааны давхарга: нийслэлийн дүүргүүдийн нутаг (pin-гүй) ба ойроос харагдах нэр.

/** Үүнээс ойр томруулахад дүүргийн нэр харагдана (холоос харахад давхцаж, бөөгнөрнө). */
const DISTRICT_LABEL_MIN_ZOOM = 10;

function districtLatLngs(ring: readonly number[]): L.LatLngTuple[] {
  const out: L.LatLngTuple[] = [];
  for (let i = 0; i + 1 < ring.length; i += 2) out.push([ring[i], ring[i + 1]]);
  return out;
}

function setVisible(map: L.Map, layer: L.Layer, visible: boolean) {
  if (visible && !map.hasLayer(layer)) layer.addTo(map);
  if (!visible && map.hasLayer(layer)) map.removeLayer(layer);
}

export type AdminLayers = {
  setDistrictsVisible: (visible: boolean) => void;
  remove: () => void;
};

/**
 * Газрын зураг дээр нийслэлийн дүүргүүдийн нутгийг нэмнэ.
 * Дүүрэг дээр дарахад газрын зургийн ердийн click (цэг сонгох) ажиллана.
 */
export function addAdminLayers(map: L.Map): AdminLayers {
  // Дүүргийн нутаг нь маскийн дээр, marker-ын доор (overlayPane) байна.
  const districts = L.layerGroup();
  const labels = L.layerGroup();
  for (const d of UB_DISTRICTS) {
    L.polygon(districtLatLngs(d.ring), {
      className: "osm-district",
      weight: 1.5,
      // Дарахад газрын зургийн click рүү дамжина.
      bubblingMouseEvents: true,
    }).addTo(districts);
    L.marker([d.label.lat, d.label.lng], {
      icon: L.divIcon({
        className: "osm-district-label",
        html: `<span>${d.name}</span>`,
        iconSize: [0, 0],
      }),
      interactive: false,
      keyboard: false,
      zIndexOffset: -1000,
    }).addTo(labels);
  }

  let districtsOn = false;
  function syncLabels() {
    setVisible(map, labels, districtsOn && map.getZoom() >= DISTRICT_LABEL_MIN_ZOOM);
  }
  map.on("zoomend", syncLabels);

  return {
    setDistrictsVisible: (visible) => {
      districtsOn = visible;
      setVisible(map, districts, visible);
      syncLabels();
    },
    remove: () => {
      map.off("zoomend", syncLabels);
      districts.remove();
      labels.remove();
    },
  };
}
