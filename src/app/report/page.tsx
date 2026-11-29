"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Pause,
  Square,
  X,
  Pencil,
  AlertTriangle,
  Volume2,
  ArrowUp,
  Printer,
} from "lucide-react";
import Header from "@/components/layout/Header";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { VoiceLoader } from "@/components/ui/VoiceLoader";
import { CivicWatermark } from "@/components/ui/CivicWatermark";
import { PrintableReportModal } from "@/components/ui/PrintableReport";
import { useSpeechRecognition } from "@/lib/voice/useSpeechRecognition";
import { getCurrentUser } from "@/lib/auth/auth";
import {
  categoryLabels,
  type ExtractionResult,
  type FollowUpResult,
} from "@/lib/ai/schemas";

type LanguageName = "English" | "Hindi" | "Marathi";
type Step = "recording" | "followup" | "preview" | "success";

interface ChatMessage {
  id: string;
  role: "citizen" | "assistant";
  text: string;
  timestamp: string;
}

interface LocationState {
  lat: number;
  lng: number;
  address?: string;
}

type ReportData = Partial<ExtractionResult> & {
  needsManualReview?: boolean;
};

const LANGUAGE_CONFIG: Record<
  LanguageName,
  { speechLang: "en-IN" | "hi-IN" | "mr-IN"; code: "en" | "hi" | "mr"; label: string; greeting: string }
> = {
  English: {
    speechLang: "en-IN",
    code: "en",
    label: "English",
    greeting:
      "Namaste! Tell me what civic issue you're facing in your neighbourhood — you can speak naturally or type below.",
  },
  Hindi: {
    speechLang: "hi-IN",
    code: "hi",
    label: "हिन्दी (Hindi)",
    greeting:
      "नमस्ते! अपने इलाके की समस्या के बारे में बताएं — आप बोलकर या लिखकर अपनी बात साझा कर सकते हैं।",
  },
  Marathi: {
    speechLang: "mr-IN",
    code: "mr",
    label: "मराठी (Marathi)",
    greeting:
      "नमस्कार! तुमच्या परिसरातील नागरी समस्येबद्दल सांगा — तुम्ही बोलून किंवा टाइप करून माहिती देऊ शकता.",
  },
};

function getPriorityMeta(severity: number = 3) {
  if (severity >= 5) {
    return {
      label: "Critical Priority",
      badgeClass: "badge-severity-critical",
    };
  }
  if (severity === 4) {
    return {
      label: "High Priority",
      badgeClass: "badge-severity-high",
    };
  }
  if (severity === 3) {
    return {
      label: "Medium Priority",
      badgeClass: "badge-severity-medium",
    };
  }
  return {
    label: "Low Priority",
    badgeClass: "badge-severity-low",
  };
}

