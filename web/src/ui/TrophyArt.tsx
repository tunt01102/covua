import { useId } from "react";
import { badgeIcon } from "./badgeIcons";

/**
 * Tournament awards, drawn so that a higher competition visibly gives a
 * grander prize: bronze for the class event, then silver, gold, a ribboned
 * national gold with stars, jewelled platinum for Asia and, for the world
 * title, a crowned diamond medallion with turning rays.
 *
 * Each tier keeps everything the tier below had and adds something.
 */

interface Metal {
  light: string;
  mid: string;
  dark: string;
  ink: string;
  ribbon: [string, string];
  gem: string;
  glow: string;
}

const METALS: readonly Metal[] = [
  { light: "#f0c79a", mid: "#c07f45", dark: "#6d3f1c", ink: "#3a200c", ribbon: ["#7a5a3a", "#5a4028"], gem: "#e9b98a", glow: "#c07f45" },
  { light: "#ffffff", mid: "#c3c9d3", dark: "#6f7785", ink: "#2c313a", ribbon: ["#3f6fb5", "#2b4f86"], gem: "#dfe6f0", glow: "#c3c9d3" },
  { light: "#fff3b8", mid: "#e9b93a", dark: "#8f6410", ink: "#3d2906", ribbon: ["#2f8f5b", "#1f6b42"], gem: "#fff0a8", glow: "#f0c64a" },
  { light: "#fff6c7", mid: "#f2bf2f", dark: "#8a5a08", ink: "#3d2606", ribbon: ["#d2362d", "#f4d03f"], gem: "#ff5a4a", glow: "#ffcf4a" },
  { light: "#ffffff", mid: "#bfe9e2", dark: "#3f8f88", ink: "#0f3b38", ribbon: ["#c0392b", "#f1c40f"], gem: "#2fd39a", glow: "#7af0d8" },
  { light: "#ffffff", mid: "#b9d7ff", dark: "#5a55c8", ink: "#1c1650", ribbon: ["#6a3fd0", "#f3c94f"], gem: "#ff5fa8", glow: "#9fc4ff" },
];

const LOCKED: Metal = { light: "#8a8377", mid: "#5f594f", dark: "#3b372f", ink: "#a39c8c", ribbon: ["#4a453d", "#3b372f"], gem: "#6f695e", glow: "#000000" };

export type TrophyKind = "cup" | "medal" | "ribbon";

