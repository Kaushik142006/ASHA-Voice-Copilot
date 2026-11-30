"use client";
// Real map (OpenStreetMap tiles via Leaflet) with one live pin per village.
// Pins are recoloured and re-counted on every live data change; a pin whose counts
// changed pulses for a few seconds. Without network the tiles are blank but pins still show.
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import type { VillagePin } from "@/lib/anm/stats";
import {
  FACILITY_LABEL,
  HEALTH_FACILITIES,
  nearestFacility,
  type HealthFacility,
} from "@/lib/geo/facilities";

const FACILITY_COLOR = {
  phc: "#0f766e",
  chc: "#2563eb",
  dh: "#7c3aed",
} as const;
const km = (n: number) => `${n < 10 ? n.toFixed(1) : Math.round(n)} km`;

function facilityHtml(f: HealthFacility) {
  return `<div class="vm-fac" title="${esc(f.name)}">
    <div class="vm-fac-box" style="background:${FACILITY_COLOR[f.type]}">+</div>
    <div class="vm-fac-name">${esc(f.name.replace(" (fictional)", ""))}</div>
  </div>`;
}

const FILL = {
  Urgent: "#dc2626",
  Refer: "#f59e0b",
  Normal: "#22c55e",
} as const;

const esc = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );

function pinHtml(p: VillagePin, selected: boolean, changed: boolean) {
  const near =
    selected && p.lat != null && p.lng != null
      ? nearestFacility({ lat: p.lat, lng: p.lng }, ["phc"])
      : null;
  const urgent = p.open.filter((a) => a.level === "Urgent").length;
  const label = p.open.length
    ? `${p.open.length} open${urgent ? ` · ${urgent} urgent` : ""}`
    : "No open alerts";
  const quiet = !p.open.length && !selected;
  return `<div class="vm-pin${selected ? " vm-selected" : ""}${changed ? " vm-changed" : ""}${quiet ? " vm-quiet" : ""}">
    <div class="vm-card"><b>${esc(p.name)}</b>${quiet ? "" : `<span>${label}</span>`}${
      near
        ? `<em>Nearest PHC: ${esc(near.facility.name.replace(" (fictional)", ""))} · ${km(near.km)}</em>`
        : ""
    }</div>
    <div class="vm-dot${p.level === "Urgent" ? " vm-urgent" : ""}" style="background:${FILL[p.level]}"></div>
  </div>`;
}

