import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { motion } from "framer-motion";

import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  MapPin,
  PackageCheck,
  Search,
  Sparkles,
  Truck,
} from "lucide-react";

import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import { useAuth } from "@/context/AuthContext";
import BottomNav from "@/components/BottomNav";
import { apiJson } from "@/lib/api";


type TrackingActivity = {
  activity?: string;
  location?: string;
  date?: string;
  status?: string;
};

interface ApiTrackingActivity {
  activity?: unknown;
  location?: unknown;
  date?: unknown;
  at?: unknown;
  status?: unknown;
}

interface ApiTrackingOrder {
  awb_code?: unknown;
  awb?: unknown;
  order_number?: unknown;
  courier_name?: unknown;
  courier?: unknown;
  shiprocket_status?: unknown;
  shiprocket_raw_status?: unknown;
  status?: unknown;
  current_location?: unknown;
  tracking_location?: unknown;
  estimated_delivery?: unknown;
  last_tracking_update?: unknown;
  updated_at?: unknown;
  tracking_history?: ApiTrackingActivity[];
  status_history?: ApiTrackingActivity[];
}

type TrackingResult = {
  success: boolean;
  order_number?: string;
  awb_code: string;
  courier_name?: string;
  status?: string;
  current_status?: string;
  current_location?: string;
  estimated_delivery?: string;
  last_update?: string;
  activities?: TrackingActivity[];
};


const stages = [
  { key: "awb_assigned", label: "AWB Assigned" },
  { key: "picked_up", label: "Picked Up" },
  { key: "in_transit", label: "In Transit" },
  { key: "reached_destination", label: "Destination Hub" },
  { key: "out_for_delivery", label: "Out for Delivery" },
  { key: "delivered", label: "Delivered" },
] as const;


function normalizeStage(status?: string) {
  const value = String(status || "").trim().toLowerCase().replace(/[_-]+/g, " ");
  if (value.includes("delivered")) return "delivered";
  if (value.includes("out for delivery") || value === "ofd") return "out_for_delivery";
  if (value.includes("destination") || value.includes("reached hub")) return "reached_destination";
  if (value.includes("transit") || value === "shipped" || value.includes("in transit")) return "in_transit";
  if (value.includes("picked") || value.includes("pickup done") || value === "pickup") return "picked_up";
  return "awb_assigned";
}


