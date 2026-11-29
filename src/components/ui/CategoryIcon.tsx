"use client";

import React from "react";
import {
  AlertCircle,
  Construction,
  Trash2,
  Droplets,
  Waves,
  Lightbulb,
  ShieldAlert,
  ClipboardList,
} from "lucide-react";

interface CategoryIconProps {
  category: string;
  className?: string;
}

export function CategoryIcon({
  category,
  className = "w-4 h-4 text-brand-500 shrink-0",
}: CategoryIconProps) {
  switch (category) {
    case "pothole":
      return <AlertCircle className={className} aria-hidden="true" />;
    case "road_damage":
      return <Construction className={className} aria-hidden="true" />;
    case "garbage":
      return <Trash2 className={className} aria-hidden="true" />;
    case "water_leak":
      return <Droplets className={className} aria-hidden="true" />;
    case "drainage":
      return <Waves className={className} aria-hidden="true" />;
    case "streetlight":
      return <Lightbulb className={className} aria-hidden="true" />;
    case "unsafe_infrastructure":
      return <ShieldAlert className={className} aria-hidden="true" />;
    default:
      return <ClipboardList className={className} aria-hidden="true" />;
  }
}
