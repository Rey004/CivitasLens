"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Mic,
  Sparkles,
  ShieldCheck,
  MapPin,
  Clock,
  ArrowRight,
  AudioWaveform,
  Layers,
  Globe,
  Play,
} from "lucide-react";
import Header from "@/components/layout/Header";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { CivitasLogo } from "@/components/ui/CivitasLogo";

function HeroCivicIllustration() {
  return (
    <div className="relative flex items-center justify-center py-2">
      <div
        aria-hidden="true"
        className="absolute inset-6 rounded-full bg-gradient-to-tr from-brand-200/35 via-amber-100/40 to-orange-50/20 blur-3xl pointer-events-none"
      />
      <Image
        src="/images/hero-civic.webp"
        alt="Civitas Lens isometric city illustration showing voice-first reporting of potholes, waste, and water leaks"
        width={1200}
        height={800}
        priority
        className="relative w-full max-w-[580px] h-auto object-contain drop-shadow-sm select-none"
      />
    </div>
  );
}

const howItWorksSteps = [
  {
    number: 1,
    title: "Speak Naturally",
    description:
      "Tap the mic and speak in English, Hindi, Marathi, or Hinglish. Your emotion and urgency are captured as signal, never erased.",
    icon: Mic,
  },
  {
    number: 2,
    title: "AI Structures & Preserves",
    description:
      "Civitas Lens extracts category, severity, and location into an authority-ready brief while keeping your original voice intact.",
    icon: Sparkles,
  },
  {
    number: 3,
    title: "Clustered & Resolved",
    description:
      "Nearby reports within 150m auto-group to amplify community impact. Track every department update in real time.",
    icon: ShieldCheck,
  },
];

const recentReports = [
  {
    id: "1",
    trackingRef: "CL-2026-NGP-00421",
    title: "Deep pothole causing traffic slowdown near school crossing",
    location: "Sitabuldi Square, Nagpur",
    timestamp: "18 mins ago",
    category: "Pothole",
    categoryKey: "pothole",
    status: "In Progress",
    statusStyle: "bg-brand-50 text-brand-700 border border-brand-200",
    statusDot: "bg-brand-500",
    upvotes: 34,
  },
  {
    id: "2",
    trackingRef: "CL-2026-NGP-00418",
    title: "Overflowing community waste bin beside morning vegetable market",
    location: "Dharampeth Colony, Nagpur",
    timestamp: "1 hour ago",
    category: "Garbage / Waste",
    categoryKey: "garbage",
    status: "Acknowledged",
    statusStyle: "bg-blue-50 text-blue-700 border border-blue-200",
    statusDot: "bg-blue-500",
    upvotes: 21,
  },
  {
    id: "3",
    trackingRef: "CL-2026-NGP-00412",
    title: "Three consecutive LED streetlights dark after 7 PM",
    location: "Sadar Bazaar, Nagpur",
    timestamp: "3 hours ago",
    category: "Streetlight",
    categoryKey: "streetlight",
    status: "Resolved",
    statusStyle: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    statusDot: "bg-emerald-500",
    upvotes: 19,
  },
  {
    id: "4",
    trackingRef: "CL-2026-NGP-00406",
    title: "Broken drinking water pipeline leaking steadily onto footpath",
    location: "Ramdaspeth, Nagpur",
    timestamp: "5 hours ago",
    category: "Water Leak",
    categoryKey: "water_leak",
    status: "In Progress",
    statusStyle: "bg-brand-50 text-brand-700 border border-brand-200",
    statusDot: "bg-brand-500",
    upvotes: 28,
  },
];

const citizenAvatars = [
  { initials: "U", bg: "bg-brand-500 text-white" },
  { initials: "R", bg: "bg-amber-600 text-white" },
  { initials: "M", bg: "bg-gray-900 text-white" },
  { initials: "P", bg: "bg-orange-400 text-white" },
];

