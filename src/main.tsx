import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import VoluminoGame from "../components/VoluminoGame";
import "../app/globals.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode><VoluminoGame /></StrictMode>,
);
