import {
  Camera,
  ChevronDown,
  ChevronUp,
  CloudSnow,
  Compass,
  Sparkles,
  Sun,
} from "lucide-react";
import { CONTINENT_ORDER, CONTINENTS, type ContinentId } from "../game3d/continents";
import type { WeatherId } from "../game3d/continents/types";
import type { CameraMode, LightingMood, WorldGraphicsSettings } from "../game3d/types3d";

interface WorldGraphicsDockProps {
  open: boolean;
  onToggleOpen: () => void;
  activeBiome: ContinentId;
  activeWeather: WeatherId;
  cameraMode: CameraMode;
  graphics: WorldGraphicsSettings;
  bottomOffsetClass?: string;
  onSelectBiome: (id: ContinentId) => void;
  onSelectWeather: (w: WeatherId) => void;
  onSelectCamera: (m: CameraMode) => void;
  onUpdateGraphics: (patch: Partial<WorldGraphicsSettings>) => void;
}

const SHORT_CONTINENT: Record<ContinentId, string> = {
  europe: "Europe",
  asia: "Asia",
  africa: "Africa",
  north_america: "N. America",
  south_america: "S. America",
  oceania: "Oceania",
  antarctica: "Antarctica",
};

const MOODS: Array<{ id: LightingMood; label: string }> = [
  { id: "polar_twilight", label: "Polar Twilight" },
  { id: "alpenglow", label: "Alpenglow" },
  { id: "arctic_night", label: "Arctic Night" },
  { id: "storm_overcast", label: "Overcast" },
];

const WEATHERS: Array<{ id: WeatherId; label: string }> = [
  { id: "clear", label: "Clear" },
  { id: "snow", label: "Snow" },
  { id: "whiteout", label: "Whiteout" },
  { id: "icestorm", label: "Ice Storm" },
  { id: "duststorm", label: "Dust" },
  { id: "aurora_storm", label: "Aurora" },
];

const CAMERAS: Array<{ id: CameraMode; label: string }> = [
  { id: "fulltrain", label: "Full Train" },
  { id: "exterior", label: "Exterior" },
  { id: "cutaway", label: "Cutaway" },
  { id: "follow", label: "3rd Person" },
];

