import { useRef, useState } from "react";
import { useShilp, type Product } from "@/lib/shilp-store";

export function useStockStatus() {
  const { setProductStatus } = useShilp();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const active = useRef(false);

  async function save(id: string, status: Product["status"]) {
    if (active.current) return false;
    active.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await setProductStatus(id, status);
      return true;
    } catch {
      setFailed(true);
      return false;
    } finally {
      active.current = false;
      setSaving(false);
    }
  }

  return { save, saving, failed };
}
