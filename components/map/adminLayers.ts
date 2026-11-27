import * as L from "leaflet";
import { AIMAG_CENTERS, type AimagCenter } from "../../lib/geo/places";
import { UB_DISTRICTS } from "../../lib/geo/ub-districts";

// Засаг захиргааны давхарга: аймгийн төв ба нийслэлийн pin, нийслэлийн дүүргүүдийн нутаг (pin-гүй).

/** Үүнээс ойр томруулахад дүүргийн нэр харагдана (холоос харахад давхцаж, бөөгнөрнө). */
const DISTRICT_LABEL_MIN_ZOOM = 10;

const CAPITAL_ID = "ulaanbaatar";

function centerIcon(capital: boolean): L.DivIcon {
  const size = capital ? 22 : 18;
  return L.divIcon({
    className: capital ? "osm-center osm-center--capital" : "osm-center",
    html: '<span class="osm-center__head"></span><span class="osm-center__stem"></span>',
    iconSize: [size, size + 8],
    iconAnchor: [size / 2, size + 7],
    tooltipAnchor: [0, -(size + 2)],
  });
}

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
  setCentersVisible: (visible: boolean) => void;
  setDistrictsVisible: (visible: boolean) => void;
  remove: () => void;
};

/**
 * Газрын зураг дээр аймгийн төвүүдийн pin болон нийслэлийн дүүргүүдийн нутгийг нэмнэ.
 * Дүүрэг дээр дарахад газрын зургийн ердийн click (цэг сонгох) ажиллана.
 */
export function addAdminLayers(map: L.Map, onCenterClick: (center: AimagCenter) => void): AdminLayers {
  const centers = L.layerGroup();
  for (const c of AIMAG_CENTERS) {
    const capital = c.id === CAPITAL_ID;
    const label = `${c.name} · ${c.province}`;
    L.marker([c.lat, c.lng], {
      icon: centerIcon(capital),
      title: label,
      alt: label,
      riseOnHover: true,
      // Эрсдлийн marker-ийн доор байна (тэдгээр нь илүү чухал).
      zIndexOffset: capital ? -100 : -200,
    })
      .bindTooltip(
        `<strong>${c.name}</strong><span>${c.province}</span>`,
        { direction: "top", className: "osm-center-tip", opacity: 1 },
      )
      .on("click", () => onCenterClick(c))
      .addTo(centers);
  }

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
    setCentersVisible: (visible) => setVisible(map, centers, visible),
    setDistrictsVisible: (visible) => {
      districtsOn = visible;
      setVisible(map, districts, visible);
      syncLabels();
    },
    remove: () => {
      map.off("zoomend", syncLabels);
      centers.remove();
      districts.remove();
      labels.remove();
    },
  };
}