export function TrophyMedal({
  icon,
  tier,
  kind,
  earned,
  size = 64,
}: {
  icon: string;
  tier: number;
  kind: TrophyKind;
  earned: boolean;
  size?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const level = Math.max(0, Math.min(5, tier));
  const metal = earned ? METALS[level] : LOCKED;
  const Icon = badgeIcon(icon);
  // Cups are the top prize of a tier; medals and ribbons sit one step plainer.
  const rich = kind === "cup" ? level : Math.max(0, level - 1);
  const radius = rich >= 2 ? 19 : 22;
  const stars = rich >= 3 ? rich - 2 : 0;
  const leaves = rich >= 2 ? 7 : 0;
  const gems = rich >= 4 ? 8 : 0;
  const animated = earned && rich >= 5;

  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size, filter: earned && rich >= 1 ? `drop-shadow(0 0 ${2 + rich * 1.6}px ${metal.glow}aa)` : undefined }}
      data-trophy-tier={level}
      data-trophy-kind={kind}
      data-earned={earned}
    >
      <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
        <defs>
          <radialGradient id={`${id}m`} cx="35%" cy="28%" r="80%">
            <stop offset="0%" stopColor={metal.light} />
            <stop offset="45%" stopColor={metal.mid} />
            <stop offset="100%" stopColor={metal.dark} />
          </radialGradient>
          <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff" stopOpacity="0" />
            <stop offset="50%" stopColor="#fff" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`${id}c`}>
            <circle cx="32" cy="33" r={radius} />
          </clipPath>
        </defs>

        {/* Rays: Asia and the world title. They turn on the world title. */}
        {rich >= 4 ? (
          <g opacity={earned ? 0.55 : 0.2}>
            {animated ? <animateTransform attributeName="transform" type="rotate" from="0 32 33" to="360 32 33" dur="24s" repeatCount="indefinite" /> : null}
            {Array.from({ length: 16 }, (_, index) => (
              <polygon key={index} points="32,1 33.6,14 30.4,14" fill={metal.light} transform={`rotate(${index * 22.5} 32 33)`} />
            ))}
          </g>
        ) : null}

        {/* Ribbon tails: from the school event up. */}
        {rich >= 1 || kind === "ribbon" ? (
          <g>
            <polygon points="20,44 30,48 25,63 21,57 15,59" fill={metal.ribbon[0]} />
            <polygon points="44,44 34,48 39,63 43,57 49,59" fill={metal.ribbon[1]} />
          </g>
        ) : null}

        {/* Laurel wreath: from the city championship up. */}
        {Array.from({ length: leaves }, (_, index) => {
          const angle = 205 + index * 21;
          return (
            <g key={index} fill={earned ? (rich >= 4 ? metal.light : "#7fae4d") : metal.dark} stroke={metal.dark} strokeWidth="0.4">
              <ellipse cx="32" cy="6.5" rx="2.6" ry="5.2" transform={`rotate(${angle} 32 33) rotate(28 32 6.5)`} />
              <ellipse cx="32" cy="6.5" rx="2.6" ry="5.2" transform={`rotate(${-angle} 32 33) rotate(-28 32 6.5)`} />
            </g>
          );
        })}

        {/* The medal itself. A rosette edge marks the ribbons. */}
        {kind === "ribbon" ? (
          <g fill={metal.ribbon[0]}>
            {Array.from({ length: 12 }, (_, index) => (
              <circle key={index} cx="32" cy={33 - radius} r="4.6" transform={`rotate(${index * 30} 32 33)`} />
            ))}
          </g>
        ) : null}
        <circle cx="32" cy="33" r={radius + 2.2} fill={metal.dark} />
        <circle cx="32" cy="33" r={radius} fill={`url(#${id}m)`} />
        <circle cx="32" cy="33" r={radius - 3} fill="none" stroke={metal.dark} strokeWidth="0.8" opacity="0.55" />

        {/* Jewels round the rim: Asia and the world title. */}
        {Array.from({ length: gems }, (_, index) => (
          <circle key={index} cx="32" cy={33 - radius - 1.1} r="1.7" fill={metal.gem} stroke="#fff" strokeWidth="0.35" transform={`rotate(${index * 45 + 22.5} 32 33)`} />
        ))}

        {/* A band of light crossing the world title. */}
        {animated ? (
          <g clipPath={`url(#${id}c)`}>
            <rect x="-30" y="0" width="16" height="70" fill={`url(#${id}s)`} transform="rotate(20 32 33)">
              <animate attributeName="x" from="-30" to="80" dur="3.2s" repeatCount="indefinite" />
            </rect>
          </g>
        ) : null}

        {/* Stars over the national, Asian and world prizes. */}
        {Array.from({ length: stars }, (_, index) => {
          const offset = (index - (stars - 1) / 2) * 9;
          return (
            <polygon
              key={index}
              points="0,-3.6 1,-1.1 3.6,-1.1 1.5,0.6 2.3,3.2 0,1.6 -2.3,3.2 -1.5,0.6 -3.6,-1.1 -1,-1.1"
              fill={earned ? "#fff6c2" : metal.mid}
              stroke={metal.dark}
              strokeWidth="0.4"
              transform={`translate(${32 + offset} ${rich >= 5 ? 61 : 7 + Math.abs(offset) * 0.25})`}
            />
          );
        })}

        {/* The crown that only the world title carries. */}
        {rich >= 5 ? (
          <g>
            <polygon points="20,13 23,3 28,9 32,1 36,9 41,3 44,13" fill={earned ? "#f6cf52" : metal.mid} stroke={metal.dark} strokeWidth="0.6" />
            <rect x="20" y="12.4" width="24" height="3" rx="0.8" fill={earned ? "#d9a520" : metal.dark} />
            {[23, 32, 41].map((x, index) => (
              <circle key={x} cx={x} cy={index === 1 ? 1.6 : 3.4} r="1.5" fill={metal.gem} />
            ))}
          </g>
        ) : null}
      </svg>
      <Icon
        size={Math.round(size * (rich >= 2 ? 0.3 : 0.36))}
        strokeWidth={2.2}
        color={metal.ink}
        style={{ position: "absolute", left: "50%", top: `${(33 / 64) * 100}%`, transform: "translate(-50%, -50%)" }}
      />
    </span>
  );
}
