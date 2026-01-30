// Google Analytics helper for event tracking

export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID;

// Extend Window interface for TypeScript
declare global {
  interface Window {
    gtag?: (
      command: string,
      action: string,
      params?: Record<string, any>
    ) => void;
  }
}

interface EventParams {
  action: string;
  params?: Record<string, any>;
}

// Safe wrapper so your app doesn't break if gtag isn't available yet
export const event = ({ action, params }: EventParams) => {
  if (!GA_MEASUREMENT_ID) return;
  if (typeof window === "undefined") return;
  if (!window.gtag) return;

  window.gtag("event", action, params);
};
