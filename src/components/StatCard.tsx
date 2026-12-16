import type { LucideIcon } from "lucide-react";

type StatCardProps = {
  title: string;
  value: number;
  Icon: LucideIcon;
  iconClassName?: string;
};

export function StatCard({ title, value, Icon, iconClassName = "text-primary" }: StatCardProps) {
  return (
    <div className="card border border-base-300 bg-base-100 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
      <div className="card-body">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-base-content/60">{title}</span>
          <span className={`flex h-11 w-11 items-center justify-center rounded-xl bg-base-200 ${iconClassName}`}>
            <Icon size={22} />
          </span>
        </div>
        <div className="mt-2 text-5xl font-extrabold">{value}</div>
      </div>
    </div>
  );
}
