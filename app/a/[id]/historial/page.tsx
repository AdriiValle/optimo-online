import { notFound } from "next/navigation";
import { currentUser, rlsFrom, validAthleteId } from "@/lib/auth";
import { withRls } from "@/lib/rls";
import { athleteById } from "@/lib/queries";
import { BrandHeader } from "@/app/components/brand-header";
import { HeaderBackButton } from "@/app/components/header-back-button";
import { LogoutButton } from "@/app/logout-button";
import { catalogOptions, workoutHistory, type HistoryPage } from "@/lib/training/workouts";
import { HistorialClient } from "./historial-client";

/** Historial de entrenos e importar de Strong y Hevy. Misma guarda que la ficha (`app/a/[id]/page.tsx`). */
export default async function HistorialPage({ params }: { params: Promise<{ id: string }> }) {
  const id = validAthleteId((await params).id);
  if (!id) notFound();
  const user = await currentUser();
  if (!user) notFound();
  if (user.role === "nutritionist") notFound();
  if (user.role === "athlete" && user.athleteId !== id) notFound();

  const ctx = rlsFrom(user);
  const [athlete, history] = await Promise.all([
    withRls(ctx, (tx) => athleteById(tx, id)),
    // null: las tablas aún no existen en esta BD (42P01); la página se abre con un aviso.
    withRls(ctx, (tx) => workoutHistory(tx, id, 0)).catch((e: unknown): HistoryPage | null => {
      if ((e as { code?: string })?.code === "42P01") return null;
      throw e;
    })
  ]);
  if (!athlete) notFound();

  return (
    <>
      <BrandHeader meta="Historial" leading={<HeaderBackButton href={`/a/${id}`} />} trailing={<LogoutButton />} />
      <main className="page">
        <HistorialClient
          athleteId={id}
          athleteName={user.role === "admin" ? athlete.name : null}
          initial={history}
          catalog={catalogOptions()}
        />
      </main>
    </>
  );
}
