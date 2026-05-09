import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { GoogleSignIn } from '@capawesome/capacitor-google-sign-in';

GoogleSignIn.initialize({
  clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID
});

createRoot(document.getElementById("root")!).render(
  <App />
);
