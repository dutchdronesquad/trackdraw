import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Switch } from "@/components/ui/switch";
export function SettingsPrivacy() {
  const t = useTranslations("common.productAnalytics");
  const [enabled, setEnabled] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    fetch("/api/product-events/preference")
      .then(async (r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((data) => {
        if (active) setEnabled(data.enabled);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, []);
  async function change(next) {
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/api/product-events/preference", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ enabled: next, sessionId: null }),
      });
      if (!response.ok) throw new Error();
      setEnabled(next);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="desktop-settings-group">
      <div className="desktop-settings-row">
        <div>
          <label htmlFor="settings-analytics">{t("preferenceTitle")}</label>
          <p>{t("description")}</p>
        </div>
        <Switch
          id="settings-analytics"
          checked={enabled === true}
          disabled={enabled === null || busy}
          onCheckedChange={change}
        />
      </div>
      {error && (
        <p role="alert" className="text-destructive">
          {t("error")}
        </p>
      )}
    </section>
  );
}
