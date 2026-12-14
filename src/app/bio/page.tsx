import "@trackdraw/viewer/static/trackdraw-viewer.css";
import BioPage from "@/components/bio/BioPage";
import { bioConfig } from "@/lib/bio";

export default function Bio() {
  return <BioPage config={bioConfig} />;
}
