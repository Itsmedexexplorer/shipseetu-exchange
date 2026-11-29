import { useEffect, useState } from "react";

export function CraftQr({ url, label }: { url: string; label: string }) {
  const [image, setImage] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    setImage("");
    setFailed(false);
    void import("qrcode")
      .then(({ toDataURL }) => toDataURL(url, { width: 180, margin: 2, errorCorrectionLevel: "M" }))
      .then((src) => {
        if (active) setImage(src);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [url]);
  if (failed) return <p role="status">Couldn’t create a QR code. Open the link below.</p>;
  if (!image) return <p role="status">Creating craft passport QR…</p>;
  return <img src={image} alt={label} width={180} height={180} className="mx-auto rounded-xl" />;
}
