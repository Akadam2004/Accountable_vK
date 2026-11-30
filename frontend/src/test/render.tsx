import { QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderOptions } from "@testing-library/react";
import { Tooltip } from "radix-ui";
import type { ReactElement, ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { makeQueryClient } from "../app/queryClient";
import { Toaster } from "../ui/Toaster";

/** Renders inside the app's providers, at `route`. */
export function renderWithProviders(
  ui: ReactElement,
  { route = "/", ...options }: RenderOptions & { route?: string } = {},
) {
  const queryClient = makeQueryClient();
  function Providers({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <Tooltip.Provider>
          <Toaster>
            <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
          </Toaster>
        </Tooltip.Provider>
      </QueryClientProvider>
    );
  }
  return { queryClient, ...render(ui, { wrapper: Providers, ...options }) };
}
