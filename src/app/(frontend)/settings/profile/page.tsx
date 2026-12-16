import { requireUser } from "@/lib/dal";
import { ProfileForm } from "./ProfileForm";

export const metadata = { title: "Profiel" };

export default async function ProfilePage() {
  const user = await requireUser();
  return <ProfileForm name={user.name} email={user.email} role={user.role} />;
}
