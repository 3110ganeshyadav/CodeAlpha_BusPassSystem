import { createRoot } from "react-dom/client";
import Waygo from "./Waygo";
import { local } from "../core/offline";
declare const OFFLINE: boolean;
createRoot(document.getElementById("root")!).render(
  OFFLINE ? <Waygo offline call={local} /> : <Waygo />,
);
