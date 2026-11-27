"use client";

import { useEffect, useState } from "react";
import {
  fetchConditions,
  reversePlace,
  w3wForPoint,
  type Conditions,
  type PlaceInfo,
} from "../../lib/geo/services";

// Сонгосон цэгийн мэдээлэл: хаяг (Nominatim), what3words, өндөршил ба цаг агаар (Open-Meteo).
// Гурвыг зэрэг татаж, тус бүрийн төлвийг тусад нь харуулна (нэг нь удаан байсан ч бусад нь гарна).

export type Loadable<T> =
  | { status: "loading" }
  | { status: "ok"; data: T }
  | { status: "error"; code?: string; message: string };

type Keyed<T> = { key: string; value: Loadable<T> };

function pointKey(lat: number, lng: number): string {
  return `${lat.toFixed(6)},${lng.toFixed(6)}`;
}

function current<T>(state: Keyed<T> | null, key: string): Loadable<T> {
  return state && state.key === key ? state.value : { status: "loading" };
}

export function usePlaceDetails(lat: number, lng: number) {
  const key = pointKey(lat, lng);
  const [place, setPlace] = useState<Keyed<PlaceInfo> | null>(null);
  const [w3w, setW3w] = useState<Keyed<{ words: string; nearestPlace: string | null }> | null>(null);
  const [conditions, setConditions] = useState<Keyed<Conditions> | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const k = pointKey(lat, lng);

    reversePlace(lat, lng, signal).then(
      (data) => setPlace({ key: k, value: { status: "ok", data } }),
      () => {
        if (!signal.aborted) setPlace({ key: k, value: { status: "error", message: "Хаягийг тодорхойлж чадсангүй." } });
      },
    );

    w3wForPoint(lat, lng, signal).then(
      (r) =>
        setW3w({
          key: k,
          value: r.ok
            ? { status: "ok", data: { words: r.words, nearestPlace: r.nearestPlace } }
            : { status: "error", code: r.code, message: r.message },
        }),
      () => {
        if (!signal.aborted) setW3w({ key: k, value: { status: "error", message: "what3words хаяг авч чадсангүй." } });
      },
    );

    fetchConditions(lat, lng, signal).then(
      (data) => setConditions({ key: k, value: { status: "ok", data } }),
      () => {
        if (!signal.aborted) setConditions({ key: k, value: { status: "error", message: "Цаг агаарын мэдээлэл авч чадсангүй." } });
      },
    );

    return () => controller.abort();
  }, [lat, lng]);

  return {
    place: current(place, key),
    w3w: current(w3w, key),
    conditions: current(conditions, key),
  };
}