export default function HomePage() {
  return (
    <>
      <Header />
      <main className="min-h-screen bg-cream-100 bg-watermark relative overflow-x-hidden">
        {/* Hero Section */}
        <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-14 sm:pb-20 lg:pt-18 lg:pb-22">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Column: Copy, CTAs, Social Proof */}
            <div className="lg:col-span-6 space-y-6 sm:space-y-7">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-50 border border-brand-200/80 text-brand-700 text-xs sm:text-sm font-medium shadow-sm">
                <span className="w-2 h-2 rounded-full bg-brand-500 animate-pulse" />
                <span>AI-Powered Civic Reporting</span>
              </div>

              <h1 className="font-heading text-4xl sm:text-5xl lg:text-[3.4rem] font-bold tracking-tight text-gray-900 leading-[1.12]">
                Every citizen has a voice.{" "}
                <span className="block sm:inline text-brand-500 italic font-semibold">
                  Make yours heard.
                </span>
              </h1>

              <p className="font-body text-base sm:text-lg text-gray-600 leading-relaxed max-w-xl">
                Report local issues like potholes, garbage, or broken
                streetlights in your preferred language — simply by speaking.
              </p>

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
                <Link
                  href="/report"
                  className="btn-primary group px-6 py-3.5 text-base shadow-md shadow-brand-500/20 hover:shadow-lg hover:shadow-brand-500/25 hover:-translate-y-0.5"
                >
                  <Mic className="w-5 h-5 transition-transform duration-200 group-hover:scale-110" />
                  <span>Report an Issue</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>

                <Link
                  href="/report?mode=text"
                  className="btn-secondary group px-6 py-3.5 text-base hover:border-brand-300 hover:bg-cream-50 hover:-translate-y-0.5 shadow-sm"
                >
                  <span className="w-6 h-6 rounded-full bg-brand-50 text-brand-500 flex items-center justify-center transition-colors duration-200 group-hover:bg-brand-100">
                    <Play className="w-3 h-3 fill-current ml-0.5" />
                  </span>
                  <span>Type a Report</span>
                </Link>
              </div>

              {/* Social Proof */}
              <div className="pt-2 flex flex-wrap items-center gap-4">
                <div className="flex -space-x-2.5">
                  {citizenAvatars.map((avatar, idx) => (
                    <div
                      key={idx}
                      className={`w-9 h-9 rounded-full ${avatar.bg} ring-2 ring-cream-100 flex items-center justify-center text-xs font-semibold shadow-sm`}
                      style={{ zIndex: citizenAvatars.length - idx }}
                    >
                      {avatar.initials}
                    </div>
                  ))}
                  <div className="w-9 h-9 rounded-full bg-cream-300 text-brand-700 ring-2 ring-cream-100 flex items-center justify-center text-[11px] font-bold shadow-sm">
                    +50k
                  </div>
                </div>
                <div className="text-sm text-gray-600">
                  <span className="font-semibold text-gray-900">
                    Trusted by 50,000+ citizens
                  </span>
                  <span className="block text-xs text-gray-500">
                    English, Hindi &amp; Marathi supported
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Theme Civic Illustration */}
            <div className="lg:col-span-6">
              <HeroCivicIllustration />
            </div>
          </div>
        </section>

        {/* Capability Highlights Strip */}
        <section className="relative z-10 border-y border-orange-100/90 bg-white/70 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                <AudioWaveform className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">Emotion Preserved</p>
                <p className="text-xs text-gray-500">
                  Urgency kept as metadata, never silenced
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">150m Smart Clustering</p>
                <p className="text-xs text-gray-500">
                  Duplicate neighbourhood reports auto-merge
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">Code-Mixed Ready</p>
                <p className="text-xs text-gray-500">
                  Hinglish, Marathi, Hindi &amp; English
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12">
            <span className="badge bg-brand-50 text-brand-600 border border-brand-200 mb-3">
              Simple 3-Step Process
            </span>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-gray-900">
              How It Works
            </h2>
            <p className="font-body text-gray-600 mt-3 text-sm sm:text-base">
              No long forms or bureaucratic jargon. Speak naturally and let AI
              prepare a clear civic ticket in seconds.
            </p>
          </div>

          <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            <div
              className="hidden md:block absolute top-14 left-[18%] right-[18%] h-0.5 bg-gradient-to-r from-brand-200 via-brand-400 to-brand-200 pointer-events-none"
              aria-hidden="true"
            />

            {howItWorksSteps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.number}
                  className="card group relative bg-white/95 backdrop-blur-sm hover:shadow-card-hover hover:border-brand-200 hover:-translate-y-1 transition-all duration-300 flex flex-col"
                >
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-11 h-11 rounded-full bg-brand-500 text-white font-heading font-bold text-lg flex items-center justify-center shadow-md shadow-brand-500/20 ring-4 ring-brand-50 transition-transform duration-300 group-hover:scale-110">
                      {step.number}
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-cream-200 border border-brand-100 flex items-center justify-center transition-colors duration-300 group-hover:bg-brand-50">
                      <Icon className="w-6 h-6 text-brand-500" />
                    </div>
                  </div>
                  <h3 className="font-heading text-xl font-bold text-gray-900 mb-2">
                    {step.title}
                  </h3>
                  <p className="font-body text-sm sm:text-[15px] text-gray-600 leading-relaxed">
                    {step.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Community Reports Section */}
        <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="badge bg-cream-300 text-brand-700 border border-brand-200/70 mb-2">
                Live Neighborhood Feed
              </span>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-gray-900">
                Recent Community Reports
              </h2>
              <p className="font-body text-gray-600 mt-2 text-sm sm:text-base">
                Real-time civic issues raised by citizens across local wards.
              </p>
            </div>

            <Link
              href="/track"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700 transition-colors group self-start sm:self-auto"
            >
              <span>Track by Reference ID</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </div>

          <div className="space-y-4">
            {recentReports.map((report) => (
              <Link
                key={report.id}
                href={`/track?ref=${report.trackingRef}`}
                className="card group flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 bg-white/95 hover:bg-white hover:shadow-card-hover hover:border-brand-200 hover:-translate-y-0.5 transition-all duration-200"
              >
                <div className="flex items-start sm:items-center gap-4 min-w-0">
                  <div className="w-14 h-14 rounded-2xl bg-cream-200 border border-orange-100 flex items-center justify-center shrink-0 group-hover:bg-brand-50 transition-colors">
                    <CategoryIcon
                      category={report.categoryKey}
                      className="w-6 h-6 text-brand-500"
                    />
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge bg-cream-200 text-gray-800 border border-gray-200/80">
                        {report.category}
                      </span>
                      <span className={`badge ${report.statusStyle}`}>
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${report.statusDot}`}
                        />
                        {report.status}
                      </span>
                      <span className="text-xs font-mono text-gray-400 hidden sm:inline">
                        {report.trackingRef}
                      </span>
                    </div>

                    <h3 className="font-heading text-base sm:text-lg font-semibold text-gray-900 group-hover:text-brand-600 transition-colors truncate sm:whitespace-normal">
                      {report.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-gray-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-brand-500 shrink-0" />
                        <span>{report.location}</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        <span>{report.timestamp}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100 shrink-0">
                  <span className="text-xs font-medium text-gray-600 bg-cream-100 px-3 py-1 rounded-lg border border-cream-300">
                    {report.upvotes} citizens verified
                  </span>
                  <span className="w-10 h-10 rounded-full bg-cream-200 text-gray-700 group-hover:bg-brand-500 group-hover:text-white flex items-center justify-center transition-all duration-200">
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Modern Editorial Footer */}
        <footer className="relative z-10 bg-gray-950 text-gray-300 mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8 space-y-10">
            {/* Top CTA Banner */}
            <div className="rounded-3xl bg-gradient-to-r from-brand-600 to-brand-500 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 shadow-xl">
              <div className="space-y-1.5">
                <h3 className="font-heading text-2xl sm:text-3xl font-bold text-white">
                  Spot something broken nearby?
                </h3>
                <p className="text-sm text-orange-100">
                  Speak naturally in your language — takes less than 15 seconds.
                </p>
              </div>
              <Link
                href="/report"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white text-brand-600 font-semibold text-sm hover:bg-cream-100 transition-colors shrink-0 shadow-sm"
              >
                <Mic className="w-4 h-4" />
                <span>Start Voice Report</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Footer Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-8 border-b border-gray-800">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2.5">
                  <CivitasLogo showText={false} size="sm" />
                  <span className="font-heading text-xl font-bold text-white">
                    Civitas Lens
                  </span>
                </div>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Speak naturally. Be understood better. Voice-first, multilingual
                  civic incident reporting that preserves citizen urgency.
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Citizen Portal
                </h4>
                <ul className="space-y-2 text-sm">
                  <li>
                    <Link href="/" className="hover:text-brand-400 transition-colors">
                      Home
                    </Link>
                  </li>
                  <li>
                    <Link href="/report" className="hover:text-brand-400 transition-colors">
                      Report an Issue
                    </Link>
                  </li>
                  <li>
                    <Link href="/track" className="hover:text-brand-400 transition-colors">
                      Track Report
                    </Link>
                  </li>
                  <li>
                    <Link href="/login" className="hover:text-brand-400 transition-colors">
                      Sign In
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Voice Languages
                </h4>
                <ul className="space-y-2 text-sm text-gray-400">
                  <li>English (en-IN)</li>
                  <li>Hindi (hi-IN)</li>
                  <li>Marathi (mr-IN)</li>
                  <li>Hinglish / Code-Mixed</li>
                </ul>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Powered By
                </h4>
                <div className="flex flex-wrap gap-2">
                  {["Next.js 15", "Gemini / Ollama", "Prisma + SQLite", "OpenStreetMap"].map(
                    (tech) => (
                      <span
                        key={tech}
                        className="px-2.5 py-1 rounded-lg bg-gray-900 border border-gray-800 text-xs text-gray-300"
                      >
                        {tech}
                      </span>
                    )
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Copyright Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
              <p>© {new Date().getFullYear()} Civitas Lens. All rights reserved.</p>
              <p>Built for the Scaler × Wispr Hackathon</p>
            </div>
          </div>
        </footer>
      </main>
    </>
  );
}
