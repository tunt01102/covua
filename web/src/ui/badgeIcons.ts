import {
  ArrowUpCircle, Award, BadgeCheck, BookOpen, Castle, Crown, Feather, Flag, Flame, Footprints, Gem, GraduationCap, Handshake, Heart,
  Home, Infinity as InfinityIcon, Leaf, Medal, Moon, Mountain, RefreshCw, Rocket, Scale, ScrollText, Shield,
  ShieldCheck, Sparkles, Sprout, Star, Stars, Sword, Swords, Timer, TrendingUp, Trophy, Wand, Wind, Zap,
  type LucideIcon,
} from "lucide-react";
import { SCHOOL_TITLE_EN } from "@game/messages";
import type { BadgeGroup } from "../core/progress";

const ICONS: Record<string, LucideIcon> = {
  ArrowUpCircle, Award, BadgeCheck, BookOpen, Castle, Crown, Feather, Flag, Flame, Footprints, Gem, GraduationCap, Handshake, Heart,
  Home, Infinity: InfinityIcon, Leaf, Medal, Moon, Mountain, RefreshCw, Rocket, Scale, ScrollText, Shield,
  ShieldCheck, Sparkles, Sprout, Star, Stars, Sword, Swords, Timer, TrendingUp, Trophy, Wand, Wind, Zap,
};

export function badgeIcon(name: string): LucideIcon {
  return ICONS[name] ?? Award;
}

/** Medallion colour per badge family. */
export const GROUP_TINT: Record<BadgeGroup, string> = {
  wins: "#e2b84f",
  opponent: "#e0734a",
  speed: "#5fb6e8",
  style: "#b08cf0",
  streak: "#f08a3c",
  spirit: "#6cc98a",
  school: "#f0d36a",
  tournament: "#f3c94f",
};

export const GROUP_TITLE: Record<BadgeGroup, { vi: string; en: string }> = {
  wins: { vi: "Số trận thắng", en: "Victories" },
  opponent: { vi: "Đối thủ đã hạ", en: "Opponents Beaten" },
  speed: { vi: "Tốc độ", en: "Speed" },
  style: { vi: "Cách thắng", en: "Style" },
  streak: { vi: "Chuỗi thắng", en: "Winning Runs" },
  spirit: { vi: "Tinh thần", en: "Spirit" },
  school: { vi: "Trường cờ", en: SCHOOL_TITLE_EN },
  tournament: { vi: "Thi đấu", en: "Tournaments" },
};
