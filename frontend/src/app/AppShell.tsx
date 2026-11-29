import { Outlet, useLocation } from "react-router";
import { Sidebar } from "./Sidebar";

/** The page frame: the sidebar and the content area (spec 4.4). */
export function AppShell() {
  const { pathname } = useLocation();
  const rail = pathname === "/pipeline" || pathname.startsWith("/pipeline/");
  return (
    <div className={rail ? "app app--rail" : "app"}>
      <Sidebar rail={rail} />
      <main className={rail ? "main main--wide" : "main"}>
        <Outlet />
      </main>
    </div>
  );
}
