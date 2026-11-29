export type ErrorAction = "home" | "market" | "retry" | "signin";
type ErrorMessage = { title: string; detail: string; action: ErrorAction };
export type ErrorLocale = "en" | "hi";

const messages: Record<number, Record<ErrorLocale, ErrorMessage>> = {
  400: {
    en: { title: "That didn’t go through.", detail: "Open the page again from ShipSeetu Exchange and give it another try.", action: "home" },
    hi: { title: "अनुरोध पूरा नहीं हुआ", detail: "शिल्पसेतु से पेज दोबारा खोलकर कोशिश करें।", action: "home" },
  },
  401: {
    en: { title: "Sign in to continue", detail: "Sign in to open this page and pick up where you left off.", action: "signin" },
    hi: { title: "आगे बढ़ने के लिए साइन इन करें", detail: "यह पेज खोलने और अपना काम जारी रखने के लिए साइन इन करें।", action: "signin" },
  },
  403: {
    en: { title: "This page is private", detail: "Use the account that has access, or keep exploring the public marketplace.", action: "market" },
    hi: { title: "यह पेज निजी है", detail: "जिस खाते को अनुमति है, उससे साइन इन करें, या बाज़ार देखें।", action: "market" },
  },
  404: {
    en: { title: "Off the shelf.", detail: "This page is missing or has moved.", action: "market" },
    hi: { title: "यह पेज नहीं मिला", detail: "शायद लिंक बदल गया है। उपलब्ध शिल्प बाज़ार में देखें।", action: "market" },
  },
  405: {
    en: { title: "That action isn’t available here", detail: "Go back to ShipSeetu Exchange and open the page you were using.", action: "home" },
    hi: { title: "यह काम यहाँ नहीं किया जा सकता", detail: "शिल्पसेतु पर लौटें और अपना पेज फिर से खोलें।", action: "home" },
  },
  408: {
    en: { title: "The connection took too long", detail: "Check your connection, then try opening the page again.", action: "retry" },
    hi: { title: "कनेक्शन में बहुत समय लगा", detail: "अपना इंटरनेट कनेक्शन जाँचें और फिर से पेज खोलें।", action: "retry" },
  },
  409: {
    en: { title: "This page changed.", detail: "Open it again to see the latest version.", action: "retry" },
    hi: { title: "यह पेज बदल गया है", detail: "नया संस्करण देखने के लिए पेज दोबारा खोलें।", action: "retry" },
  },
  410: {
    en: { title: "This page has been removed", detail: "You can still explore the pieces currently listed in the marketplace.", action: "market" },
    hi: { title: "यह पेज हटा दिया गया है", detail: "इस समय उपलब्ध शिल्प बाज़ार में देखें।", action: "market" },
  },
  413: {
    en: { title: "That file is too large", detail: "Return to your upload and choose a smaller file.", action: "home" },
    hi: { title: "फ़ाइल बहुत बड़ी है", detail: "अपलोड वाले पेज पर लौटें और छोटी फ़ाइल चुनें।", action: "home" },
  },
  422: {
    en: { title: "Some details need another look", detail: "Return to the form, check your details, and try again.", action: "home" },
    hi: { title: "कुछ जानकारी जाँचनी होगी", detail: "फ़ॉर्म पर लौटें, जानकारी जाँचें और दोबारा कोशिश करें।", action: "home" },
  },
  429: {
    en: { title: "Give it a moment", detail: "Too many attempts. Try again in a moment.", action: "retry" },
    hi: { title: "एक पल रुकें", detail: "एक साथ बहुत सारे अनुरोध आए। थोड़ी देर बाद फिर कोशिश करें।", action: "retry" },
  },
  500: {
    en: { title: "Something went wrong on our side", detail: "Try again in a moment, or head back to ShipSeetu Exchange.", action: "retry" },
    hi: { title: "हमारी ओर से कुछ गड़बड़ हुई", detail: "थोड़ी देर में फिर कोशिश करें या शिल्पसेतु पर लौटें।", action: "retry" },
  },
  502: {
    en: { title: "A service stopped responding", detail: "We’re having trouble connecting.", action: "retry" },
    hi: { title: "एक सेवा से जवाब नहीं मिला", detail: "कनेक्शन में दिक्कत है। थोड़ी देर बाद पेज फिर से खोलें।", action: "retry" },
  },
  503: {
    en: { title: "ShipSeetu Exchange needs a moment", detail: "Please try again shortly.", action: "retry" },
    hi: { title: "शिल्पसेतु थोड़ी देर में लौटेगा", detail: "सेवा अभी उपलब्ध नहीं है। कृपया थोड़ी देर बाद कोशिश करें।", action: "retry" },
  },
  504: {
    en: { title: "A service is taking too long", detail: "Try again in a moment. The connection may recover on its own.", action: "retry" },
    hi: { title: "एक सेवा में ज़्यादा समय लग रहा है", detail: "थोड़ी देर बाद फिर कोशिश करें।", action: "retry" },
  },
};

const fallback: Record<ErrorLocale, ErrorMessage> = {
  en: { title: "This page couldn’t open", detail: "Return to ShipSeetu Exchange to continue from another page.", action: "home" },
  hi: { title: "यह पेज नहीं खुल सका", detail: "शिल्पसेतु पर लौटें और दूसरा पेज खोलें।", action: "home" },
};

export function errorMessage(status: number, locale: ErrorLocale) {
  return (messages[status] ?? (status >= 500 ? messages[500] : fallback) ?? fallback)[locale];
}

export function httpErrorStatus(error: unknown) {
  const value = error as { statusCode?: unknown; status?: unknown } | null;
  const status = value?.statusCode ?? value?.status;
  return typeof status === "number" && Number.isInteger(status) && status >= 400 && status < 600
    ? status
    : 500;
}
