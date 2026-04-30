import React, { Suspense } from "react";
import ReactDOM from "react-dom/client";

import App from "./App.jsx";
import AppErrorBoundary, { LoadingFallback } from "./components/AppErrorBoundary.jsx";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <Suspense fallback={<LoadingFallback />}>
        <App />
      </Suspense>
    </AppErrorBoundary>
  </React.StrictMode>,
);
