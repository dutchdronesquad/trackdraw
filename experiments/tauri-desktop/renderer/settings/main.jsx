import React from "react";
import { createRoot } from "react-dom/client";
import { Toaster } from "sonner";
import ClientLanguageProvider from "@/i18n/ClientLanguageProvider";
import ThemeBootstrap from "@/components/ThemeBootstrap";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { installSettingsFetch } from "./transport.mjs";
import { Settings } from "./Settings.jsx";
import "../poc.css";
import "./settings.css";
const catalogs = import.meta.glob("../../../../lang/en-US/*.json", {
  eager: true,
  import: "default",
});
const messages = Object.fromEntries(
  Object.entries(catalogs).map(([file, value]) => [
    file.split("/").pop().replace(".json", ""),
    value,
  ])
);
installSettingsFetch();
createRoot(document.getElementById("root")).render(
  <ClientLanguageProvider
    namespaces={Object.keys(messages)}
    initialMessages={messages}
  >
    <ThemeBootstrap />
    <MotionProvider>
      <TooltipProvider>
        <Settings />
      </TooltipProvider>
    </MotionProvider>
    <Toaster richColors />
  </ClientLanguageProvider>
);