export function VillageMap({
  pins,
  selectedId,
  onSelect,
}: {
  pins: VillagePin[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const links = useRef<L.LayerGroup | null>(null);
  const lastCounts = useRef(new Map<string, string>());
  const fitted = useRef(false);
  const [tilesFailed, setTilesFailed] = useState(false);
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, {
      zoomControl: true,
      attributionControl: true,
    });
    let errors = 0;
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "© OpenStreetMap contributors · village locations fictional",
    })
      .on("tileerror", () => ++errors > 4 && setTilesFailed(true))
      .on("tileload", () => setTilesFailed(false))
      .addTo(m);
    m.setView([18.7, 74.0], 9);
    // Referral network: drawn under the village pins.
    for (const f of HEALTH_FACILITIES)
      L.marker([f.lat, f.lng], {
        icon: L.divIcon({
          className: "",
          html: facilityHtml(f),
          iconSize: [0, 0],
        }),
        zIndexOffset: -500,
        keyboard: false,
      })
        .bindTooltip(`${f.name} · ${FACILITY_LABEL[f.type]}`, {
          direction: "top",
        })
        .addTo(m);
    links.current = L.layerGroup().addTo(m);
    // Facility names only when zoomed in enough to have room for them.
    const syncNames = () =>
      el.current?.classList.toggle("vm-zoomed", m.getZoom() >= 11);
    m.on("zoomend", syncNames);
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    const placed = markers.current;
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
      placed.clear();
      links.current = null;
      fitted.current = false;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const placed = pins.filter((p) => p.lat != null && p.lng != null);
    const seen = new Set<string>();
    for (const p of placed) {
      seen.add(p.id);
      const key = `${p.level}:${p.open.length}:${p.open.map((a) => a.id + a.status).join(",")}`;
      const prev = lastCounts.current.get(p.id);
      const changed = prev !== undefined && prev !== key;
      lastCounts.current.set(p.id, key);
      const icon = L.divIcon({
        className: "",
        html: pinHtml(p, p.id === selectedId, changed),
        iconSize: [0, 0],
      });
      let mk = markers.current.get(p.id);
      if (!mk) {
        mk = L.marker([p.lat!, p.lng!], { icon, riseOnHover: true })
          .on("click", () => select.current(p.id))
          .addTo(m);
        markers.current.set(p.id, mk);
      } else {
        mk.setIcon(icon);
      }
      mk.setZIndexOffset(
        p.level === "Urgent" ? 1000 : p.level === "Refer" ? 500 : 0,
      );
    }
    for (const [id, mk] of markers.current)
      if (!seen.has(id)) {
        mk.remove();
        markers.current.delete(id);
      }
    // Each village to its nearest PHC (faint). The selected village's link is highlighted
    // with the distance; if it has an urgent case, also to the nearest CHC / hospital.
    const group = links.current;
    const used: [number, number][] = [];
    group?.clearLayers();
    for (const p of placed) {
      const from: [number, number] = [p.lat!, p.lng!];
      const phc = nearestFacility({ lat: from[0], lng: from[1] }, ["phc"]);
      if (!phc || !group) continue;
      used.push([phc.facility.lat, phc.facility.lng]);
      const selected = p.id === selectedId;
      const line = L.polyline([from, [phc.facility.lat, phc.facility.lng]], {
        color: selected ? "#0f766e" : "#64748b",
        weight: selected ? 3 : 1.5,
        opacity: selected ? 0.95 : 0.45,
        dashArray: "6 6",
        interactive: false,
      }).addTo(group);
      if (selected)
        line.bindTooltip(
          `${km(phc.km)} to ${phc.facility.name.replace(" (fictional)", "")}`,
          {
            permanent: true,
            direction: "center",
            className: "vm-dist",
          },
        );
      if (selected && p.open.some((a) => a.level === "Urgent")) {
        const ref = nearestFacility({ lat: from[0], lng: from[1] }, [
          "chc",
          "dh",
        ]);
        if (ref)
          L.polyline([from, [ref.facility.lat, ref.facility.lng]], {
            color: "#dc2626",
            weight: 3,
            opacity: 0.9,
            dashArray: "2 7",
            interactive: false,
          })
            .bindTooltip(
              `Urgent referral: ${ref.facility.name.replace(" (fictional)", "")} · ${km(ref.km)}`,
              {
                permanent: true,
                direction: "center",
                className: "vm-dist vm-dist-red",
              },
            )
            .addTo(group);
      }
    }
    if (!fitted.current && placed.length) {
      m.fitBounds(
        L.latLngBounds([
          ...placed.map((p) => [p.lat!, p.lng!] as [number, number]),
          ...used,
        ]),
        {
          padding: [70, 70],
          maxZoom: 11,
        },
      );
      fitted.current = true;
    }
  }, [pins, selectedId]);

  return (
    <div className="relative w-full h-full">
      <div ref={el} className="absolute inset-0 rounded-3xl z-0" />
      {tilesFailed && (
        <p className="absolute top-3 left-1/2 -translate-x-1/2 z-[500] text-[11px] bg-white/95 border border-amber-200 text-amber-800 rounded-xl px-3 py-1">
          Map background unavailable (offline). Village pins are still live.
        </p>
      )}
      <style>{`
        .leaflet-container img.leaflet-tile { max-width: none !important; max-height: none !important; width: 256.6px !important; height: 256.6px !important; }
        .vm-pin { position: absolute; transform: translate(-50%, -100%); display: flex; flex-direction: column; align-items: center; cursor: pointer; }
        .vm-card { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 4px 8px; margin-bottom: 4px; box-shadow: 0 2px 8px rgba(0,0,0,.15); white-space: nowrap; font-family: inherit; }
        .vm-card b { display: block; font-size: 12px; color: #111827; }
        .vm-card span { font-size: 10px; font-weight: 600; color: #4b5563; }
        .vm-card em { display: block; font-style: normal; font-size: 10px; font-weight: 700; color: #0f766e; margin-top: 2px; }
        .vm-fac { position: absolute; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; pointer-events: auto; }
        .vm-fac-box { width: 18px; height: 18px; border-radius: 4px; color: #fff; font-weight: 900; font-size: 14px; line-height: 18px; text-align: center; border: 2px solid #fff; box-shadow: 0 1px 4px rgba(0,0,0,.35); }
        .vm-fac-name { display: none; margin-top: 2px; font-size: 9px; font-weight: 700; color: #1e293b; background: rgba(255,255,255,.85); padding: 0 4px; border-radius: 4px; white-space: nowrap; }
        .vm-zoomed .vm-fac-name { display: block; }
        .vm-dist { background: #0f766e; color: #fff; border: 0; border-radius: 9999px; font-size: 10px; font-weight: 700; padding: 2px 8px; box-shadow: 0 1px 4px rgba(0,0,0,.25); }
        .vm-dist::before { display: none; }
        .vm-dist-red { background: #dc2626; }
        .vm-quiet .vm-card { padding: 1px 6px; opacity: .85; }
        .vm-quiet .vm-card b { font-size: 10px; font-weight: 600; }
        .vm-selected .vm-card { border: 2px solid #0f766e; }
        .vm-dot { width: 16px; height: 16px; border-radius: 9999px; border: 3px solid #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.2); }
        .vm-urgent { animation: vm-pulse 1.6s ease-out infinite; }
        .vm-changed .vm-card { animation: vm-flash 1s ease-in-out 3; }
        @keyframes vm-pulse { 0% { box-shadow: 0 0 0 0 rgba(220,38,38,.6); } 100% { box-shadow: 0 0 0 14px rgba(220,38,38,0); } }
        @keyframes vm-flash { 50% { background: #fef3c7; border-color: #f59e0b; } }
      `}</style>
    </div>
  );
}
