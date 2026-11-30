import { useState } from "react";
import { ModeToggle } from "../../ui/ModeToggle";
import { useToast } from "../../ui/Toaster";
import { SidePanel } from "../../ui/SidePanel";
import { ActivityForm } from "../activities/ActivityForm";
import { useSaveActivity } from "../activities/api";
import { useContacts } from "../contacts/api";
import { useDeals } from "../deals/api";
import { useDashboard } from "./api";
import { ClosedDealsChart } from "./ClosedDealsChart";
import "./dashboard.css";
import { FollowUps } from "./FollowUps";
import { Funnel } from "./Funnel";
import { PipelineStrip } from "./PipelineStrip";
import { RecentActivity } from "./RecentActivity";
import { RevenueHero } from "./RevenueHero";

export function greeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function LogActivityPanel({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const contacts = useContacts();
  const deals = useDeals();
  const save = useSaveActivity();
  const toast = useToast();
  return (
    <SidePanel open={open} onOpenChange={onOpenChange} title="Log activity">
      <ActivityForm
        contacts={contacts.data ?? []}
        deals={deals.data ?? []}
        onCancel={() => onOpenChange(false)}
        onSubmit={async (input) => {
          await save.mutateAsync({ input });
          toast("Activity logged");
          onOpenChange(false);
        }}
      />
    </SidePanel>
  );
}

/** How sales are going, at a glance (spec 2.4 Dashboard, 4.6). */
export function DashboardPage() {
  const dashboard = useDashboard();
  const [logging, setLogging] = useState(false);

  return (
    <>
      <header className="dashboard__head">
        <div>
          <h1>Dashboard</h1>
          <p className="dashboard__accent">
            {greeting(new Date().getHours())}. Here's where sales stand.
          </p>
        </div>
        <div className="header-actions">
          <p className="dashboard__usd">All amounts in US dollars</p>
          <ModeToggle />
        </div>
      </header>
      {dashboard.isPending ? (
        <p className="muted loading">Loading the dashboard.</p>
      ) : dashboard.isError ? (
        <p className="form-error">{dashboard.error.message}</p>
      ) : (
        <div className="dashboard">
          <RevenueHero data={dashboard.data} />
          <FollowUps
            followUps={dashboard.data.follow_ups}
            today={dashboard.data.today}
            onLog={() => setLogging(true)}
          />
          <PipelineStrip pipeline={dashboard.data.pipeline} />
          <Funnel funnel={dashboard.data.funnel} />
          <ClosedDealsChart months={dashboard.data.months} />
          <RecentActivity recent={dashboard.data.recent} today={dashboard.data.today} />
        </div>
      )}
      <LogActivityPanel open={logging} onOpenChange={setLogging} />
    </>
  );
}