export function WorldGraphicsDock({
  open,
  onToggleOpen,
  activeBiome,
  activeWeather,
  cameraMode,
  graphics,
  bottomOffsetClass = "bottom-3",
  onSelectBiome,
  onSelectWeather,
  onSelectCamera,
  onUpdateGraphics,
}: WorldGraphicsDockProps) {
  return (
    <div
      className={`pointer-events-none fixed ${bottomOffsetClass} left-1/2 z-30 flex w-[min(920px,95vw)] -translate-x-1/2 flex-col items-center`}
    >
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        title="Toggle World Graphics & Atmosphere Dock (G)"
        className="pointer-events-auto flex items-center gap-1.5 rounded-t-md border border-b-0 border-white/15 bg-[#0d141c]/92 px-3 py-1 font-mono2 text-[11px] text-[#e6edf4] transition-colors hover:border-[#e09a2e] hover:text-[#ffd9a0] whitespace-nowrap shrink-0"
      >
        <Sparkles size={12} className="text-[#e09a2e]" />
        <span>World Graphics</span>
        <span className="text-[#8e9eab]">· {CONTINENTS[activeBiome].config.landmarkName}</span>
        {open ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
      </button>

      {open && (
        <div className="pointer-events-auto w-full rounded-lg border border-white/15 bg-[#0c131b]/94 px-3.5 py-2.5 text-xs text-[#e6edf4] shadow-2xl">
          <div className="flex flex-col gap-2">
            {/* Row 1: Continents & Camera Mode */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 inline-flex items-center gap-1 font-mono2 text-[10px] text-[#8e9eab] whitespace-nowrap shrink-0">
                  <Compass size={11} className="text-[#e09a2e]" />
                  Continent
                </span>
                {CONTINENT_ORDER.map((id) => {
                  const active = activeBiome === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectBiome(id)}
                      className={`rounded px-2 py-1 font-mono2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? "bg-[#e09a2e] font-semibold text-[#0b0f13]"
                          : "bg-white/6 text-[#cdd7e0] hover:bg-white/14 hover:text-white"
                      }`}
                    >
                      {SHORT_CONTINENT[id]}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1">
                <span className="mr-1 inline-flex items-center gap-1 font-mono2 text-[10px] text-[#8e9eab] whitespace-nowrap shrink-0">
                  <Camera size={11} className="text-[#e09a2e]" />
                  View
                </span>
                {CAMERAS.map((c) => {
                  const active = cameraMode === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onSelectCamera(c.id)}
                      className={`rounded px-2 py-1 font-mono2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? "bg-[#1f3246] font-semibold text-[#ffd9a0] ring-1 ring-[#e09a2e]/70"
                          : "bg-white/6 text-[#cdd7e0] hover:bg-white/14 hover:text-white"
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 2: Lighting Mood, Weather & Graphics Toggles */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 inline-flex items-center gap-1 font-mono2 text-[10px] text-[#8e9eab] whitespace-nowrap shrink-0">
                  <Sun size={11} className="text-[#e09a2e]" />
                  Lighting
                </span>
                {MOODS.map((m) => {
                  const active = graphics.lightingMood === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onUpdateGraphics({ lightingMood: m.id })}
                      className={`rounded px-2 py-1 font-mono2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? "bg-[#e09a2e] font-semibold text-[#0b0f13]"
                          : "bg-white/6 text-[#cdd7e0] hover:bg-white/14 hover:text-white"
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 inline-flex items-center gap-1 font-mono2 text-[10px] text-[#8e9eab] whitespace-nowrap shrink-0">
                  <CloudSnow size={11} className="text-[#8ec4e8]" />
                  Weather
                </span>
                {WEATHERS.map((w) => {
                  const active = activeWeather === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onSelectWeather(w.id)}
                      className={`rounded px-2 py-1 font-mono2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? "bg-[#24425c] font-semibold text-[#cde9ff] ring-1 ring-[#7bc0eb]/70"
                          : "bg-white/6 text-[#cdd7e0] hover:bg-white/14 hover:text-white"
                      }`}
                    >
                      {w.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateGraphics({ shadowsEnabled: !graphics.shadowsEnabled })
                  }
                  className={`rounded border px-2 py-1 font-mono2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${
                    graphics.shadowsEnabled
                      ? "border-[#e09a2e]/70 bg-[#241b0e] text-[#ffd9a0]"
                      : "border-white/12 bg-white/4 text-[#8e9eab]"
                  }`}
                >
                  Shadows {graphics.shadowsEnabled ? "On" : "Off"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateGraphics({ volumetricBeams: !graphics.volumetricBeams })
                  }
                  className={`rounded border px-2 py-1 font-mono2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${
                    graphics.volumetricBeams
                      ? "border-[#e09a2e]/70 bg-[#241b0e] text-[#ffd9a0]"
                      : "border-white/12 bg-white/4 text-[#8e9eab]"
                  }`}
                >
                  Beams {graphics.volumetricBeams ? "On" : "Off"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateGraphics({ auroraBoost: !graphics.auroraBoost })
                  }
                  className={`rounded border px-2 py-1 font-mono2 text-[10px] transition-colors whitespace-nowrap shrink-0 ${
                    graphics.auroraBoost
                      ? "border-emerald-400/70 bg-emerald-950/60 text-emerald-200"
                      : "border-white/12 bg-white/4 text-[#8e9eab]"
                  }`}
                >
                  Aurora {graphics.auroraBoost ? "Boost" : "Auto"}
                </button>
                <label className="flex items-center gap-1.5 font-mono2 text-[10px] text-[#9eb0be] whitespace-nowrap shrink-0">
                  <span>Snow</span>
                  <input
                    type="range"
                    min={0.3}
                    max={1.5}
                    step={0.1}
                    value={graphics.snowIntensity}
                    onChange={(e) =>
                      onUpdateGraphics({ snowIntensity: Number(e.target.value) })
                    }
                    className="hud-vol w-16"
                    aria-label="Snow intensity"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
