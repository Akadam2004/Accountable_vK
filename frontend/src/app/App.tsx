import { QueryClientProvider } from "@tanstack/react-query";
import { Tooltip } from "radix-ui";
import { useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import "./app.css";
import "../ui/ui.css";
import { Toaster } from "../ui/Toaster";
import { AppShell } from "./AppShell";
import { NotFoundPage } from "./NotFoundPage";
import { ContactPage } from "../features/contacts/ContactPage";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { ContactsPage } from "../features/contacts/ContactsPage";
import { DealPage } from "../features/deals/DealPage";
import { DealsPage } from "../features/deals/DealsPage";
import { OrganizationPage } from "../features/organizations/OrganizationPage";
import { OrganizationsPage } from "../features/organizations/OrganizationsPage";
import { PipelinePage } from "../features/pipeline/PipelinePage";
import { makeQueryClient } from "./queryClient";
import { SignedIn } from "./SignedIn";

export function App() {
  const [queryClient] = useState(makeQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <Tooltip.Provider delayDuration={150}>
        <Toaster>
          <BrowserRouter>
            <SignedIn>
              <Routes>
                <Route element={<AppShell />}>
                  <Route index element={<DashboardPage />} />
                  <Route path="organizations" element={<OrganizationsPage />} />
                  <Route path="organizations/:id" element={<OrganizationPage />} />
                  <Route path="contacts" element={<ContactsPage />} />
                  <Route path="contacts/:id" element={<ContactPage />} />
                  <Route path="deals" element={<DealsPage />} />
                  <Route path="deals/:id" element={<DealPage />} />
                  <Route path="pipeline" element={<PipelinePage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </SignedIn>
          </BrowserRouter>
        </Toaster>
      </Tooltip.Provider>
    </QueryClientProvider>
  );
}
