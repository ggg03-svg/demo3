import { requireAdmin } from "@/server/auth";
import { Nav } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { email } = await requireAdmin();
  return <div className="lg:flex"><Nav email={email} /><main className="min-w-0 flex-1 p-5 pb-24 sm:p-8 lg:p-10">{children}</main></div>;
}
