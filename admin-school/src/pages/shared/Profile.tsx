import { Button, Card, LogOutIcon } from "@nova-school/ui";
import { useAuth } from "../../lib/auth";
import { ROLE_LABELS, useSchool } from "../../lib/school";

export function Profile() {
  const { user, role, signOut } = useAuth();
  const school = useSchool();

  return (
    <Card className="mx-auto max-w-sm text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand-100 text-title-lg text-brand-700">
        {user?.email?.[0]?.toUpperCase()}
      </div>
      <p className="mt-4 text-title text-neutral-900">{user?.email}</p>
      <p className="text-caption text-neutral-500">
        {role ? ROLE_LABELS[role] : ""}
        {school ? ` · ${school.name}` : ""}
      </p>
      <Button variant="secondary" className="mt-6" fullWidth onClick={() => signOut()}>
        <LogOutIcon className="h-4 w-4" />
        Se déconnecter
      </Button>
    </Card>
  );
}