function formatNowTime(): string {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function ReportIssuePage() {
  const router = useRouter();
  const [language, setLanguage] = useState<LanguageName>("English");

  useEffect(() => {
    const u = getCurrentUser();
    if (!u) {
      router.replace("/login");
    } else if (u.role === "admin") {
      router.replace("/dashboard");
    }
  }, [router]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "greeting-1",
      role: "assistant",
      text: LANGUAGE_CONFIG.English.greeting,
      timestamp: formatNowTime(),
    },
  ]);
  const [textInput, setTextInput] = useState("");
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [location, setLocation] = useState<LocationState | null>(null);
  const [step, setStep] = useState<Step>("recording");

  const [questionsAsked, setQuestionsAsked] = useState(0);
  const [originalTexts, setOriginalTexts] = useState<string[]>([]);
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditingPreview, setIsEditingPreview] = useState(false);
  const [isSpeakingTTS, setIsSpeakingTTS] = useState(false);
  const [trackingRef, setTrackingRef] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [showPrintReport, setShowPrintReport] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Edit form draft state
  const [editDraft, setEditDraft] = useState({
    category: "other",
    subcategory: "",
    severity: 3,
    locationText: "",
    structuredDescription: "",
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const {
    transcript,
    interimTranscript,
    isListening,
    isSupported: isSpeechSupported,
    error: speechError,
    startListening,
    stopListening,
    pauseListening,
    resetTranscript,
    setTranscript,
  } = useSpeechRecognition({
    language: LANGUAGE_CONFIG[language].speechLang,
    continuous: true,
  });

  // Auto-scroll chat to latest message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isProcessingAI]);

  // Cleanup speechSynthesis on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Keep edit draft synced when reportData changes (unless actively editing)
  useEffect(() => {
    if (reportData && !isEditingPreview) {
      setEditDraft({
        category: reportData.category || "other",
        subcategory: reportData.subcategory || "",
        severity: reportData.severity ?? 3,
        locationText: reportData.locationText || location?.address || "",
        structuredDescription: reportData.structuredDescription || "",
      });
    }
  }, [reportData, location, isEditingPreview]);

  const handleLanguageChange = (newLang: LanguageName) => {
    setLanguage(newLang);
    // If conversation hasn't started yet (only initial greeting), update greeting to match chosen language
    if (messages.length === 1 && messages[0].id === "greeting-1") {
      setMessages([
        {
          id: "greeting-1",
          role: "assistant",
          text: LANGUAGE_CONFIG[newLang].greeting,
          timestamp: formatNowTime(),
        },
      ]);
    }
  };

  const appendMessage = useCallback((role: "citizen" | "assistant", text: string) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role,
        text,
        timestamp: formatNowTime(),
      },
    ]);
  }, []);

  const mergeFollowUpReport = (
    prev: ReportData | null,
    partial: Partial<ExtractionResult> | undefined
  ): ReportData => {
    const base: ReportData = prev ? { ...prev } : {};
    if (!partial) return base;

    const merged: ReportData = { ...base };
    (Object.keys(partial) as Array<keyof ExtractionResult>).forEach((key) => {
      const value = partial[key];
      if (value !== undefined && value !== null && value !== "") {
        // @ts-expect-error dynamic partial merge across union keys
        merged[key] = value;
      }
    });
    return merged;
  };

  const handleSendMessage = async (overrideText?: string) => {
    const combinedTranscript = `${transcript} ${interimTranscript}`.trim();
    const rawText = (overrideText ?? (textInput.trim() || combinedTranscript)).trim();

    if (!rawText || isProcessingAI) return;

    setStatusError(null);

    if (isListening) {
      stopListening();
    }

    // Clear active inputs
    setTextInput("");
    resetTranscript();

    appendMessage("citizen", rawText);
    const updatedOriginalTexts = [...originalTexts, rawText];
    setOriginalTexts(updatedOriginalTexts);

    const historyForApi = [
      ...messages.map((m) => ({ role: m.role, text: m.text })),
      { role: "citizen" as const, text: rawText },
    ];

    setIsProcessingAI(true);

    try {
      if (!reportData) {
        // Step 1: Extract structured report from initial complaint
        const extractRes = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript: rawText,
            lat: location?.lat,
            lng: location?.lng,
          }),
        });

        const extractJson = await extractRes.json();
        if (!extractRes.ok || !extractJson.success) {
          throw new Error("Could not analyze your report. Please try again.");
        }

        const extracted: ReportData = extractJson.data;
        if (!extracted.locationText && location?.address) {
          extracted.locationText = location.address;
        }
        setReportData(extracted);

        // Step 2: Check if follow-up questions are needed (with 10s timeout so preview is never stuck)
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 10000);
          const followupRes = await fetch("/api/followup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              currentReport: extracted,
              conversationHistory: historyForApi,
              questionsAsked: 0,
            }),
            signal: controller.signal,
          });
          clearTimeout(timeoutId);

          const followupJson = await followupRes.json();
          if (followupRes.ok && followupJson.success) {
            const followUp: FollowUpResult = followupJson.data;
            const merged = mergeFollowUpReport(extracted, followUp.updatedReport);
            setReportData(merged);

            if (!followUp.isComplete && followUp.question) {
              setQuestionsAsked(1);
              setStep("followup");
              appendMessage("assistant", followUp.question);
            } else {
              setStep("preview");
              appendMessage(
                "assistant",
                "Thank you! I have structured your report in the preview panel on the right. Please review, edit if needed, and click Confirm to submit."
              );
            }
          } else {
            setStep("preview");
            appendMessage(
              "assistant",
              "I've drafted your report on the right. Please check the location and details, then click Confirm to submit."
            );
          }
        } catch {
          setStep("preview");
          appendMessage(
            "assistant",
            "I've drafted your report on the right. Please review the details and click Confirm when ready."
          );
        }
      } else {
        // Subsequent turn: follow-up loop
        const followupRes = await fetch("/api/followup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentReport: reportData,
            conversationHistory: historyForApi,
            questionsAsked,
          }),
        });

        const followupJson = await followupRes.json();
        if (!followupRes.ok || !followupJson.success) {
          throw new Error("Could not process follow-up answer.");
        }

        const followUp: FollowUpResult = followupJson.data;
        const merged = mergeFollowUpReport(reportData, followUp.updatedReport);
        setReportData(merged);

        const nextCount = questionsAsked + 1;
        setQuestionsAsked(nextCount);

        if (!followUp.isComplete && followUp.question && nextCount <= 3) {
          setStep("followup");
          appendMessage("assistant", followUp.question);
        } else {
          setStep("preview");
          appendMessage(
            "assistant",
            "Got it, thank you! Your Report Preview is updated on the right. Review or edit anything you like, then press Confirm →."
          );
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setStatusError(msg);
      appendMessage(
        "assistant",
        "I had trouble connecting to the AI assistant just now. Please try sending again or edit the preview manually."
      );
    } finally {
      setIsProcessingAI(false);
    }
  };

  const handleStopRecording = () => {
    stopListening();
    const captured = `${transcript} ${interimTranscript}`.trim();
    if (captured) {
      setTextInput((prev) => (prev ? `${prev} ${captured}`.trim() : captured));
      resetTranscript();
    }
  };

  const handleCancelRecording = () => {
    stopListening();
    resetTranscript();
  };

  const handleMicToggle = () => {
    if (isListening) {
      handleStopRecording();
    } else {
      startListening();
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setStatusError(null);
    setIsUploadingPhoto(true);

    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Photo upload failed");
        }
        uploadedUrls.push(json.data.url);
      }

      setPhotos((prev) => [...prev, ...uploadedUrls]);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Failed to upload photo.");
    } finally {
      setIsUploadingPhoto(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUseLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatusError("Geolocation is not supported by your browser.");
      return;
    }

    setStatusError(null);
    setIsLocating(true);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        let address = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

        try {
          const res = await fetch(`/api/geocode?lat=${lat}&lng=${lng}`);
          const json = await res.json();
          if (res.ok && json.success && json.data?.address) {
            address = json.data.address;
          }
        } catch {
          // Keep coordinate fallback
        }

        setLocation({ lat, lng, address });
        setReportData((prev) =>
          prev
            ? {
                ...prev,
                locationText: prev.locationText || address,
              }
            : prev
        );
        setIsLocating(false);
      },
      (err) => {
        setIsLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setStatusError("Location permission denied. Please mention the area or landmark in chat.");
        } else {
          setStatusError("Unable to detect current location. You can type the landmark instead.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSaveEdit = () => {
    setReportData((prev) => ({
      ...(prev || {}),
      category: editDraft.category as ExtractionResult["category"],
      subcategory: editDraft.subcategory.trim() || null,
      severity: editDraft.severity,
      locationText: editDraft.locationText.trim() || null,
      structuredDescription: editDraft.structuredDescription.trim(),
    }));
    setIsEditingPreview(false);
  };

  const handleReadAloud = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setStatusError("Text-to-speech is not supported in this browser.");
      return;
    }

    if (isSpeakingTTS) {
      window.speechSynthesis.cancel();
      setIsSpeakingTTS(false);
      return;
    }

    const textToRead = reportData?.structuredDescription;
    if (!textToRead) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.lang = "en-IN";
    utterance.rate = 0.95;
    utterance.onend = () => setIsSpeakingTTS(false);
    utterance.onerror = () => setIsSpeakingTTS(false);

    setIsSpeakingTTS(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleConfirmReport = async () => {
    if (!reportData || isSubmitting) return;

    setStatusError(null);
    setIsSubmitting(true);

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setIsSpeakingTTS(false);
    }

    const combinedOriginal =
      originalTexts.join("\n").trim() || reportData.structuredDescription || "Civic issue report";

    const payload = {
      originalText: combinedOriginal,
      originalLanguage: LANGUAGE_CONFIG[language].code,
      translatedText: reportData.structuredDescription || null,
      category: reportData.category || "other",
      subcategory: reportData.subcategory ?? null,
      summary: reportData.citizenVoiceSummary || reportData.structuredDescription || null,
      structuredDescription: reportData.structuredDescription || combinedOriginal,
      structuredDescriptionHi: reportData.structuredDescriptionHi ?? null,
      structuredDescriptionMr: reportData.structuredDescriptionMr ?? null,
      citizenVoiceSummary: reportData.citizenVoiceSummary ?? null,
      locationText: reportData.locationText || location?.address || null,
      lat: location?.lat ?? null,
      lng: location?.lng ?? null,
      address: location?.address ?? null,
      durationText: reportData.durationText ?? null,
      severity: reportData.severity ?? 3,
      urgencyReason: reportData.urgencyReason ?? null,
      sentiment: reportData.sentiment ?? null,
      emotionTags: reportData.emotionTags ?? [],
      emotionIntensity: reportData.emotionIntensity ?? null,
      abusiveLanguage: reportData.abusiveLanguage ?? false,
      escalationFlag: reportData.escalationFlag ?? false,
      toneRewriteNote: reportData.toneRewriteNote ?? null,
      safetyRisk: reportData.safetyRisk ?? false,
      needsManualReview: reportData.needsManualReview ?? false,
      photoUrls: photos,
    };

    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error("Failed to submit report. Please try again.");
      }

      setTrackingRef(json.data.trackingRef);
      setStep("success");
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Failed to submit report.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyTrackingRef = async () => {
    if (!trackingRef) return;
    try {
      await navigator.clipboard.writeText(trackingRef);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2500);
    } catch {
      setStatusError("Could not copy automatically — please copy the reference ID manually.");
    }
  };

  const handleResetAll = () => {
    stopListening();
    resetTranscript();
    setTextInput("");
    setReportData(null);
    setPhotos([]);
    setLocation(null);
    setQuestionsAsked(0);
    setOriginalTexts([]);
    setTrackingRef(null);
    setCopiedRef(false);
    setIsEditingPreview(false);
    setStatusError(null);
    setStep("recording");
    setMessages([
      {
        id: "greeting-1",
        role: "assistant",
        text: LANGUAGE_CONFIG[language].greeting,
        timestamp: formatNowTime(),
      },
    ]);
  };

  const activeTranscriptPreview = `${transcript}${interimTranscript ? ` ${interimTranscript}` : ""}`.trim();
  const priorityMeta = getPriorityMeta(reportData?.severity ?? 3);
  const categoryKey = reportData?.category || "other";
  const issueTitle = reportData
    ? reportData.subcategory
      ? `${categoryLabels[categoryKey] || "Civic Issue"} — ${reportData.subcategory}`
      : categoryLabels[categoryKey] || "Civic Issue"
    : "";
  const formattedToday = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="min-h-screen bg-cream-100 flex flex-col">
      <Header />

      <main className="relative flex-1 overflow-hidden">
        <CivicWatermark variant="report" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {/* Back to Home */}
          <div className="mb-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-brand-600 transition-colors"
            >
              <span>←</span>
              <span>Back to Home</span>
            </Link>
          </div>

          {/* Page Title */}
          <div className="mb-8">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-bold text-gray-900 tracking-tight">
              Report an Issue
            </h1>
            <p className="mt-2 text-base sm:text-lg text-gray-600 font-body">
              Speak up. Let us know what&apos;s wrong in your neighbourhood.
            </p>
          </div>

          {/* Success Screen */}
          {step === "success" && trackingRef ? (
            <div className="max-w-2xl mx-auto card p-8 sm:p-10 text-center shadow-card-hover border-brand-100">
              <div className="w-16 h-16 mx-auto rounded-full bg-green-100 text-green-600 flex items-center justify-center mb-5">
                <svg className="w-9 h-9" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>

              <h2 className="text-2xl sm:text-3xl font-heading font-bold text-gray-900">
                Report Submitted Successfully
              </h2>
              <p className="mt-2 text-gray-600">
                Thank you for speaking up for your neighbourhood. Your complaint has been logged and routed for action.
              </p>

              {/* Tracking Reference Box */}
              <div className="mt-6 bg-cream-200 border border-brand-200 rounded-2xl p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  Your Tracking Reference
                </p>
                <div className="mt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <span className="text-2xl sm:text-3xl font-mono font-bold text-brand-700 tracking-wide">
                    {trackingRef}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyTrackingRef}
                    className="btn-secondary py-2 px-4 text-sm"
                  >
                    {copiedRef ? (
                      <>
                        <span className="text-green-600">✓</span>
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                          />
                        </svg>
                        <span>Copy Ref</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Quick Summary */}
              {reportData && (
                <div className="mt-6 text-left bg-cream-50 rounded-xl p-4 border border-gray-100 space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-gray-900">
                      <CategoryIcon category={categoryKey} className="w-4 h-4 text-brand-500" />
                      <span>{issueTitle}</span>
                    </span>
                    <span className={`${priorityMeta.badgeClass} inline-flex items-center gap-1`}>
                      <ArrowUp className="w-3 h-3" />
                      {priorityMeta.label}
                    </span>
                  </div>
                  {(reportData.locationText || location?.address) && (
                    <p className="text-gray-600 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-brand-500 shrink-0" />
                      <span>{reportData.locationText || location?.address}</span>
                    </p>
                  )}
                  <p className="text-gray-700">{reportData.structuredDescription}</p>
                  {photos.length > 0 && (
                    <div className="pt-2 flex flex-wrap gap-2">
                      {photos.map((url, idx) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={`${url}-${idx}`}
                          src={url}
                          alt={`Submitted evidence ${idx + 1}`}
                          className="w-24 h-20 object-cover rounded-lg border border-gray-200"
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowPrintReport(true)}
                  className="btn-secondary w-full sm:w-auto border-brand-200 text-brand-700 hover:bg-brand-50"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Report</span>
                </button>
                <Link href={`/track?ref=${encodeURIComponent(trackingRef)}`} className="btn-primary w-full sm:w-auto">
                  <span>Track Your Report</span>
                  <span>→</span>
                </Link>
                <button type="button" onClick={handleResetAll} className="btn-secondary w-full sm:w-auto">
                  Report Another Issue
                </button>
              </div>

              {showPrintReport && reportData && (
                <PrintableReportModal
                  onClose={() => setShowPrintReport(false)}
                  report={{
                    trackingRef,
                    category: reportData.category || "other",
                    subcategory: reportData.subcategory ?? null,
                    status: "RECEIVED",
                    severity: reportData.severity ?? 3,
                    locationText: reportData.locationText || location?.address || null,
                    durationText: reportData.durationText ?? null,
                    structuredDescription:
                      reportData.structuredDescription || originalTexts.join("\n"),
                    originalText: originalTexts.join("\n"),
                    emotionTags: reportData.emotionTags ?? [],
                    emotionIntensity: reportData.emotionIntensity ?? null,
                    urgencyReason: reportData.urgencyReason ?? null,
                    safetyRisk: reportData.safetyRisk ?? false,
                    abusiveLanguage: reportData.abusiveLanguage ?? false,
                    escalationFlag: reportData.escalationFlag ?? false,
                    photoUrls: photos,
                  }}
                />
              )}
            </div>
          ) : (
            /* TWO-COLUMN DESKTOP LAYOUT */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* LEFT COLUMN (WIDER): Chat-style conversation & voice interface */}
              <section className="lg:col-span-7 bg-white rounded-2xl shadow-card border border-gray-100 flex flex-col overflow-hidden">
                {/* Top Bar: Language Selector Pills */}
                <div className="px-5 py-4 border-b border-gray-100 bg-cream-50 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
                    <span className="text-sm font-semibold text-gray-800">
                      Civitas Voice Assistant
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5" role="group" aria-label="Select Language">
                    {(["English", "Hindi", "Marathi"] as LanguageName[]).map((langName) => {
                      const active = language === langName;
                      return (
                        <button
                          key={langName}
                          type="button"
                          onClick={() => handleLanguageChange(langName)}
                          className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all ${
                            active
                              ? "bg-brand-500 text-white shadow-sm"
                              : "bg-white text-gray-700 border border-gray-200 hover:bg-cream-200"
                          }`}
                        >
                          {langName}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Chat Messages Stream */}
                <div className="p-5 space-y-4 min-h-[280px] max-h-[380px] overflow-y-auto bg-cream-50/50">
                  {messages.map((msg) =>
                    msg.role === "citizen" ? (
                      <div key={msg.id} className="flex flex-col items-end">
                        <div className="chat-bubble-user bg-[#FFF3E6] text-gray-900 rounded-2xl rounded-br-sm px-4 py-3 shadow-sm">
                          <p className="text-sm sm:text-base leading-relaxed whitespace-pre-wrap">
                            {msg.text}
                          </p>
                        </div>
                        <span className="mt-1 text-[11px] text-gray-400 pr-1">{msg.timestamp}</span>
                      </div>
                    ) : (
                      <div key={msg.id} className="flex items-start gap-3">
                        {/* AI Avatar */}
                        <div
                          className="w-9 h-9 rounded-full bg-brand-500 text-white flex items-center justify-center shrink-0 shadow-sm text-sm font-semibold"
                          aria-hidden="true"
                        >
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z"
                            />
                          </svg>
                        </div>
                        <div className="flex flex-col items-start flex-1">
                          <div className="chat-bubble-ai bg-white text-gray-900 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm border border-gray-100">
                            <p className="text-sm sm:text-base leading-relaxed whitespace-pre-wrap">
                              {msg.text}
                            </p>
                          </div>
                          <span className="mt-1 text-[11px] text-gray-400 pl-1">{msg.timestamp}</span>
                        </div>
                      </div>
                    )
                  )}

                  {isProcessingAI && (
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-full bg-brand-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                        <span className="animate-pulse text-xs font-bold">AI</span>
                      </div>
                      <div className="chat-bubble-ai bg-white px-4 py-3 rounded-2xl rounded-bl-sm shadow-sm border border-gray-100">
                        <div className="flex items-center gap-3 py-0.5">
                          <VoiceLoader size="sm" />
                          <span className="text-xs text-gray-500">Understanding your report...</span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div ref={chatEndRef} />
                </div>

                {/* Voice Recording Area */}
                <div className="px-5 py-5 border-t border-gray-100 bg-white">
                  <div className="bg-cream-100 border border-brand-100 rounded-2xl p-4 sm:p-5 flex flex-col items-center">
                    {/* Waveform Visualization & Large Circular Mic Button */}
                    <div className="flex items-center justify-center gap-4 sm:gap-6 w-full">
                      {/* Left Waveform Bars */}
                      <div className="flex items-center gap-1 h-10" aria-hidden="true">
                        {[16, 28, 20, 34, 24, 14].map((h, idx) => (
                          <span
                            key={`wl-${idx}`}
                            className={`w-1.5 rounded-full transition-all duration-300 ${
                              isListening
                                ? "bg-brand-500 animate-pulse"
                                : "bg-brand-200"
                            }`}
                            style={{
                              height: isListening ? `${h}px` : `${Math.max(8, Math.floor(h * 0.4))}px`,
                              animationDelay: `${idx * 100}ms`,
                            }}
                          />
                        ))}
                      </div>

                      {/* Large Circular Mic Button */}
                      <button
                        type="button"
                        onClick={handleMicToggle}
                        aria-label={isListening ? "Stop voice recording" : "Start voice recording"}
                        className={isListening ? "mic-button-active" : "mic-button"}
                      >
                        <svg className="w-7 h-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z"
                          />
                        </svg>
                      </button>

                      {/* Right Waveform Bars */}
                      <div className="flex items-center gap-1 h-10" aria-hidden="true">
                        {[14, 24, 34, 20, 28, 16].map((h, idx) => (
                          <span
                            key={`wr-${idx}`}
                            className={`w-1.5 rounded-full transition-all duration-300 ${
                              isListening
                                ? "bg-brand-500 animate-pulse"
                                : "bg-brand-200"
                            }`}
                            style={{
                              height: isListening ? `${h}px` : `${Math.max(8, Math.floor(h * 0.4))}px`,
                              animationDelay: `${idx * 120}ms`,
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Listening indicator */}
                    <div className="mt-3 min-h-[20px] flex items-center justify-center">
                      {isListening ? (
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-600">
                          <span className="w-2 h-2 rounded-full bg-red-600 animate-ping" />
                          <span>● Listening...</span>
                        </span>
                      ) : (
                        <span className="text-xs text-gray-500">
                          {isSpeechSupported
                            ? `Tap the microphone to speak in ${language}`
                            : "Voice works best in Chrome/Edge — you can type below anytime"}
                        </span>
                      )}
                    </div>

                    {/* Transcript Preview Bar */}
                    {(activeTranscriptPreview || isListening) && (
                      <div className="mt-3 w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 flex items-center justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <span className="text-xs font-medium text-brand-600 mr-2">Transcript:</span>
                          {activeTranscriptPreview ? (
                            <span>
                              {transcript}
                              {interimTranscript && (
                                <span className="text-gray-400 italic"> {interimTranscript}</span>
                              )}
                            </span>
                          ) : (
                            <span className="text-gray-400 italic">Waiting for speech...</span>
                          )}
                        </div>
                        {activeTranscriptPreview && (
                          <button
                            type="button"
                            onClick={() => handleSendMessage(activeTranscriptPreview)}
                            disabled={isProcessingAI}
                            className="text-xs font-semibold text-brand-600 hover:text-brand-700 shrink-0"
                          >
                            Send ↵
                          </button>
                        )}
                      </div>
                    )}

                    {/* Control Buttons: Pause, Stop, Cancel */}
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={pauseListening}
                        disabled={!isListening}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-gray-300 bg-white text-gray-700 text-xs sm:text-sm font-medium hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleStopRecording}
                        disabled={!isListening && !activeTranscriptPreview}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-brand-300 bg-white text-brand-700 text-xs sm:text-sm font-medium hover:bg-brand-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Stop</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelRecording}
                        disabled={!isListening && !activeTranscriptPreview}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-red-200 bg-white text-red-600 text-xs sm:text-sm font-medium hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Cancel</span>
                      </button>
                    </div>
                  </div>

                  {/* Error / Speech Notice */}
                  {(speechError || statusError) && (
                    <div className="mt-3 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 flex items-center justify-between gap-2">
                      <span>{statusError || speechError}</span>
                      <button
                        type="button"
                        onClick={() => setStatusError(null)}
                        className="text-red-500 hover:text-red-700 font-bold"
                        aria-label="Dismiss error"
                      >
                        ×
                      </button>
                    </div>
                  )}

                  {/* Attached Photos & Detected Location Pills */}
                  {(photos.length > 0 || location) && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {location && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 border border-brand-200 text-xs text-brand-800">
                          <MapPin className="w-3.5 h-3.5 text-brand-500 shrink-0" />
                          <span className="truncate max-w-[220px]">
                            {location.address || `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setLocation(null)}
                            className="ml-1 text-brand-600 hover:text-brand-900 font-bold"
                            aria-label="Remove location"
                          >
                            ×
                          </button>
                        </span>
                      )}

                      {photos.map((url, idx) => (
                        <div
                          key={`${url}-${idx}`}
                          className="relative group inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full bg-cream-200 border border-gray-200 text-xs text-gray-700"
                        >
                          <img
                            src={url}
                            alt={`Attached issue ${idx + 1}`}
                            className="w-5 h-5 rounded-full object-cover"
                          />
                          <span>Photo {idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(idx)}
                            className="text-gray-500 hover:text-red-600 font-bold"
                            aria-label={`Remove photo ${idx + 1}`}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Bottom Bar: Attach Photo, Use Current Location, Text Input, Orange Send Button */}
                  <div className="mt-4 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingPhoto}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 text-xs sm:text-sm font-medium hover:bg-cream-200 transition-colors disabled:opacity-50"
                      >
                        {/* Camera Icon */}
                        <svg className="w-4 h-4 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                          />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span>{isUploadingPhoto ? "Uploading..." : "Attach Photo"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleUseLocation}
                        disabled={isLocating}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-gray-700 text-xs sm:text-sm font-medium hover:bg-cream-200 transition-colors disabled:opacity-50"
                      >
                        {/* Pin Icon */}
                        <svg className="w-4 h-4 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                          />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span>{isLocating ? "Detecting GPS..." : "Use Current Location"}</span>
                      </button>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSendMessage();
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={textInput}
                        onChange={(e) => {
                          setTextInput(e.target.value);
                          if (!e.target.value && transcript) {
                            setTranscript("");
                          }
                        }}
                        placeholder={`Type your issue in ${language}...`}
                        className="input-field flex-1 py-3"
                        disabled={isProcessingAI}
                      />
                      <button
                        type="submit"
                        disabled={isProcessingAI || (!textInput.trim() && !activeTranscriptPreview)}
                        aria-label="Send message"
                        className="w-12 h-12 rounded-xl bg-brand-500 text-white flex items-center justify-center hover:bg-brand-600 active:scale-95 transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                      >
                        {/* Arrow Icon */}
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-7-7l7 7-7 7" />
                        </svg>
                      </button>
                    </form>
                  </div>
                </div>
              </section>

              {/* RIGHT COLUMN: Report Preview Card */}
              <aside className="lg:col-span-5">
                <div className="card sticky top-24 border-gray-100 shadow-card">
                  {/* Card Header */}
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-gray-100">
                    <div>
                      <h2 className="text-xl font-heading font-bold text-gray-900">
                        Report Preview
                      </h2>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {reportData
                          ? "Structured summary ready for authorities"
                          : "Live preview appears as you describe the issue"}
                      </p>
                    </div>

                    {reportData && (
                      <button
                        type="button"
                        onClick={() => setIsEditingPreview((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs sm:text-sm font-medium text-gray-700 hover:bg-cream-200 transition-colors"
                      >
                        {isEditingPreview ? (
                          <span>Cancel</span>
                        ) : (
                          <>
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Loading Skeleton or Empty Preview State */}
                  {!reportData && isProcessingAI ? (
                    <div className="pt-5 space-y-4 animate-pulse" aria-label="Generating report preview">
                      <div className="w-full h-36 rounded-2xl bg-cream-200" />
                      <div className="flex items-center justify-between">
                        <div className="h-6 w-28 rounded-full bg-cream-300" />
                        <div className="h-6 w-24 rounded-full bg-cream-200" />
                      </div>
                      <div className="h-6 w-3/4 rounded-lg bg-cream-300" />
                      <div className="h-10 w-full rounded-xl bg-cream-200" />
                      <div className="space-y-2 pt-2">
                        <div className="h-3.5 w-full rounded bg-cream-200" />
                        <div className="h-3.5 w-5/6 rounded bg-cream-200" />
                        <div className="h-3.5 w-2/3 rounded bg-cream-200" />
                      </div>
                      <div className="h-12 w-full rounded-xl bg-cream-300 mt-4" />
                    </div>
                  ) : !reportData ? (
                    <div className="py-10 text-center space-y-4">
                      {photos.length > 0 ? (
                        <div className="rounded-xl overflow-hidden border border-gray-100">
                          <img
                            src={photos[0]}
                            alt="Uploaded issue preview"
                            className="w-full h-48 object-cover rounded-xl"
                          />
                        </div>
                      ) : (
                        <div className="w-16 h-16 mx-auto rounded-2xl bg-cream-200 text-brand-500 flex items-center justify-center">
                          <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                          </svg>
                        </div>
                      )}

                      <div>
                        <p className="text-sm font-medium text-gray-800">
                          Speak or type your issue in the chat
                        </p>
                        <p className="text-xs text-gray-500 mt-1 max-w-xs mx-auto">
                          Civitas Lens will automatically extract the category, severity, location, and write a clean official report here.
                        </p>
                      </div>

                      {location && (
                        <div className="inline-flex items-center gap-1.5 text-xs text-gray-600 bg-cream-200 px-3 py-1.5 rounded-full">
                          <MapPin className="w-3.5 h-3.5 text-brand-500 shrink-0" />
                          <span>{location.address}</span>
                        </div>
                      )}
                    </div>
                  ) : isEditingPreview ? (
                    /* Edit Mode */
                    <div className="pt-4 space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">
                          Issue Category
                        </label>
                        <select
                          value={editDraft.category}
                          onChange={(e) => setEditDraft((d) => ({ ...d, category: e.target.value }))}
                          className="input-field py-2 text-sm"
                        >
                          {Object.entries(categoryLabels).map(([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">
                          Specific Issue Title (optional)
                        </label>
                        <input
                          type="text"
                          value={editDraft.subcategory}
                          onChange={(e) => setEditDraft((d) => ({ ...d, subcategory: e.target.value }))}
                          placeholder="e.g., Deep pothole near school gate"
                          className="input-field py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">
                          Priority Level ({editDraft.severity}/5)
                        </label>
                        <select
                          value={editDraft.severity}
                          onChange={(e) =>
                            setEditDraft((d) => ({ ...d, severity: Number(e.target.value) }))
                          }
                          className="input-field py-2 text-sm"
                        >
                          <option value={1}>1 — Low (Minor inconvenience)</option>
                          <option value={2}>2 — Low-Medium</option>
                          <option value={3}>3 — Medium Priority</option>
                          <option value={4}>4 — High Priority</option>
                          <option value={5}>5 — Critical / Safety Emergency</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">
                          Location / Landmark
                        </label>
                        <input
                          type="text"
                          value={editDraft.locationText}
                          onChange={(e) => setEditDraft((d) => ({ ...d, locationText: e.target.value }))}
                          placeholder="Street, area, or nearby landmark"
                          className="input-field py-2 text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-600 mb-1">
                          Official Description
                        </label>
                        <textarea
                          rows={4}
                          value={editDraft.structuredDescription}
                          onChange={(e) =>
                            setEditDraft((d) => ({ ...d, structuredDescription: e.target.value }))
                          }
                          className="input-field py-2 text-sm"
                        />
                      </div>

                      <div className="flex gap-2">
                        <button type="button" onClick={handleSaveEdit} className="btn-primary flex-1 py-2.5 text-sm">
                          Save Changes
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingPreview(false)}
                          className="btn-secondary py-2.5 text-sm"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Preview Display Mode */
                    <div className="pt-4 space-y-4">
                      {/* Large Rounded Photo Preview */}
                      {photos.length > 0 ? (
                        <div className="space-y-2">
                          <img
                            src={photos[0]}
                            alt="Reported issue"
                            className="w-full h-48 object-cover rounded-2xl border border-gray-100"
                          />
                          {photos.length > 1 && (
                            <div className="flex gap-2 overflow-x-auto pb-1">
                              {photos.slice(1).map((url, idx) => (
                                <img
                                  key={`${url}-${idx}`}
                                  src={url}
                                  alt={`Issue attachment ${idx + 2}`}
                                  className="w-16 h-16 rounded-xl object-cover border border-gray-100 shrink-0"
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full h-32 rounded-2xl border-2 border-dashed border-gray-200 bg-cream-50 hover:border-brand-300 hover:bg-cream-200 transition-colors flex flex-col items-center justify-center gap-1 text-gray-500"
                        >
                          <svg className="w-6 h-6 text-brand-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                            />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          <span className="text-xs font-medium">Add a photo of the issue (optional)</span>
                        </button>
                      )}

                      {/* Issue Title & Priority Badge */}
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className={`${priorityMeta.badgeClass} inline-flex items-center gap-1`}>
                            <ArrowUp className="w-3 h-3" />
                            {priorityMeta.label}
                          </span>
                          {reportData.safetyRisk && (
                            <span className="badge bg-red-50 text-red-700 border border-red-200 inline-flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Safety Risk
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold text-gray-900 font-body flex items-center gap-2">
                          <CategoryIcon category={categoryKey} className="w-5 h-5 text-brand-500 shrink-0" />
                          <span>{issueTitle}</span>
                        </h3>
                      </div>

                      {/* Location with Pin Icon */}
                      <div className="flex items-start gap-2 text-sm text-gray-700 bg-cream-100 rounded-xl px-3.5 py-2.5">
                        <svg
                          className="w-4 h-4 text-brand-500 mt-0.5 shrink-0"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                          />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span className="flex-1">
                          {reportData.locationText || location?.address || (
                            <span className="text-gray-400 italic">
                              Location not specified yet — mention in chat or use GPS
                            </span>
                          )}
                        </span>
                      </div>

                      {/* Structured Description + TTS Read-back */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                            Description
                          </span>
                          <button
                            type="button"
                            onClick={handleReadAloud}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 hover:text-brand-700"
                          >
                            {isSpeakingTTS ? (
                              <>
                                <Square className="w-3.5 h-3.5 fill-current" />
                                <span>Stop Audio</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5" />
                                <span>Read Aloud</span>
                              </>
                            )}
                          </button>
                        </div>
                        <p className="text-sm text-gray-700 leading-relaxed bg-cream-50 rounded-xl p-3.5 border border-gray-100">
                          {reportData.structuredDescription}
                        </p>
                        {reportData.toneRewriteNote && (
                          <p className="text-[11px] text-gray-500 italic">
                            Note: {reportData.toneRewriteNote}
                          </p>
                        )}
                      </div>

                      {/* Reported On Date */}
                      <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-100">
                        <span>Reported On</span>
                        <span className="font-medium text-gray-700">{formattedToday}</span>
                      </div>

                      {/* Confirm Button - never blocked by background follow-up */}
                      <button
                        type="button"
                        onClick={handleConfirmReport}
                        disabled={isSubmitting}
                        className="btn-primary w-full py-3.5 text-base font-semibold"
                      >
                        {isSubmitting ? "Submitting Report..." : "Confirm →"}
                      </button>
                    </div>
                  )}
                </div>
              </aside>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