export default function TrackOrder() {
  const navigate = useNavigate();

  const [searchParams] =
    useSearchParams();

  const { user } = useAuth();

  const [awb, setAwb] =
    useState(
      searchParams.get("awb") ||
        ""
    );

  const [
    tracking,
    setTracking,
  ] =
    useState<TrackingResult | null>(
      null
    );

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");




  useEffect(() => {
    if (!user) {
      navigate(
        "/login",
        {
          replace: true,
        }
      );
    }
  }, [user, navigate]);


  const loadTracking =
    useCallback(
      async (
        requestedAwb?: string,
        silent = false
      ) => {
        const value = String(
          requestedAwb || awb
        ).trim();

        if (!value) {
          if (!silent) {
            setError(
              "Enter your AWB number."
            );
          }

          return;
        }

        try {
          const orders = await apiJson<ApiTrackingOrder[]>("/orders/mine");
        if (!Array.isArray(orders)) {
          throw new Error("Unable to load your order history.");
        }

        const normalizedValue = value.trim().toLowerCase();
        const order = orders.find((item) =>
          [
            item.awb_code,
            item.awb,
            item.order_number,
          ].some((candidate) =>
            String(candidate || "").trim().toLowerCase() === normalizedValue
          )
        );

        if (!order) {
          throw new Error("No matching shipment was found in your account. Check the AWB or order number.");
        }

        const trackingEvents = Array.isArray(order.tracking_history) ? order.tracking_history : [];
        const orderEvents = Array.isArray(order.status_history) ? order.status_history : [];
        const seenEvents = new Set<string>();
        const events = [...trackingEvents, ...orderEvents]
          .filter((event: ApiTrackingActivity) => {
            const key = [
              String(event.status || event.activity || ""),
              String(event.date || event.at || ""),
              String(event.location || ""),
            ].join("|");
            if (seenEvents.has(key)) return false;
            seenEvents.add(key);
            return true;
          })
          .sort((a: ApiTrackingActivity, b: ApiTrackingActivity) => {
            const aTime = new Date(String(a.date || a.at || "")).getTime() || 0;
            const bTime = new Date(String(b.date || b.at || "")).getTime() || 0;
            return bTime - aTime;
          });

        const currentStatus = String(order.shiprocket_status || order.status || "");
        setTracking({
          success: true,
          order_number: String(order.order_number || ""),
          awb_code: String(order.awb_code || order.awb || value),
          courier_name: String(order.courier_name || order.courier || ""),
          status: currentStatus,
          current_status: String(order.shiprocket_raw_status || currentStatus),
          current_location: String(order.current_location || order.tracking_location || ""),
          estimated_delivery: String(order.estimated_delivery || ""),
          last_update: String(order.last_tracking_update || order.updated_at || ""),
          activities: events.slice(0, 50).map((event: ApiTrackingActivity) => ({
            activity: String(event.activity || event.status || "Order update"),
            location: String(event.location || ""),
            date: String(event.date || event.at || ""),
            status: String(event.status || ""),
          })),
        });
        setAwb(value);
        } catch (err) {
          if (!silent) {
            setTracking(null);

            setError(
              err instanceof Error
                ? err.message
                : "Unable to track shipment."
            );
          }
        } finally {
          if (!silent) {
            setLoading(false);
          }
        }
      },
      [
        awb,
        navigate,
      ]
    );


  useEffect(() => {
    const initialAwb =
      searchParams.get("awb");

    if (initialAwb) {
      void loadTracking(
        initialAwb
      );
    }
  }, [
    searchParams,
    loadTracking,
  ]);


  useEffect(() => {
    if (
      !tracking?.awb_code ||
      tracking.status ===
        "delivered"
    ) {
      return;
    }

    const interval =
      window.setInterval(
        () => {
          void loadTracking(
            tracking.awb_code,
            true
          );
        },
        30000
      );

    return () => {
      window.clearInterval(
        interval
      );
    };
  }, [
    tracking?.awb_code,
    tracking?.status,
    loadTracking,
  ]);


  const currentStage =
    normalizeStage(
      tracking?.current_status ||
        tracking?.status
    );


  const currentIndex =
    stages.findIndex(
      (stage) =>
        stage.key ===
        currentStage
    );


  const progress =
    useMemo(() => {
      if (
        currentIndex < 0
      ) {
        return 0;
      }

      return (
        (currentIndex /
          (stages.length - 1)) *
        100
      );
    }, [currentIndex]);


  if (!user) {
    return null;
  }


  return (
    <div className="premium-page min-h-screen bg-[#f8f7f1] pb-28">
      <header className="gradient-brand safe-top rounded-b-[2rem] px-4 pb-7 pt-3">
        <div className="flex items-center gap-3">
          <motion.button
            whileTap={{
              scale: 0.9,
            }}
            type="button"
            onClick={() =>
              navigate(-1)
            }
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white"
          >
            <ArrowLeft className="h-5 w-5" />
          </motion.button>

          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#e5c877]">
              Shiprocket live tracking
            </p>

            <h1 className="font-display text-2xl font-bold text-white">
              Track Shipment
            </h1>
          </div>
        </div>

        <div className="mt-5 rounded-[1.5rem] border border-white/15 bg-white/10 p-3 backdrop-blur-xl">
          <p className="mb-2 text-[9px] uppercase tracking-wider text-white/55">
            Enter AWB number
          </p>

          <div className="flex gap-2">
            <input
              value={awb}
              onChange={(event) => {
                setAwb(
                  event.target.value
                );
              }}
              placeholder="Example: 1234567890"
              className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-white/15 bg-white/95 px-4 text-sm text-[#293a30] outline-none"
            />

            <motion.button
              whileTap={{
                scale: 0.94,
              }}
              type="button"
              disabled={loading}
              onClick={() =>
                void loadTracking()
              }
              className="flex min-h-[48px] items-center gap-2 rounded-xl bg-[#e2c36f] px-4 text-xs font-bold text-[#29402f] disabled:opacity-60"
            >
              <Search className="h-4 w-4" />

              {loading
                ? "Tracking..."
                : "Track"}
            </motion.button>
          </div>
        </div>
      </header>

      <main className="px-4 pt-5">
        {error && (
          <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-xs text-red-600">
            {error}
          </div>
        )}

        {!tracking &&
          !error && (
            <div className="rounded-[1.8rem] border border-white bg-white p-8 text-center shadow-sm">
              <Truck className="mx-auto h-10 w-10 text-[#39764d]" />

              <h2 className="mt-4 font-display text-xl font-bold text-[#293a30]">
                Enter your AWB
              </h2>

              <p className="mt-2 text-xs leading-5 text-[#7d877f]">
                Your AWB becomes available after the courier is assigned to your shipment.
              </p>
            </div>
          )}

        {tracking && (
          <>
            <section className="rounded-[1.8rem] border border-white bg-white/90 p-4 shadow-[0_14px_40px_rgba(38,72,50,0.07)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[9px] uppercase tracking-wider text-[#8a938d]">
                    AWB
                  </p>

                  <p className="mt-1 text-sm font-bold text-[#293a30]">
                    {tracking.awb_code}
                  </p>
                </div>

                <span className="rounded-full bg-[#edf4ec] px-3 py-1.5 text-[9px] font-bold uppercase text-[#39764d]">
                  {tracking.current_status ||
                    tracking.status ||
                    "Tracking"}
                </span>
              </div>

              {tracking.courier_name && (
                <p className="mt-3 text-xs text-[#6f7b73]">
                  Courier:{" "}
                  <span className="font-semibold text-[#31453a]">
                    {tracking.courier_name}
                  </span>
                </p>
              )}
            </section>

            <section className="mt-5 overflow-hidden rounded-[1.9rem] border border-white bg-white/90 p-4 shadow-[0_14px_40px_rgba(38,72,50,0.07)]">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#b57d26]" />

                <h2 className="font-display text-xl font-bold text-[#293a30]">
                  Delivery Journey
                </h2>
              </div>

              <div className="relative mt-5 h-40 overflow-hidden rounded-[1.5rem] bg-gradient-to-b from-[#eaf4ea] to-[#f7f0dd]">
                <div className="absolute bottom-7 left-5 right-5 h-1 rounded-full bg-[#c8cbbf]" />

                <div
                  className="absolute bottom-7 left-5 h-1 rounded-full bg-[#39764d]"
                  style={{
                    width:
                      `calc((100% - 40px) * ${
                        progress / 100
                      })`,
                  }}
                />

                <div className="absolute bottom-8 left-4 h-12 w-14 rounded-t-2xl bg-[#dce8db]" />

                <div className="absolute bottom-8 right-4 h-14 w-12 rounded-t-[1.2rem] bg-[#ead8b6]" />

                <motion.div
                  animate={{
                    left:
                      `calc(20px + (100% - 88px) * ${
                        progress / 100
                      })`,
                  }}
                  transition={{
                    type: "spring",
                    stiffness: 70,
                    damping: 17,
                  }}
                  className="absolute bottom-[29px]"
                >
                  <motion.div
                    animate={
                      currentStage !==
                      "delivered"
                        ? {
                            y: [
                              0,
                              -2,
                              0,
                            ],
                          }
                        : {
                            scale: [
                              1,
                              1.08,
                              1,
                            ],
                          }
                    }
                    transition={{
                      duration: 0.9,
                      repeat:
                        currentStage ===
                        "delivered"
                          ? 0
                          : Infinity,
                    }}
                    className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1f5b3a] text-white shadow-lg"
                  >
                    <Truck className="h-6 w-6" />
                  </motion.div>
                </motion.div>

                <div className="absolute left-4 top-4 rounded-full bg-white/85 px-3 py-1.5 text-[9px] font-semibold text-[#39764d]">
                  Pickup
                </div>

                <div className="absolute right-4 top-4 rounded-full bg-white/85 px-3 py-1.5 text-[9px] font-semibold text-[#39764d]">
                  Delivery
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-[#f5f7f3] p-3">
                  <MapPin className="h-4 w-4 text-[#39764d]" />

                  <p className="mt-2 text-[9px] uppercase tracking-wider text-[#929b94]">
                    Current location
                  </p>

                  <p className="mt-1 text-xs font-semibold text-[#31453a]">
                    {tracking.current_location ||
                      "Location update pending"}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#fff7e8] p-3">
                  <Clock3 className="h-4 w-4 text-[#b57d26]" />

                  <p className="mt-2 text-[9px] uppercase tracking-wider text-[#929b94]">
                    Expected delivery
                  </p>

                  <p className="mt-1 text-xs font-semibold text-[#31453a]">
                    {tracking.estimated_delivery ||
                      "ETA pending"}
                  </p>
                </div>
              </div>
            </section>

            <section className="mt-5 rounded-[1.9rem] border border-white bg-white/90 p-4 shadow-[0_14px_40px_rgba(38,72,50,0.07)]">
              <h2 className="font-display text-xl font-bold text-[#293a30]">
                Shipment Timeline
              </h2>

              <div className="mt-5">
                {stages.map(
                  (
                    stage,
                    index
                  ) => {
                    const done =
                      index <=
                      currentIndex;

                    const current =
                      index ===
                      currentIndex;

                    return (
                      <div
                        key={
                          stage.key
                        }
                        className="relative flex gap-3 pb-5 last:pb-0"
                      >
                        {index <
                          stages.length -
                            1 && (
                          <div
                            className={`absolute left-[17px] top-9 h-[calc(100%-20px)] w-[2px] ${
                              index <
                              currentIndex
                                ? "bg-[#39764d]"
                                : "bg-[#dfe5de]"
                            }`}
                          />
                        )}

                        <div
                          className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            done
                              ? "bg-[#39764d] text-white"
                              : "bg-[#eef2ed] text-[#9ca49f]"
                          }`}
                        >
                          {done ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            <PackageCheck className="h-4 w-4" />
                          )}
                        </div>

                        <div className="pt-1">
                          <p
                            className={`text-sm font-semibold ${
                              done
                                ? "text-[#31453a]"
                                : "text-[#9aa19c]"
                            }`}
                          >
                            {
                              stage.label
                            }
                          </p>

                          <p className="mt-1 text-[10px] text-[#8a938d]">
                            {current
                              ? "Current shipment stage"
                              : done
                              ? "Completed"
                              : "Waiting"}
                          </p>
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            </section>

            {tracking.activities &&
              tracking.activities.length >
                0 && (
                <section className="mt-5 rounded-[1.9rem] border border-white bg-white/90 p-4 shadow-sm">
                  <h2 className="font-display text-lg font-bold text-[#293a30]">
                    Latest courier updates
                  </h2>

                  <div className="mt-4 space-y-3">
                    {tracking.activities
                      .slice(0, 8)
                      .map(
                        (
                          activity,
                          index
                        ) => (
                          <div
                            key={
                              index
                            }
                            className="rounded-2xl bg-[#f7f8f5] p-3"
                          >
                            <p className="text-xs font-semibold text-[#31453a]">
                              {activity.activity ||
                                activity.status ||
                                "Shipment update"}
                            </p>

                            {activity.location && (
                              <p className="mt-1 text-[10px] text-[#7e8981]">
                                {
                                  activity.location
                                }
                              </p>
                            )}

                            {activity.date && (
                              <p className="mt-1 text-[9px] text-[#a0a7a2]">
                                {
                                  activity.date
                                }
                              </p>
                            )}
                          </div>
                        )
                      )}
                  </div>
                </section>
              )}
          </>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
