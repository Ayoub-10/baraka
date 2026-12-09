import type { ReactNode } from "react";
import { Navigate, Outlet, createBrowserRouter, useLocation } from "react-router";
import { AppShell } from "@/components/AppShell";
import { Loader } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import type { Role } from "@/lib/types";
import { AdminPage } from "@/pages/Admin";
import { LoginPage, RegisterPage } from "@/pages/Auth";
import { DashboardPage } from "@/pages/Dashboard";
import { LandingPage } from "@/pages/Landing";
import { BrowseDonationsPage, DonationDetailPage, DonationFormPage, MyDonationsPage } from "@/pages/Donations";
import { MatchesPage } from "@/pages/Matches";
import { AccountPage, CommunityPage, NotFoundPage, NotificationsPage, TokensPage } from "@/pages/Misc";
import { NeedDetailPage, NeedFormPage, NeedsPage } from "@/pages/Needs";
import { OperationDetailPage, OperationFormPage, OperationsPage } from "@/pages/Operations";

/** Pages protégées : inaccessibles sans connexion (FC2). Le serveur revérifie chaque droit. */
function RequireAuth() {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <div className="min-h-screen bg-canvas"><Loader /></div>;
  // Visiteur non connecté sur l'accueil : page de présentation publique.
  if (!user && location.pathname === "/") return <LandingPage />;
  if (!user) return <Navigate to="/connexion" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

function RoleGate({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  return user && roles.includes(user.role) ? <>{children}</> : <NotFoundPage />;
}

export const router = createBrowserRouter([
  { path: "/connexion", Component: LoginPage },
  { path: "/inscription", Component: RegisterPage },
  {
    Component: RequireAuth,
    children: [
      {
        path: "/",
        Component: AppShell,
        children: [
          { index: true, Component: DashboardPage },
          { path: "besoins", Component: NeedsPage },
          { path: "besoins/nouveau", element: <RoleGate roles={["beneficiary"]}><NeedFormPage /></RoleGate> },
          { path: "besoins/:id", Component: NeedDetailPage },
          { path: "besoins/:id/modifier", element: <RoleGate roles={["beneficiary"]}><NeedFormPage /></RoleGate> },
          { path: "dons", element: <RoleGate roles={["donor", "association"]}><MyDonationsPage /></RoleGate> },
          { path: "dons/explorer", Component: BrowseDonationsPage },
          { path: "dons/nouveau", element: <RoleGate roles={["donor", "association"]}><DonationFormPage /></RoleGate> },
          { path: "dons/:id", Component: DonationDetailPage },
          { path: "dons/:id/modifier", element: <RoleGate roles={["donor", "association"]}><DonationFormPage /></RoleGate> },
          { path: "mises-en-relation", Component: MatchesPage },
          { path: "operations", Component: OperationsPage },
          { path: "operations/nouvelle", element: <RoleGate roles={["association", "admin"]}><OperationFormPage /></RoleGate> },
          { path: "operations/:id", Component: OperationDetailPage },
          { path: "notifications", Component: NotificationsPage },
          { path: "communaute", Component: CommunityPage },
          { path: "jetons", Component: TokensPage },
          { path: "compte", Component: AccountPage },
          { path: "admin", element: <RoleGate roles={["admin"]}><AdminPage /></RoleGate> },
          { path: "*", Component: NotFoundPage },
        ],
      },
    ],
  },
]);
