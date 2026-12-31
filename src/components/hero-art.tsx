import { HeroOverlay } from "@/components/art/hero-overlay";
import { HeroRide } from "@/components/hero-ride";
import { SceneWeather } from "@/components/scene-weather";

/** Full-bleed 2D painted summer railway ride with weather, grain and legibility wash. */
export function HeroArt() {
  return (
    <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden bg-[#5ea3d6]">
      <HeroRide />

      <div className="pointer-events-none absolute inset-0 z-[2]">
        <HeroOverlay className="absolute inset-0 h-full w-full" />
      </div>

      <SceneWeather mode="pollen" className="absolute inset-0 z-[3] h-full w-full" />
      <div className="art-grain z-[4]" />

      {/* Legibility wash: forest shade rising from the ground, where the copy sits. */}
      <div
        className="absolute inset-0 z-[5] md:hidden"
        style={{
          background:
            "linear-gradient(to top, rgba(13,26,20,0.92) 0%, rgba(13,26,20,0.68) 30%, rgba(13,26,20,0.34) 52%, rgba(13,26,20,0.08) 74%, rgba(13,26,20,0) 90%)",
        }}
      />
      <div
        className="absolute inset-0 z-[5] hidden md:block"
        style={{
          background:
            "radial-gradient(54% 68% at 0% 100%, rgba(10,24,18,0.88) 0%, rgba(10,24,18,0.74) 34%, rgba(10,24,18,0.42) 60%, rgba(10,24,18,0.12) 80%, rgba(10,24,18,0) 92%)",
        }}
      />
    </div>
  );
}
