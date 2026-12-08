import { RouterProvider } from "react-router";
import { I18nProvider } from "@/i18n";
import { AuthProvider } from "@/lib/auth";
import { router } from "./routes";

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </I18nProvider>
  );
}
