import { useMemo, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import { ChevronDown, Minus, Plus, RotateCcw } from 'lucide-react';
import { WORLD_HACKER_STATS, type CountryHackerStat } from '../data/hackathonData';
import { CHOROPLETH_TIERS, getCountryTierColor } from '../utils/hackathonLogic';
import { WinCard } from './WinCard';

interface CountryGeoFeature {
  id: string;
  numericId: string;
  name: string;
  d: string;
  stat?: CountryHackerStat;
}

const MAP_W = 920;
const MAP_H = 460;

export function WorldMapSection() {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [hovered, setHovered] = useState<{
    name: string;
    hackers: number;
    teams: number;
    x: number;
    y: number;
  } | null>(null);
  const [focusedNumericId, setFocusedNumericId] = useState<string | null>(null);
  const [tableOpen, setTableOpen] = useState(false);
  const svgWrapRef = useRef<HTMLDivElement | null>(null);

  const statsById = useMemo(() => {
    const map = new Map<string, CountryHackerStat>();
    for (const s of WORLD_HACKER_STATS) {
      map.set(s.numericId, s);
      // Also index stripped leading zeros in case topology drops leading zeros
      map.set(String(Number(s.numericId)), s);
    }
    return map;
  }, []);

  const maxHackers = useMemo(
    () => Math.max(...WORLD_HACKER_STATS.map((s) => s.hackers), 1),
    [],
  );

  const projection = useMemo(
    () =>
      geoNaturalEarth1()
        .scale(168)
        .translate([MAP_W / 2, MAP_H / 2 + 16]),
    [],
  );

  const countries = useMemo<CountryGeoFeature[]>(() => {
    const pathGen = geoPath(projection);
    const topology = worldAtlas as unknown as Topology<{
      countries: GeometryCollection<{ name?: string }>;
    }>;
    const fc = feature(topology, topology.objects.countries);
    return fc.features
      .map((f, idx) => {
        const rawId = f.id != null ? String(f.id) : '';
        const paddedId = rawId ? rawId.padStart(3, '0') : `region-${idx}`;
        const d = pathGen(f) || '';
        const stat = rawId ? statsById.get(paddedId) || statsById.get(rawId) : undefined;
        return {
          id: `${paddedId}-${idx}`,
          numericId: paddedId,
          name: stat?.name || f.properties?.name || 'Region',
          d,
          stat,
        };
      })
      .filter((c) => c.d.length > 0 && c.numericId !== '010'); // exclude Antarctica for clean framing
  }, [projection, statsById]);

  const top5 = WORLD_HACKER_STATS.slice(0, 5);

  const clampPan = (x: number, y: number, z: number) => {
    const maxX = ((z - 1) * MAP_W) / 2 + 80;
    const maxY = ((z - 1) * MAP_H) / 2 + 60;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };

  const applyZoom = (nextZoom: number) => {
    const clamped = Math.max(1, Math.min(4.5, Number(nextZoom.toFixed(2))));
    setZoom(clamped);
    setPan((prev) => clampPan(prev.x, prev.y, clamped));
  };

  const zoomToCountry = (country: CountryHackerStat) => {
    const projected = projection(country.lonLat);
    if (!projected) return;
    const targetZoom = 2.6;
    const dx = (MAP_W / 2 - projected[0]) * targetZoom;
    const dy = (MAP_H / 2 - projected[1]) * targetZoom;
    setFocusedNumericId(country.numericId);
    setZoom(targetZoom);
    setPan(clampPan(dx, dy, targetZoom));
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setFocusedNumericId(null);
  };

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragOrigin.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragging || !dragOrigin.current) return;
    const dx = e.clientX - dragOrigin.current.x;
    const dy = e.clientY - dragOrigin.current.y;
    setPan(clampPan(dragOrigin.current.panX + dx, dragOrigin.current.panY + dy, zoom));
  };

  const handlePointerUp = () => {
    setDragging(false);
    dragOrigin.current = null;
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || zoom > 1) {
      e.preventDefault();
      applyZoom(zoom + (e.deltaY < 0 ? 0.35 : -0.35));
    }
  };

  const updateTooltipPos = (clientX: number, clientY: number, country: CountryGeoFeature) => {
    const wrap = svgWrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    setHovered({
      name: country.name,
      hackers: country.stat?.hackers ?? 0,
      teams: country.stat?.teams ?? 0,
      x: clientX - rect.left,
      y: clientY - rect.top,
    });
  };

  return (
    <section id="world" className="w-full max-w-[1080px] mx-auto px-6 py-20">
      <div className="mb-10">
        <p className="eyebrow">HACKERS AROUND THE WORLD</p>
        <h2 className="section-h2">74 countries. One shared clock.</h2>
      </div>

      <WinCard
        barLabel="WORLD MAP · INTERACTIVE CHOROPLETH"
        barTone="sage"
        hoverLift={false}
        bodyClassName="p-5 sm:p-7"
      >
        {/* Map + Controls */}
        <div
          ref={svgWrapRef}
          onWheel={handleWheel}
          className="relative rounded-[14px] bg-[#F3F0E8] border border-[var(--line)] overflow-hidden select-none"
        >
          {/* Floating Zoom Pill Controls */}
          <div className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 p-1 rounded-full bg-[var(--ink)] text-[var(--cream)] shadow-md">
            <button
              type="button"
              onClick={() => applyZoom(zoom + 0.6)}
              aria-label="Zoom in map"
              className="w-8 h-8 rounded-full grid place-items-center hover:bg-[#2A3B31] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => applyZoom(zoom - 0.6)}
              aria-label="Zoom out map"
              className="w-8 h-8 rounded-full grid place-items-center hover:bg-[#2A3B31] cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={resetView}
              aria-label="Reset map view"
              className="px-2.5 h-8 rounded-full inline-flex items-center gap-1 font-mono-badge text-[11px] font-bold hover:bg-[#2A3B31] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          <svg
            viewBox={`0 0 ${MAP_W} ${MAP_H}`}
            role="img"
            aria-label="Choropleth world map of Ryze Hacks 2026 participants by country"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`w-full h-auto block ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          >
            <g
              style={{
                transform: `translate(${MAP_W / 2 + pan.x}px, ${MAP_H / 2 + pan.y}px) scale(${zoom}) translate(${-MAP_W / 2}px, ${-MAP_H / 2}px)`,
                transition: dragging ? 'none' : 'transform 380ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              {countries.map((c) => {
                const isFocused = focusedNumericId === c.numericId;
                const fill = isFocused
                  ? '#EDD46A'
                  : getCountryTierColor(c.stat?.hackers ?? 0, maxHackers);
                return (
                  <path
                    key={c.id}
                    d={c.d}
                    fill={fill}
                    stroke="#FBFAF6"
                    strokeWidth={0.75 / Math.sqrt(zoom)}
                    tabIndex={c.stat ? 0 : -1}
                    aria-label={
                      c.stat
                        ? `${c.name}: ${c.stat.hackers} hackers across ${c.stat.teams} teams`
                        : `${c.name}: 0 hackers`
                    }
                    className="transition-colors duration-150 hover:fill-[#EDD46A] focus:fill-[#EDD46A] focus:outline-none"
                    onMouseMove={(e) => updateTooltipPos(e.clientX, e.clientY, c)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => {
                      if (c.stat) zoomToCountry(c.stat);
                    }}
                  />
                );
              })}
            </g>
          </svg>

          {/* Floating Dark Tooltip */}
          {hovered && (
            <div
              role="status"
              className="pointer-events-none absolute z-30 px-3.5 py-2 rounded-[10px] bg-[var(--ink)] text-[var(--cream)] shadow-lg border border-[rgba(214,224,200,0.2)] text-[13px]"
              style={{
                left: Math.min(Math.max(hovered.x + 14, 12), 680),
                top: Math.max(hovered.y - 54, 12),
              }}
            >
              <div className="font-extrabold text-[var(--sun)]">{hovered.name}</div>
              <div className="tabular-nums font-mono-badge text-[11px] text-[var(--mist)]">
                {hovered.hackers > 0
                  ? `${hovered.hackers} hackers · ${hovered.teams} teams`
                  : 'Waiting for first builder'}
              </div>
            </div>
          )}

          {/* Legend Bar */}
          <div className="px-4 py-2.5 border-t border-[var(--line)] bg-[var(--card)] flex flex-wrap items-center justify-between gap-3 text-[12px]">
            <span className="font-mono-badge uppercase tracking-[0.14em] text-[var(--muted)]">
              DRAG TO PAN · CLICK COUNTRY TO FOCUS
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono-badge text-[11px] text-[var(--muted)]">Fewer</span>
              {CHOROPLETH_TIERS.slice(1).map((hex, i) => (
                <span
                  key={hex}
                  title={`Tier ${i + 1}`}
                  className="w-5 h-3 rounded-[3px] border border-[rgba(27,36,32,0.14)]"
                  style={{ backgroundColor: hex }}
                />
              ))}
              <span className="font-mono-badge text-[11px] text-[var(--muted)]">More</span>
            </div>
          </div>
        </div>

        {/* Clickable Top 5 Country List (smoothly zooms to country) */}
        <div className="mt-6">
          <p className="font-mono-badge text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--moss)] mb-3">
            TOP 5 COUNTRIES · CLICK TO ZOOM
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {top5.map((country, idx) => {
              const active = focusedNumericId === country.numericId;
              return (
                <button
                  key={country.numericId}
                  type="button"
                  onClick={() => zoomToCountry(country)}
                  className={`p-3.5 rounded-[14px] border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--ink)] text-[var(--cream)] border-[var(--sun)] ring-2 ring-[var(--sun)]'
                      : 'bg-[var(--cream)] text-[var(--ink)] border-[var(--line)] hover:bg-[var(--mist)]'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono-badge text-[11px] font-bold">
                    <span className={active ? 'text-[var(--sun)]' : 'text-[var(--moss)]'}>
                      0{idx + 1} · {country.code}
                    </span>
                    <span className="tabular-nums">{country.teams} teams</span>
                  </div>
                  <div className="mt-1 text-[15px] font-extrabold truncate">{country.name}</div>
                  <div
                    className={`mt-0.5 tabular-nums text-[13px] font-bold ${
                      active ? 'text-[var(--mist)]' : 'text-[var(--muted)]'
                    }`}
                  >
                    {country.hackers} hackers
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Collapsible Full Table */}
        <div className="mt-6 pt-5 border-t border-[var(--line)]">
          <button
            type="button"
            onClick={() => setTableOpen((v) => !v)}
            aria-expanded={tableOpen}
            className="inline-flex items-center gap-2 text-[15px] font-extrabold text-[var(--ink)] hover:text-[var(--moss)] cursor-pointer"
          >
            <span>
              {tableOpen ? 'Hide full country breakdown' : 'View full country breakdown (24 hubs)'}
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${
                tableOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {tableOpen && (
            <div className="mt-4 overflow-x-auto rounded-[12px] border border-[var(--line)]">
              <table className="w-full text-left text-[14px] border-collapse">
                <thead className="bg-[var(--mist)] text-[var(--ink)] font-mono-badge text-[11px] uppercase tracking-[0.14em]">
                  <tr>
                    <th className="py-2.5 px-4">Country</th>
                    <th className="py-2.5 px-4 text-right">Hackers</th>
                    <th className="py-2.5 px-4 text-right">Teams</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)] bg-[var(--card)]">
                  {WORLD_HACKER_STATS.map((row) => (
                    <tr key={row.numericId} className="hover:bg-[var(--cream)]">
                      <td className="py-2.5 px-4 font-bold text-[var(--ink)]">
                        {row.name}{' '}
                        <span className="font-mono-badge text-[11px] text-[var(--muted)]">
                          {row.code}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums font-bold">
                        {row.hackers}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-[var(--muted)]">
                        {row.teams}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => zoomToCountry(row)}
                          className="text-[12px] font-bold text-[var(--moss)] underline cursor-pointer"
                        >
                          Focus
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </WinCard>
    </section>
  );
}
