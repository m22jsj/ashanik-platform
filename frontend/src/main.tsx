import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { CurrencyProvider } from "./context/CurrencyContext";
import { ToastProvider } from "./context/ToastContext";
import { ShopProvider } from "./context/ShopContext";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
        <CurrencyProvider>
          <ShopProvider>
            <App />
          </ShopProvider>
        </CurrencyProvider>
      </AuthProvider>
        </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>
);

// إخفاء شاشة البداية بعد تحميل الواجهة
requestAnimationFrame(() => setTimeout(() => {
  const splash = document.getElementById("splash");
  splash?.classList.add("hide");
  setTimeout(() => splash?.remove(), 600);
}, 450));
