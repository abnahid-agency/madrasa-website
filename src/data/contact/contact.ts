import type { LocalizedText } from "@/lib/i18n";

export const locationMap = {
  embedUrl:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3613.8951070589314!2d91.3990973!3d25.0715441!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3750dfb6267e1417%3A0xf9443238f409d88b!2sGhuradumbur%20Hafizia%20Dakhil%20Madrasah!5e0!3m2!1sen!2sbd!4v1794050394506!5m2!1sen!2sbd",

  imageAlt: {
    bn: "ঘোড়াডুম্বুর হাফিজিয়া দাখিল মাদরাসার অবস্থান মানচিত্র",
    en: "Location map of Ghuradumbur Hafizia Dakhil Madrasah",
  } satisfies LocalizedText,

  directionsUrl:
    "https://www.google.com/maps/search/?api=1&query=Ghuradumbur+Hafizia+Dakhil+Madrasah+Sunamganj",
};

export const socialLinks = [
  { id: "facebook", label: "Facebook", href: "https://www.facebook.com/" },
  { id: "youtube", label: "YouTube", href: "https://www.youtube.com/" },
  { id: "instagram", label: "Instagram", href: "https://www.instagram.com/" },
] as const
