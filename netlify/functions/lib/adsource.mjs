// Which paid ad (if any) a visitor came from, as sent by public/adsource.js.
// code goes on the end of the order reference (WEB-XXXXXXXX-G), which Square keeps; label goes in enquiry notes.
export function adSource(ad) {
  if (!ad || typeof ad !== "object") return null;
  if (ad.source === "google") return { code: "G", label: "Google ad" };
  if (ad.source === "meta")
    return /video/i.test(String(ad.ad || "")) ? { code: "MV", label: "Facebook/Instagram video ad" } : { code: "M", label: "Facebook/Instagram ad" };
  return null;
}
