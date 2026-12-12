import { notFound } from "next/navigation";
import { currentUser, rlsFrom, validAthleteId } from "@/lib/auth";
import { withRls } from "@/lib/rls";
import { athleteHome, athleteProfile, diaryHistory, integrationFor } from "@/lib/queries";
import { polarConfigured } from "@/lib/integrations/config";
import { addDays, dateKey, parseDateLocal, todayKey } from "@/lib/dates";
import { planData } from "@/lib/plan-data";
import { LogoutButton } from "@/app/logout-button";
import { HeaderActions } from "@/app/components/header-actions";
import { BrandHeader } from "@/app/components/brand-header";
import { HeaderBackButton } from "@/app/components/header-back-button";
import { runsBetween } from "@/lib/runs";
import type { AnalysisInput } from "@/lib/run-analysis";
import { loadFatigueInput } from "@/lib/training/load-queries";
import { computeFatigue } from "@/lib/training/fatigue";
import { HomeClient } from "./home-client";
import { muscleMapParts } from "./muscle-map";

export default async function AthleteHome({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  if (!validAthleteId(id)) notFound();
  const sp = await searchParams;
  const callbackDevice = typeof sp.device === "string" ? sp.device : null;
  const callbackMsg = typeof sp.deviceMsg === "string" ? sp.deviceMsg : null;
  const user = await currentUser();
  if (!user) notFound();
  if (user.role === "nutritionist") notFound();
  if (user.role === "athlete" && user.athleteId !== id) notFound();

  const isAdmin = user.role === "admin";
  const historyTo = todayKey();
  const historyFrom = dateKey(addDays(parseDateLocal(historyTo), -59));

  // Lecturas independientes en paralelo, cada una en su tx (dentro de una misma tx se serializan).
  const ctx = rlsFrom(user);
  const [home, history, adminIntegration, profile, fatigueInput] = await Promise.all([
    withRls(ctx, (tx) => athleteHome(tx, id, historyTo)),
    isAdmin ? withRls(ctx, (tx) => diaryHistory(tx, id, historyFrom, historyTo)) : null,
    isAdmin ? withRls(ctx, (tx) => integrationFor(tx, id)) : null,
    isAdmin ? withRls(ctx, (tx) => athleteProfile(tx, id)) : null,
    // Mapa de músculos: siempre con la fecha de hoy, no la del día elegido en el calendario.
    loadFatigueInput(ctx, id, historyTo)
  ]);
  if (!home) notFound();
  // El deportista running ve su propia ficha física (sin dieta). Solo running: el resto no hace esta lectura.
  const selfProfile =
    !isAdmin && home.athlete.sport === "running" ? await withRls(ctx, (tx) => athleteProfile(tx, id)) : null;
  const data = { home, history, adminIntegration, profile };
  // Análisis de carreras: solo admin + running. 210 d cubren 6 meses naturales + la crónica de 28 d del más antiguo.
  const runAnalysis = isAdmin && home.athlete.sport === "running" ? await loadRunAnalysis() : null;
  async function loadRunAnalysis(): Promise<AnalysisInput> {
    const from = dateKey(addDays(parseDateLocal(historyTo), -209));
    const [runs, diaries] = await Promise.all([
      withRls(ctx, (tx) => runsBetween(tx, id, from, historyTo)),
      withRls(ctx, (tx) => diaryHistory(tx, id, from, historyTo))
    ]);
    // Filas tal cual: los null siguen siendo null (un dato que falta no cuenta).
    return {
      athlete: { hr_max: profile?.hrMax ?? null, hr_zones: profile?.hrZones ?? null },
      runs: runs.map((r) => ({
        date: r.date,
        distance_km: r.distanceKm,
        duration_s: r.durationS,
        avg_hr: r.avgHr,
        max_hr: r.maxHr,
        rpe: r.rpe,
        z1_s: r.zones?.[0] ?? null,
        z2_s: r.zones?.[1] ?? null,
        z3_s: r.zones?.[2] ?? null,
        z4_s: r.zones?.[3] ?? null,
        z5_s: r.zones?.[4] ?? null,
        pain: r.pain
      })),
      diaries: diaries.map((d) => ({
        date: d.date,
        hrv: d.hrv,
        hrv_score: d.hrvScore ?? null,
        ans_balance: d.ansBalance ?? null,
        sleep_rating: d.sleepRating ?? null,
        pain: d.pain ?? null
      }))
    };
  }
  // Solo los escudos de los rivales de sus planes: el resto del mapa no viaja al cliente.
  const opponents = new Set(home.plans.map((p) => p.matchOpponent).filter(Boolean));
  const muscleMap = fatigueInput
    ? muscleMapParts({ fatigue: computeFatigue(fatigueInput), athleteId: id, today: historyTo, isAdmin })
    : null;
  const crests = Object.fromEntries(Object.entries(planData.crests).filter(([name]) => opponents.has(name)));

  return (
    <>
      <BrandHeader
        leading={isAdmin ? <HeaderBackButton href="/panel" /> : null}
        trailing={isAdmin ? <LogoutButton /> : <HeaderActions settingsHref="/ajustes" />}
      />
      <main className={isAdmin ? "page" : "page page--tabbar"}>
        <HomeClient
          athlete={data.home.athlete}
          plans={data.home.plans}
          diary={data.home.diary}
          injuries={data.home.injuries}
          crests={crests}
          canEdit={isAdmin || user.athleteId === id}
          isAdmin={isAdmin}
          history={data.history}
          historyFrom={historyFrom}
          historyTo={historyTo}
          polarIntegration={data.home.polarIntegration}
          polarConfigured={polarConfigured()}
          adminIntegration={data.adminIntegration}
          adminProfile={
            data.profile
              ? {
                  birthDate: data.profile.birthDate,
                  heightCm: data.profile.heightCm,
                  weightKg: data.profile.weightKg,
                  allergies: data.profile.allergies,
                  intolerances: data.profile.intolerances,
                  hrMax: data.profile.hrMax,
                  hrZones: data.profile.hrZones
                }
              : null
          }
          selfProfile={
            selfProfile
              ? {
                  birthDate: selfProfile.birthDate,
                  heightCm: selfProfile.heightCm,
                  weightKg: selfProfile.weightKg,
                  hrMax: selfProfile.hrMax
                }
              : null
          }
          hasMeals={data.home.hasMeals}
          runHeart={
            data.home.athlete.sport === "running"
              ? isAdmin
                ? data.profile
                  ? { hrMax: data.profile.hrMax, hrZones: data.profile.hrZones }
                  : null
                : selfProfile
                  ? { hrMax: selfProfile.hrMax, hrZones: selfProfile.hrZones }
                  : null
              : null
          }
          runAnalysis={runAnalysis}
          muscleMap={muscleMap}
          callbackDevice={callbackDevice}
          callbackMsg={callbackMsg}
        />
      </main>
    </>
  );
}
